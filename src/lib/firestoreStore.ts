import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { OperationType, db, handleFirestoreError } from './firebase';
import type { FullWorkspaceState } from '../data/seedData';
import type { AuditEventRecord, UnitCostConfig, UserRole, WorkspaceMember } from '../domain/types';

const SAFE_DOC_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const PAGE_SIZE = 200;
const MAX_PAGES = 25;

function safeSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'workspace'
  );
}

function safeId(prefix: string, raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 90);
  return `${prefix}-${cleaned}`.slice(0, 120);
}

function randomSuffix(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().slice(0, 8);
    }
  } catch {
    // Fall through
  }
  return Math.random().toString(36).slice(2, 10);
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!db) return;
  const pubRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(pubRef);
    if (snap.exists()) return;
    const batch = writeBatch(db);
    batch.set(pubRef, {
      uid: user.uid,
      displayName: (user.displayName || 'Workspace User').slice(0, 120),
      defaultWorkspaceId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
      email: (user.email || 'unknown@example.invalid').slice(0, 254),
      roleTitle: 'Provider Owner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    // Another tab/session may have created the profile concurrently. Re-read before failing.
    try {
      const retry = await getDoc(pubRef);
      if (retry.exists()) return;
    } catch {
      // Ignore and surface the original error below
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

async function loadWorkspaceForUser(
  user: User,
  workspaceId: string,
): Promise<{ workspaceId: string; name: string; role: UserRole; clientOrgId: string; isNew: boolean } | null> {
  if (!db) return null;
  const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
  if (!wsSnap.exists()) return null;
  const memSnap = await getDoc(doc(db, 'workspaces', workspaceId, 'members', user.uid));
  if (!memSnap.exists()) return null;
  const mem = memSnap.data();
  if (mem?.status && mem.status !== 'active') return null;
  const data = wsSnap.data();
  return {
    workspaceId,
    name: String(data?.name || 'My Service Fabric'),
    role: (mem?.role as UserRole) || 'provider_owner',
    clientOrgId: String(mem?.clientOrgId || ''),
    isNew: false,
  };
}

export async function loadOrCreatePrimaryWorkspace(
  user: User,
  customName?: string,
): Promise<{ workspaceId: string; name: string; role: UserRole; clientOrgId: string; isNew: boolean }> {
  if (!db) throw new Error('Firestore is unavailable.');
  await ensureUserProfile(user);

  const wsCol = collection(db, 'workspaces');
  try {
    if (!customName) {
      // 1. Prefer the workspace the user last used.
      try {
        const userSnap = await getDoc(doc(db, 'users', user.uid));
        const preferredId = userSnap.exists() ? String(userSnap.data()?.defaultWorkspaceId || '') : '';
        if (preferredId && SAFE_DOC_ID.test(preferredId)) {
          const preferred = await loadWorkspaceForUser(user, preferredId);
          if (preferred) return preferred;
        }
      } catch (err) {
        console.warn('Unable to read preferred workspace; falling back to owner lookup.', err);
      }

      // 2. Otherwise find an owned workspace.
      const q = query(wsCol, where('ownerId', '==', user.uid), limit(10));
      const snap = await getDocs(q);
      for (const candidate of snap.docs) {
        const loaded = await loadWorkspaceForUser(user, candidate.id);
        if (loaded) return loaded;
      }
    }

    const wsName = (customName?.trim() || `${user.displayName || 'Azimara'} Operations`).slice(0, 110);
    const wsId = customName
      ? safeId('ws', `${user.uid.slice(0, 10)}-${Date.now().toString(36)}-${randomSuffix()}`)
      : safeId('ws', user.uid);
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', wsId), {
      name: wsName,
      slug: safeSlug(wsName),
      ownerId: user.uid,
      isDemo: true,
      currency: 'USD',
      timezone: 'UTC',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'workspaces', wsId, 'members', user.uid), {
      userId: user.uid,
      displayName: (user.displayName || 'Workspace Owner').slice(0, 120),
      role: 'provider_owner',
      clientOrgId: '',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', user.uid), {
      defaultWorkspaceId: wsId,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (commitError) {
      // Concurrent creation from another tab may have already created the deterministic workspace.
      if (!customName) {
        const existing = await loadWorkspaceForUser(user, wsId);
        if (existing) return existing;
      }
      throw commitError;
    }

    return { workspaceId: wsId, name: wsName, role: 'provider_owner', clientOrgId: '', isNew: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workspaces');
  }
}

const TITLE_UPDATABLE_COLLECTIONS = new Set([
  'cases',
  'evidence',
  'engagements',
  'graphNodes',
  'services',
  'clients',
  'workflows',
]);

function stripUndefined<T>(value: T): T {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) return {} as T;
  return JSON.parse(serialized) as T;
}

/**
 * Persists a single workspace record using the strict WorkspaceDocument shape.
 * Strips oversized fields (such as raw image data URLs) and undefined keys.
 */
export async function upsertWorkspaceRecord(params: {
  workspaceId: string;
  collectionName: string;
  recordId: string;
  kind: string;
  status: string;
  title: string;
  clientOrgId: string;
  caseId?: string;
  userId: string;
  data: Record<string, unknown>;
  isUpdate?: boolean;
}): Promise<void> {
  if (!db) return;
  if (!SAFE_DOC_ID.test(params.workspaceId) || !SAFE_DOC_ID.test(params.recordId)) {
    throw new Error('Invalid workspace or record identifier.');
  }
  if (!/^[a-zA-Z]+$/.test(params.collectionName)) {
    throw new Error('Invalid collection name.');
  }
  const ref = doc(db, 'workspaces', params.workspaceId, params.collectionName, params.recordId);
  const compactData = stripUndefined({ ...params.data });
  if ('dataUrlPreview' in compactData) {
    delete compactData.dataUrlPreview;
  }

  try {
    if (params.isUpdate) {
      const payload: Record<string, unknown> = {
        status: params.status.slice(0, 64),
        data: compactData,
        updatedAt: serverTimestamp(),
      };
      if (TITLE_UPDATABLE_COLLECTIONS.has(params.collectionName)) {
        payload.title = (params.title || 'Untitled').slice(0, 240);
      }
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        workspaceId: params.workspaceId,
        clientOrgId: params.clientOrgId.slice(0, 128),
        caseId: (params.caseId || '').slice(0, 128),
        kind: params.kind,
        status: params.status.slice(0, 64),
        title: (params.title || 'Untitled').slice(0, 240),
        createdBy: params.userId,
        data: compactData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      params.isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      `workspaces/${params.workspaceId}/${params.collectionName}/${params.recordId}`,
    );
  }
}

export async function appendFirestoreAuditEvent(
  workspaceId: string,
  userId: string,
  event: AuditEventRecord,
): Promise<void> {
  if (!db) return;
  if (!SAFE_DOC_ID.test(workspaceId) || !SAFE_DOC_ID.test(event.id)) {
    throw new Error('Invalid audit identifier.');
  }
  const ref = doc(db, 'workspaces', workspaceId, 'auditEvents', event.id);
  try {
    await setDoc(ref, {
      workspaceId,
      actorId: userId,
      actorName: event.actorName.slice(0, 120),
      actorRole: event.actorRole,
      action: event.action.slice(0, 120),
      entityType: event.entityType.slice(0, 64),
      entityId: event.entityId.slice(0, 128),
      prevHash: event.prevHash,
      entryHash: event.entryHash,
      summary: event.summary.slice(0, 600),
      timestamp: event.timestamp,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/auditEvents/${event.id}`);
  }
}

export async function saveWorkspaceMeta(
  workspaceId: string,
  userId: string,
  kind: string,
  data: Record<string, unknown>,
): Promise<void> {
  if (!db) return;
  if (!SAFE_DOC_ID.test(workspaceId) || !SAFE_DOC_ID.test(kind)) {
    throw new Error('Invalid metadata identifier.');
  }
  const ref = doc(db, 'workspaces', workspaceId, 'meta', kind);
  const compactData = stripUndefined(data);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        data: compactData,
        updatedBy: userId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        workspaceId,
        kind,
        data: compactData,
        updatedBy: userId,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/meta/${kind}`);
  }
}

/**
 * Guarded, quota-friendly explicit demo seeding (writes sentinel doc to prevent duplicates).
 */
export async function seedCompactDemoIntoWorkspace(
  workspaceId: string,
  userId: string,
  seed: FullWorkspaceState,
): Promise<boolean> {
  if (!db) return false;
  if (!SAFE_DOC_ID.test(workspaceId)) throw new Error('Invalid workspace identifier.');
  const sentinelRef = doc(db, 'workspaces', workspaceId, 'meta', 'seedStatus');
  try {
    const sentinel = await getDoc(sentinelRef);
    if (sentinel.exists()) return false;

    // Seed core hero scenario records in a single batch (compact: 1 client, 1 service, 1 case, 1 workflow, 1 approval, 1 evidence, 1 research, 1 deliverable, 1 sentinel = 9 docs)
    const batch = writeBatch(db);
    const put = (col: string, id: string, kind: string, status: string, title: string, clientOrgId: string, data: Record<string, unknown>, caseId = '') => {
      batch.set(doc(db!, 'workspaces', workspaceId, col, id), {
        workspaceId,
        clientOrgId: clientOrgId.slice(0, 128),
        caseId: caseId.slice(0, 128),
        kind,
        status: status.slice(0, 64),
        title: (title || 'Untitled').slice(0, 240),
        createdBy: userId,
        data: stripUndefined(data),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    };

    const client = seed.clients?.[0];
    if (client) put('clients', client.id, 'client', client.health, client.name, client.id, client as unknown as Record<string, unknown>);

    const svc = seed.services?.[0];
    if (svc) put('services', svc.id, 'service', 'published', svc.name, '', svc as unknown as Record<string, unknown>);

    const heroCase = seed.cases?.[0];
    if (heroCase) put('cases', heroCase.id, 'case', heroCase.status, heroCase.title, heroCase.clientOrgId, heroCase as unknown as Record<string, unknown>, heroCase.id);

    const wf = seed.workflows?.[0];
    if (wf) put('workflows', wf.id, 'workflow', wf.status, wf.name, '', wf as unknown as Record<string, unknown>);

    const ap = seed.approvals?.[0];
    if (ap) put('approvals', ap.id, 'approval', ap.status, ap.title, ap.clientOrgId, ap as unknown as Record<string, unknown>, ap.caseId);

    const ev = seed.evidence?.[1] ?? seed.evidence?.[0];
    if (ev) put('evidence', ev.id, 'evidence', ev.epistemicState, ev.fileName, ev.clientOrgId, ev as unknown as Record<string, unknown>, ev.caseId);

    const res = seed.research?.[0];
    if (res) put('research', res.id, 'research', 'completed', res.query, res.clientOrgId, res as unknown as Record<string, unknown>, res.caseId);

    const deliv = seed.deliverables?.[0];
    if (deliv) put('deliverables', deliv.id, 'deliverable', deliv.status, deliv.title, deliv.clientOrgId, deliv as unknown as Record<string, unknown>, deliv.caseId);

    batch.set(sentinelRef, {
      workspaceId,
      kind: 'seedStatus',
      data: { seeded: true, scenario: 'meridian-nordgrid-v1' },
      updatedBy: userId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch (error) {
    // Another tab may have seeded concurrently; treat an existing sentinel as success (already seeded).
    try {
      const retry = await getDoc(sentinelRef);
      if (retry.exists()) return false;
    } catch {
      // Fall through to the original error
    }
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/meta/seedStatus`);
  }
}

function scopeBaseSeedForClient(baseSeed: FullWorkspaceState, clientOrgId: string): FullWorkspaceState {
  const own = <T extends { clientOrgId?: string }>(items: T[] | undefined): T[] =>
    (items ?? []).filter((item) => item.clientOrgId === clientOrgId);
  return {
    ...baseSeed,
    workspace: { ...baseSeed.workspace },
    members: (baseSeed.members ?? []).filter((m) => m.clientOrgId === clientOrgId),
    clients: (baseSeed.clients ?? []).filter((c) => c.id === clientOrgId),
    engagements: own(baseSeed.engagements),
    cases: own(baseSeed.cases),
    graphNodes: own(baseSeed.graphNodes),
    graphEdges: own(baseSeed.graphEdges),
    evidence: own(baseSeed.evidence),
    research: [],
    agentRuns: [],
    approvals: own(baseSeed.approvals),
    workflows: [],
    integrations: [],
    deliverables: own(baseSeed.deliverables),
    auditEvents: [],
  };
}

async function readPagedCollection<T>(
  workspaceId: string,
  collectionName: string,
  constraints: QueryConstraint[],
  mapper: (raw: DocumentData, id: string) => T | null,
): Promise<T[]> {
  if (!db) return [];
  const colRef = collection(db, 'workspaces', workspaceId, collectionName);
  const results: T[] = [];
  let last: QueryDocumentSnapshot<DocumentData> | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const q = last
      ? query(colRef, ...constraints, startAfter(last), limit(PAGE_SIZE))
      : query(colRef, ...constraints, limit(PAGE_SIZE));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const raw = d.data();
      const mapped = mapper(raw ?? {}, d.id);
      if (mapped !== null && mapped !== undefined) results.push(mapped);
    }
    if (snap.size < PAGE_SIZE) break;
    last = snap.docs[snap.size - 1];
  }
  return results;
}

function parseTimestampToIso(value: unknown): string {
  if (typeof value === 'string' && value) {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    try {
      const date = (value as { toDate: () => Date }).toDate();
      if (date instanceof Date && Number.isFinite(date.getTime())) return date.toISOString();
    } catch {
      // ignore
    }
  }
  return new Date(0).toISOString();
}

export async function loadWorkspaceOverlayFromFirestore(
  workspaceId: string,
  baseSeed: FullWorkspaceState,
  role: UserRole,
  clientOrgId: string,
): Promise<{ state: FullWorkspaceState; isSeeded: boolean }> {
  const isProvider = role !== 'client_admin' && role !== 'client_requester';
  const scopedBase = isProvider ? baseSeed : scopeBaseSeedForClient(baseSeed, clientOrgId);
  if (!db) return { state: scopedBase, isSeeded: false };
  try {
    const sentinel = await getDoc(doc(db, 'workspaces', workspaceId, 'meta', 'seedStatus'));
    const workspaceConstraint = where('workspaceId', '==', workspaceId);
    const clientConstraint = where('clientOrgId', '==', clientOrgId);
    const scopedConstraints: QueryConstraint[] = isProvider ? [workspaceConstraint] : [clientConstraint];
    const docMapper = <T>(raw: DocumentData): T | null => {
      const payload = raw?.data;
      return payload && typeof payload === 'object' ? (payload as T) : null;
    };

    const readCol = <T>(name: string, scoped: boolean): Promise<T[]> =>
      readPagedCollection<T>(
        workspaceId,
        name,
        scoped ? scopedConstraints : [workspaceConstraint],
        (raw) => docMapper<T>(raw),
      );

    const optional = async <T>(promise: Promise<T[]>, label: string): Promise<T[]> => {
      try {
        return await promise;
      } catch (error) {
        console.warn(`Optional Firestore collection "${label}" failed to load:`, error);
        return [];
      }
    };

    const auditPromise: Promise<AuditEventRecord[]> = isProvider
      ? readPagedCollection<AuditEventRecord>(
          workspaceId,
          'auditEvents',
          [workspaceConstraint],
          (raw, id) => {
            if (!raw || typeof raw !== 'object') return null;
            return {
              id,
              actorId: String(raw.actorId || 'system'),
              actorName: String(raw.actorName || 'System'),
              actorRole: (raw.actorRole as AuditEventRecord['actorRole']) || 'system',
              action: String(raw.action || 'UNKNOWN'),
              entityType: String(raw.entityType || 'unknown'),
              entityId: String(raw.entityId || ''),
              summary: String(raw.summary || ''),
              prevHash: String(raw.prevHash || ''),
              entryHash: String(raw.entryHash || ''),
              timestamp: parseTimestampToIso(raw.timestamp ?? raw.createdAt),
            };
          },
        )
      : Promise.resolve([]);

    const membersPromise: Promise<WorkspaceMember[]> = isProvider
      ? optional(
          readPagedCollection<WorkspaceMember>(
            workspaceId,
            'members',
            [],
            (raw) => {
              if (!raw || typeof raw !== 'object') return null;
              return {
                userId: String(raw.userId || ''),
                displayName: String(raw.displayName || 'Workspace Member'),
                role: (raw.role as UserRole) || 'analyst',
                clientOrgId: String(raw.clientOrgId || ''),
                status: (raw.status as WorkspaceMember['status']) || 'active',
                title: typeof raw.title === 'string' ? raw.title : undefined,
              };
            },
          ),
          'members',
        )
      : Promise.resolve([]);

    const metaPromise: Promise<UnitCostConfig | null> = isProvider
      ? (async () => {
          try {
            const metaSnap = await getDoc(doc(db!, 'workspaces', workspaceId, 'meta', 'unitCosts'));
            if (!metaSnap.exists()) return null;
            const raw = metaSnap.data()?.data;
            if (!raw || typeof raw !== 'object') return null;
            const candidate = raw as Partial<UnitCostConfig>;
            const numericKeys: Array<keyof UnitCostConfig> = [
              'nebiusInputPer1kTokens',
              'nebiusOutputPer1kTokens',
              'tavilyQueryCost',
              'composioExecutionCost',
              'specialistHourlyRate',
              'infraOverheadPerCase',
            ];
            const valid = numericKeys.every(
              (k) => typeof candidate[k] === 'number' && Number.isFinite(candidate[k] as number),
            );
            if (!valid || typeof candidate.currency !== 'string') return null;
            return candidate as UnitCostConfig;
          } catch (error) {
            console.warn('Optional unit cost metadata failed to load:', error);
            return null;
          }
        })()
      : Promise.resolve(null);

    const [
      cases,
      approvals,
      evidence,
      workflows,
      services,
      clients,
      deliverables,
      engagements,
      graphNodes,
      graphEdges,
      research,
      agentRuns,
      integrations,
      auditEvents,
      members,
      unitCosts,
    ] = await Promise.all([
      readCol<FullWorkspaceState['cases'][number]>('cases', true),
      readCol<FullWorkspaceState['approvals'][number]>('approvals', true),
      readCol<FullWorkspaceState['evidence'][number]>('evidence', true),
      isProvider ? readCol<FullWorkspaceState['workflows'][number]>('workflows', false) : Promise.resolve([]),
      readCol<FullWorkspaceState['services'][number]>('services', false),
      readCol<FullWorkspaceState['clients'][number]>('clients', true),
      readCol<FullWorkspaceState['deliverables'][number]>('deliverables', true),
      readCol<FullWorkspaceState['engagements'][number]>('engagements', true),
      readCol<FullWorkspaceState['graphNodes'][number]>('graphNodes', true),
      readCol<FullWorkspaceState['graphEdges'][number]>('graphEdges', true),
      isProvider ? optional(readCol<FullWorkspaceState['research'][number]>('research', false), 'research') : Promise.resolve([]),
      isProvider ? optional(readCol<FullWorkspaceState['agentRuns'][number]>('agentRuns', false), 'agentRuns') : Promise.resolve([]),
      isProvider ? optional(readCol<FullWorkspaceState['integrations'][number]>('integrations', false), 'integrations') : Promise.resolve([]),
      optional(auditPromise, 'auditEvents'),
      membersPromise,
      metaPromise,
    ]);

    const mergeById = <T extends { id: string }>(seedList: T[], persisted: T[]): T[] => {
      if (persisted.length === 0) return seedList;
      const map = new Map<string, T>();
      for (const item of seedList) map.set(item.id, item);
      for (const item of persisted) map.set(item.id, item);
      return Array.from(map.values());
    };

    const mergeMembers = (seedMembers: WorkspaceMember[], persisted: WorkspaceMember[]): WorkspaceMember[] => {
      if (persisted.length === 0) return seedMembers;
      const map = new Map<string, WorkspaceMember>();
      for (const m of seedMembers) map.set(m.userId, m);
      for (const m of persisted) {
        if (m.userId) map.set(m.userId, m);
      }
      return Array.from(map.values());
    };

    const persistedCount =
      cases.length +
      approvals.length +
      evidence.length +
      deliverables.length +
      graphNodes.length +
      graphEdges.length +
      auditEvents.length +
      research.length +
      agentRuns.length;

    return {
      isSeeded: sentinel.exists() || persistedCount > 0,
      state: {
        ...scopedBase,
        members: mergeMembers(scopedBase.members, members),
        cases: mergeById(scopedBase.cases, cases),
        approvals: mergeById(scopedBase.approvals, approvals),
        evidence: mergeById(scopedBase.evidence, evidence),
        workflows: mergeById(scopedBase.workflows, workflows),
        services: mergeById(scopedBase.services, services),
        clients: mergeById(scopedBase.clients, clients),
        deliverables: mergeById(scopedBase.deliverables, deliverables),
        engagements: mergeById(scopedBase.engagements, engagements),
        graphNodes: mergeById(scopedBase.graphNodes, graphNodes),
        graphEdges: mergeById(scopedBase.graphEdges, graphEdges),
        research: mergeById(scopedBase.research, research),
        agentRuns: mergeById(scopedBase.agentRuns, agentRuns),
        integrations: mergeById(scopedBase.integrations, integrations),
        auditEvents: [...scopedBase.auditEvents, ...auditEvents].sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
        unitCosts: unitCosts ?? scopedBase.unitCosts,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}`);
  }
}
