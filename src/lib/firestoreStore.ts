import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { OperationType, db, handleFirestoreError } from './firebase';
import type { FullWorkspaceState } from '../data/seedData';
import type { AuditEventRecord, UserRole } from '../domain/types';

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
  return `${prefix}-${cleaned}`;
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!db) return;
  const pubRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(pubRef);
    if (!snap.exists()) {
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
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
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
      const q = query(wsCol, where('ownerId', '==', user.uid), limit(5));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const first = snap.docs[0];
        const data = first.data();
        const memSnap = await getDoc(doc(db, 'workspaces', first.id, 'members', user.uid));
        const mem = memSnap.data();
        return {
          workspaceId: first.id,
          name: String(data.name || 'My Service Fabric'),
          role: (mem?.role as UserRole) || 'provider_owner',
          clientOrgId: String(mem?.clientOrgId || ''),
          isNew: false,
        };
      }
    }

    const wsName = (customName || `${user.displayName || 'Azimara'} Operations`).slice(0, 110);
    const wsId = safeId('ws', `${user.uid.slice(0, 10)}-${Date.now().toString(36)}`);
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
    await batch.commit();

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
  return JSON.parse(JSON.stringify(value)) as T;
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
        payload.title = params.title.slice(0, 240);
      }
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        workspaceId: params.workspaceId,
        clientOrgId: params.clientOrgId.slice(0, 128),
        caseId: (params.caseId || '').slice(0, 128),
        kind: params.kind,
        status: params.status.slice(0, 64),
        title: params.title.slice(0, 240),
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
  const ref = doc(db, 'workspaces', workspaceId, 'auditEvents', event.id);
  try {
    await setDoc(ref, {
      workspaceId,
      actorId: userId,
      actorName: event.actorName.slice(0, 120),
      action: event.action.slice(0, 120),
      entityType: event.entityType.slice(0, 64),
      entityId: event.entityId.slice(0, 128),
      prevHash: event.prevHash,
      entryHash: event.entryHash,
      summary: event.summary.slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/auditEvents/${event.id}`);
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
  const sentinelRef = doc(db, 'workspaces', workspaceId, 'meta', 'seedStatus');
  try {
    const sentinel = await getDoc(sentinelRef);
    if (sentinel.exists()) return false;

    // Seed core hero scenario records in a single batch (compact: 1 client, 1 service, 1 case, 1 workflow, 1 approval, 1 integration, 1 deliverable, 1 audit, 1 sentinel = 9 docs)
    const batch = writeBatch(db);
    const put = (col: string, id: string, kind: string, status: string, title: string, clientOrgId: string, data: Record<string, unknown>, caseId = '') => {
      batch.set(doc(db!, 'workspaces', workspaceId, col, id), {
        workspaceId,
        clientOrgId,
        caseId,
        kind,
        status,
        title: title.slice(0, 240),
        createdBy: userId,
        data: stripUndefined(data),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    };

    const client = seed.clients[0];
    put('clients', client.id, 'client', client.health, client.name, client.id, client as unknown as Record<string, unknown>);

    const svc = seed.services[0];
    put('services', svc.id, 'service', 'published', svc.name, '', svc as unknown as Record<string, unknown>);

    const heroCase = seed.cases[0];
    put('cases', heroCase.id, 'case', heroCase.status, heroCase.title, heroCase.clientOrgId, heroCase as unknown as Record<string, unknown>, heroCase.id);

    const wf = seed.workflows[0];
    put('workflows', wf.id, 'workflow', wf.status, wf.name, '', wf as unknown as Record<string, unknown>);

    const ap = seed.approvals[0];
    put('approvals', ap.id, 'approval', ap.status, ap.title, ap.clientOrgId, ap as unknown as Record<string, unknown>, ap.caseId);

    const ev = seed.evidence[1];
    put('evidence', ev.id, 'evidence', ev.epistemicState, ev.fileName, ev.clientOrgId, ev as unknown as Record<string, unknown>, ev.caseId);

    const res = seed.research[0];
    put('research', res.id, 'research', 'completed', res.query, res.clientOrgId, res as unknown as Record<string, unknown>, res.caseId);

    const deliv = seed.deliverables[0];
    put('deliverables', deliv.id, 'deliverable', deliv.status, deliv.title, deliv.clientOrgId, deliv as unknown as Record<string, unknown>, deliv.caseId);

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
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/meta/seedStatus`);
  }
}

export async function loadWorkspaceOverlayFromFirestore(
  workspaceId: string,
  baseSeed: FullWorkspaceState,
  role: UserRole,
  clientOrgId: string,
): Promise<{ state: FullWorkspaceState; isSeeded: boolean }> {
  if (!db) return { state: baseSeed, isSeeded: false };
  try {
    const sentinel = await getDoc(doc(db, 'workspaces', workspaceId, 'meta', 'seedStatus'));
    const isProvider = role !== 'client_admin' && role !== 'client_requester';

    const readCol = async <T>(name: string, scoped: boolean): Promise<T[]> => {
      const colRef = collection(db!, 'workspaces', workspaceId, name);
      const q = !isProvider && scoped
        ? query(colRef, where('clientOrgId', '==', clientOrgId), limit(50))
        : query(colRef, where('workspaceId', '==', workspaceId), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data().data as T);
    };

    const [cases, approvals, evidence, workflows, services, clients, deliverables] = await Promise.all([
      readCol<FullWorkspaceState['cases'][number]>('cases', true),
      readCol<FullWorkspaceState['approvals'][number]>('approvals', true),
      readCol<FullWorkspaceState['evidence'][number]>('evidence', true),
      isProvider ? readCol<FullWorkspaceState['workflows'][number]>('workflows', false) : Promise.resolve([]),
      readCol<FullWorkspaceState['services'][number]>('services', false),
      readCol<FullWorkspaceState['clients'][number]>('clients', true),
      readCol<FullWorkspaceState['deliverables'][number]>('deliverables', true),
    ]);

    const mergeById = <T extends { id: string }>(seedList: T[], persisted: T[]): T[] => {
      if (persisted.length === 0) return seedList;
      const map = new Map<string, T>();
      for (const item of seedList) map.set(item.id, item);
      for (const item of persisted) map.set(item.id, item);
      return Array.from(map.values());
    };

    return {
      isSeeded: sentinel.exists() || cases.length > 0,
      state: {
        ...baseSeed,
        cases: mergeById(baseSeed.cases, cases),
        approvals: mergeById(baseSeed.approvals, approvals),
        evidence: mergeById(baseSeed.evidence, evidence),
        workflows: mergeById(baseSeed.workflows, workflows),
        services: mergeById(baseSeed.services, services),
        clients: mergeById(baseSeed.clients, clients),
        deliverables: mergeById(baseSeed.deliverables, deliverables),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}`);
  }
}
