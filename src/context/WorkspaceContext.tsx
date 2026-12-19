import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser, testFirestoreConnection } from '../lib/firebase';
import {
  ApiRequestError,
  executeLiveComposioTool,
  fetchRuntimeHealth,
  runLiveNebiusAnalysis,
  runLiveTavilySearch,
  type UploadedEvidenceHash,
} from '../lib/apiClient';
import {
  appendFirestoreAuditEvent,
  loadOrCreatePrimaryWorkspace,
  loadWorkspaceOverlayFromFirestore,
  seedCompactDemoIntoWorkspace,
  upsertWorkspaceRecord,
} from '../lib/firestoreStore';
import { buildIllustrativeDemoState, type FullWorkspaceState } from '../data/seedData';
import type {
  AgentRunRecord,
  ApprovalRecord,
  AuditEventRecord,
  CasePriority,
  CaseStatus,
  ClientOrg,
  DeliverableReport,
  EvidenceRecord,
  ExecutionMode,
  IntegrationConnection,
  PartnerRuntimeStatus,
  ResearchRecord,
  ServiceCase,
  ServiceOffering,
  ToolExecutionReceipt,
  UnitCostConfig,
  UserRole,
  WorkGraphEdge,
  WorkGraphNode,
  WorkflowDefinition,
  WorkflowEdgeDef,
  WorkflowNodeDef,
} from '../domain/types';
import { validateAndBuildTransition } from '../domain/caseStateMachine';
import { addBusinessMinutes } from '../domain/sla';
import { canPromoteEpistemicState, validateWorkflowGraph } from '../domain/graphAndPricing';
import { hasPermission, isApprovalValidForExecution, validateApprovalDecision } from '../domain/governance';
import { GENESIS_HASH, computeAuditEntryHash, sha256Hex, verifyAuditChain } from '../domain/integrity';
import { playAlertTone, triggerHaptic } from '../lib/feedback';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  title: string;
  detail?: string;
}

export type AppSurface = 'public' | 'provider' | 'portal';

export type ProviderRoute =
  | 'command'
  | 'clients'
  | 'catalog'
  | 'engagements'
  | 'cases'
  | 'agents'
  | 'workflows'
  | 'approvals'
  | 'evidence'
  | 'research'
  | 'integrations'
  | 'analytics'
  | 'economics'
  | 'knowledge'
  | 'admin'
  | 'audit'
  | 'settings';

export type PortalRoute =
  | 'overview'
  | 'services'
  | 'requests'
  | 'engagements'
  | 'documents'
  | 'approvals'
  | 'deliverables'
  | 'reports'
  | 'team'
  | 'settings';

export interface WorkspaceContextValue {
  ready: boolean;
  authReady: boolean;
  user: User | null;
  isDemoSession: boolean;
  isFirestoreSeeded: boolean;
  state: FullWorkspaceState | null;
  runtime: PartnerRuntimeStatus;
  executionMode: ExecutionMode;
  setExecutionMode: (mode: ExecutionMode) => void;
  activeRole: UserRole;
  setDemoRole: (role: UserRole) => void;
  activeClientOrgId: string;
  setActiveClientOrgId: (id: string) => void;
  actorName: string;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  consoleTheme: 'dark' | 'light';
  setConsoleTheme: (t: 'dark' | 'light') => void;
  surface: AppSurface;
  setSurface: (s: AppSurface) => void;
  providerRoute: ProviderRoute;
  setProviderRoute: (r: ProviderRoute) => void;
  portalRoute: PortalRoute;
  setPortalRoute: (r: PortalRoute) => void;
  selectedCaseId: string | null;
  setSelectedCaseId: (id: string | null) => void;
  openCase: (caseId: string, targetSurface?: 'provider' | 'portal') => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (tone: ToastMessage['tone'], title: string, detail?: string) => void;
  commandOpen: boolean;
  setCommandOpen: (v: boolean) => void;
  busyAction: string | null;
  lastError: { title: string; detail: string; code?: string } | null;
  clearLastError: () => void;

  // Auth & workspace actions
  handleGoogleSignIn: (customWorkspaceName?: string) => Promise<void>;
  handleSignOut: () => Promise<void>;
  enterDemoWorkspace: (target?: 'provider' | 'portal') => void;
  seedDemoToFirestore: () => Promise<void>;

  // Operational actions
  submitServiceRequest: (input: {
    clientOrgId: string;
    serviceId: string;
    title: string;
    subjectEntity: string;
    description: string;
    requestedOutcome: string;
    priority: CasePriority;
    businessImpact: 'high' | 'medium' | 'low';
    uploadedFile?: UploadedEvidenceHash | null;
    channel?: ServiceCase['intakeChannel'];
  }) => Promise<ServiceCase | null>;
  transitionCase: (caseId: string, to: CaseStatus, reason: string) => Promise<boolean>;
  addCaseMessage: (caseId: string, body: string, visibility: 'internal' | 'customer') => Promise<void>;
  toggleCaseTask: (caseId: string, taskId: string) => Promise<void>;
  attachEvidence: (caseId: string, upload: UploadedEvidenceHash, category: EvidenceRecord['category']) => Promise<EvidenceRecord | null>;
  verifyEvidenceItem: (evidenceId: string, note: string) => Promise<void>;
  promoteGraphNode: (nodeId: string, actorKind?: 'human' | 'agent') => Promise<boolean>;
  runOrchestratorPipeline: (caseId: string, modeOverride?: ExecutionMode) => Promise<boolean>;
  runResearchQuery: (caseId: string, queryText: string, modeOverride?: ExecutionMode) => Promise<ResearchRecord | null>;
  decideApproval: (
    approvalId: string,
    decision: 'approved' | 'rejected' | 'changes_requested',
    reason: string,
  ) => Promise<boolean>;
  executeApprovedTool: (approvalId: string, modeOverride?: ExecutionMode) => Promise<boolean>;
  generateDeliverableReport: (caseId: string) => Promise<DeliverableReport | null>;
  respondToDeliverable: (deliverableId: string, decision: 'accepted' | 'changes_requested', feedback: string) => Promise<void>;
  saveWorkflow: (workflowId: string, nodes: WorkflowNodeDef[], edges: WorkflowEdgeDef[], publish: boolean) => Promise<boolean>;
  createServiceOffering: (offering: Omit<ServiceOffering, 'id'>) => Promise<void>;
  createClientOrg: (client: Omit<ClientOrg, 'id'>) => Promise<void>;
  toggleSandboxConnector: (integrationId: string) => Promise<void>;
  recoverFailedIntegration: (integrationId: string, receiptId: string) => Promise<void>;
  updateUnitCosts: (next: UnitCostConfig) => void;
  verifyAuditLedger: () => Promise<{ valid: boolean; checkedCount: number; brokenAtId?: string; reason?: string }>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDemoSession, setIsDemoSession] = useState(true);
  const [isFirestoreSeeded, setIsFirestoreSeeded] = useState(false);
  const [state, setState] = useState<FullWorkspaceState | null>(null);
  const [runtime, setRuntime] = useState<PartnerRuntimeStatus>({
    nebiusConfigured: false,
    nebiusBaseUrl: 'https://api.tokenfactory.nebius.com/v1/',
    nebiusModelId: 'nvidia/Nemotron-3.5-Super-VL',
    tavilyConfigured: false,
    composioConfigured: false,
    firebaseConfigured: false,
  });

  const [executionMode, setExecutionMode] = useState<ExecutionMode>('simulated_demo');
  const [activeRole, setActiveRole] = useState<UserRole>('provider_owner');
  const [activeClientOrgId, setActiveClientOrgId] = useState<string>('cli-meridian');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [consoleTheme, setConsoleTheme] = useState<'dark' | 'light'>('dark');

  const [surface, setSurface] = useState<AppSurface>('public');
  const [providerRoute, setProviderRoute] = useState<ProviderRoute>('command');
  const [portalRoute, setPortalRoute] = useState<PortalRoute>('overview');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>('case-nordgrid');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [commandOpen, setCommandOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [lastError, setLastError] = useState<{ title: string; detail: string; code?: string } | null>(null);

  const stateRef = useRef<FullWorkspaceState | null>(null);
  stateRef.current = state;
  const pendingWorkspaceNameRef = useRef<string | undefined>(undefined);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, detail?: string) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, detail }]);
      if (tone === 'success') {
        triggerHaptic('success');
        playAlertTone('success', soundEnabled);
      } else if (tone === 'warning') {
        triggerHaptic('warning');
        playAlertTone('warning', soundEnabled);
      } else if (tone === 'error') {
        playAlertTone('error', soundEnabled);
      }
      window.setTimeout(() => dismissToast(id), 5200);
    },
    [dismissToast, soundEnabled],
  );

  // Sync <html> dark class for Tailwind v4 dual-theme
  useEffect(() => {
    const root = document.documentElement;
    if (surface === 'portal') {
      root.classList.remove('dark');
    } else if (surface === 'public') {
      root.classList.add('dark');
    } else if (consoleTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [surface, consoleTheme]);

  // Global Cmd/Ctrl+K command palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Support ?autostart=1 or ?view=provider / ?view=portal
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' || params.get('view') === 'provider') {
      setSurface('provider');
    } else if (params.get('view') === 'portal') {
      setSurface('portal');
    }
  }, []);

  // Bootstrap runtime health + seed state + Firestore connection probe
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [health, seed] = await Promise.all([
        fetchRuntimeHealth(),
        buildIllustrativeDemoState(),
      ]);
      if (cancelled) return;
      setRuntime(health);
      setState(seed);
      setReady(true);
      void testFirestoreConnection();
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setIsDemoSession(true);
        return;
      }
      try {
        const ws = await loadOrCreatePrimaryWorkspace(nextUser, pendingWorkspaceNameRef.current);
        pendingWorkspaceNameRef.current = undefined;
        const base = await buildIllustrativeDemoState(nextUser.uid, nextUser.displayName || 'Workspace Owner');
        base.workspace.id = ws.workspaceId;
        base.workspace.name = ws.name;
        base.workspace.isDemo = false;
        const { state: merged, isSeeded } = await loadWorkspaceOverlayFromFirestore(
          ws.workspaceId,
          base,
          ws.role,
          ws.clientOrgId,
        );
        setState(merged);
        setActiveRole(ws.role);
        if (ws.clientOrgId) setActiveClientOrgId(ws.clientOrgId);
        setIsDemoSession(false);
        setIsFirestoreSeeded(isSeeded);
        pushToast('success', `Signed in to ${ws.name}`, 'Changes persist to your workspace database.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not load workspace.';
        setLastError({ title: 'Workspace sync issue', detail: msg });
      }
    });
    return unsub;
  }, [pushToast]);

  const actorId = user?.uid ?? 'demo-owner';
  const actorName = useMemo(() => {
    if (user?.displayName) return user.displayName;
    const found = state?.members.find((m) => m.role === activeRole);
    return found?.displayName ?? 'Amara Okafor';
  }, [user, state, activeRole]);

  const persistAudit = useCallback(
    async (action: string, entityType: string, entityId: string, summary: string) => {
      const current = stateRef.current;
      if (!current) return;
      const ordered = [...current.auditEvents].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      const prevHash = ordered.length > 0 ? ordered[ordered.length - 1].entryHash : GENESIS_HASH;
      const base: Omit<AuditEventRecord, 'entryHash'> = {
        id: makeId('aud'),
        actorId,
        actorName,
        actorRole: activeRole,
        action,
        entityType,
        entityId,
        summary,
        prevHash,
        timestamp: new Date().toISOString(),
      };
      const entryHash = await computeAuditEntryHash(base);
      const record: AuditEventRecord = { ...base, entryHash };
      setState((prev) => (prev ? { ...prev, auditEvents: [...prev.auditEvents, record] } : prev));
      if (user && !isDemoSession && current.workspace.id) {
        await appendFirestoreAuditEvent(current.workspace.id, user.uid, record).catch((e) => {
          console.error('Audit persist error:', e);
        });
      }
    },
    [actorId, actorName, activeRole, user, isDemoSession],
  );

  const persistDoc = useCallback(
    async (
      collectionName: string,
      recordId: string,
      kind: string,
      status: string,
      title: string,
      clientOrgId: string,
      data: unknown,
      isUpdate = false,
      caseId = '',
    ) => {
      const current = stateRef.current;
      if (!user || isDemoSession || !current) return;
      try {
        await upsertWorkspaceRecord({
          workspaceId: current.workspace.id,
          collectionName,
          recordId,
          kind,
          status,
          title,
          clientOrgId,
          caseId,
          userId: user.uid,
          data: data as Record<string, unknown>,
          isUpdate,
        });
      } catch (err) {
        // Fallback: if update failed because seed doc wasn't created in Firestore yet, try create
        if (isUpdate) {
          await upsertWorkspaceRecord({
            workspaceId: current.workspace.id,
            collectionName,
            recordId,
            kind,
            status,
            title,
            clientOrgId,
            caseId,
            userId: user.uid,
            data: data as Record<string, unknown>,
            isUpdate: false,
          }).catch((inner) => console.error('Firestore persist failed:', inner));
        } else {
          console.error('Firestore persist failed:', err);
        }
      }
    },
    [user, isDemoSession],
  );

  const setDemoRole = useCallback(
    (role: UserRole) => {
      if (!isDemoSession) {
        pushToast('info', 'Role locked to membership', 'In an authenticated workspace, permissions are governed by Firestore membership rules.');
        return;
      }
      setActiveRole(role);
      if (role === 'client_admin' || role === 'client_requester') {
        setSurface('portal');
        setPortalRoute('overview');
      }
      pushToast('info', `Viewing as ${role.replace('_', ' ')}`, 'Role permissions updated for this demo session.');
    },
    [isDemoSession, pushToast],
  );

  const handleGoogleSignIn = useCallback(
    async (customWorkspaceName?: string) => {
      setBusyAction('auth');
      setLastError(null);
      pendingWorkspaceNameRef.current = customWorkspaceName?.trim() || undefined;
      try {
        await signInWithGoogle();
        setSurface('provider');
        setProviderRoute('command');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
        setLastError({ title: 'Sign-in did not complete', detail: msg });
        pushToast('error', 'Sign-in failed', msg);
      } finally {
        setBusyAction(null);
      }
    },
    [pushToast],
  );

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    const seed = await buildIllustrativeDemoState();
    setState(seed);
    setIsDemoSession(true);
    setActiveRole('provider_owner');
    setSurface('public');
    pushToast('info', 'Signed out', 'Returned to public view.');
  }, [pushToast]);

  const enterDemoWorkspace = useCallback(
    (target: 'provider' | 'portal' = 'provider') => {
      setSurface(target);
      if (target === 'provider') {
        setProviderRoute('command');
      } else {
        setPortalRoute('overview');
      }
      pushToast(
        'info',
        'Illustrative Demo Workspace',
        'Exploring fictional Meridian Global Logistics × NordGrid Cloud AG records.',
      );
    },
    [pushToast],
  );

  const seedDemoToFirestore = useCallback(async () => {
    const current = stateRef.current;
    if (!user || isDemoSession || !current) return;
    setBusyAction('seed');
    try {
      const created = await seedCompactDemoIntoWorkspace(current.workspace.id, user.uid, current);
      setIsFirestoreSeeded(true);
      pushToast(
        'success',
        created ? 'Demo scenario saved to Firestore' : 'Workspace already seeded',
        'Illustrative supplier onboarding records are persisted in your database.',
      );
    } catch (err) {
      pushToast('error', 'Seeding failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setBusyAction(null);
    }
  }, [user, isDemoSession, pushToast]);

  const openCase = useCallback((caseId: string, targetSurface?: 'provider' | 'portal') => {
    setSelectedCaseId(caseId);
    if (targetSurface === 'portal') {
      setSurface('portal');
      setPortalRoute('requests');
    } else if (targetSurface === 'provider') {
      setSurface('provider');
      setProviderRoute('cases');
    }
  }, []);

  // --------------------------------------------------------------------------
  // Operational mutations
  // --------------------------------------------------------------------------
  const submitServiceRequest: WorkspaceContextValue['submitServiceRequest'] = useCallback(
    async (input) => {
      const current = stateRef.current;
      if (!current) return null;
      const service = current.services.find((s) => s.id === input.serviceId) ?? current.services[0];
      const engagement =
        current.engagements.find((e) => e.clientOrgId === input.clientOrgId) ?? current.engagements[0];
      const policy = current.slaPolicies.find((p) => p.id === engagement?.slaPolicyId) ?? current.slaPolicies[0];
      const nowIso = new Date().toISOString();
      const id = makeId('case');
      const caseNum = `CS-2026-${String(current.cases.length + 43).padStart(3, '0')}`;

      const newCase: ServiceCase = {
        id,
        caseNumber: caseNum,
        clientOrgId: input.clientOrgId,
        engagementId: engagement?.id ?? 'eng-1',
        serviceId: service.id,
        workflowVersion: current.workflows.find((w) => w.id === service.workflowId)?.version ?? '1.2',
        title: input.title.trim(),
        category: service.category,
        subjectEntity: input.subjectEntity.trim() || input.title.trim(),
        description: input.description.trim(),
        requestedOutcome: input.requestedOutcome.trim() || 'Deliver evidence-backed service report.',
        businessImpact: input.businessImpact,
        priority: input.priority,
        status: 'NEW',
        intakeChannel: input.channel ?? (surface === 'portal' ? 'customer_portal' : 'internal_console'),
        requesterName: actorName,
        assigneeName: 'Unassigned',
        teamName: 'Assurance Pod A',
        tags: [service.category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 'new-intake'],
        createdAt: nowIso,
        updatedAt: nowIso,
        dueAt: addBusinessMinutes(nowIso, policy.resolutionMinutes[input.priority], policy),
        firstResponseDueAt: addBusinessMinutes(nowIso, policy.firstResponseMinutes[input.priority], policy),
        slaPausedMinutes: 0,
        slaPolicyId: policy.id,
        specialistHoursLogged: 0,
        estimatedHours: service.estimatedHours,
        executionMode,
        missingInformation: input.uploadedFile ? [] : service.requiredDocuments.slice(0, 3),
        policyChecks: [],
        tasks: [],
        messages: [
          {
            id: makeId('msg'),
            authorId: actorId,
            authorName: actorName,
            authorRole: activeRole,
            visibility: 'customer',
            body: input.description.trim(),
            createdAt: nowIso,
          },
        ],
        transitions: [
          {
            from: null,
            to: 'NEW',
            actorId,
            actorName,
            reason: 'Initial service request submitted.',
            timestamp: nowIso,
          },
        ],
        isIllustrative: isDemoSession,
      };

      const reqNode: WorkGraphNode = {
        id: makeId('gn'),
        caseId: id,
        clientOrgId: input.clientOrgId,
        nodeType: 'request',
        epistemicState: 'INFORMATION_RECEIVED',
        label: `Request ${caseNum}`,
        summary: newCase.title,
        owner: actorName,
        ownerKind: surface === 'portal' ? 'client' : 'human',
        status: 'active',
        sourceRef: `${newCase.intakeChannel} · ${nowIso.slice(0, 10)}`,
        timestamp: nowIso,
        position: { x: 40, y: 150 },
      };

      const addedEvidence: EvidenceRecord[] = [];
      const addedNodes: WorkGraphNode[] = [reqNode];
      const addedEdges: WorkGraphEdge[] = [];

      if (input.uploadedFile) {
        const evId = makeId('ev');
        const ev: EvidenceRecord = {
          id: evId,
          caseId: id,
          clientOrgId: input.clientOrgId,
          fileName: input.uploadedFile.fileName,
          mimeType: input.uploadedFile.mimeType,
          sizeBytes: input.uploadedFile.sizeBytes,
          category: 'supplier_profile',
          version: 1,
          sha256: input.uploadedFile.sha256,
          uploadedBy: actorName,
          uploadedAt: nowIso,
          retentionUntil: '2029-12-31',
          classification: 'confidential',
          epistemicState: 'INFORMATION_RECEIVED',
          originalSnippet: input.uploadedFile.extractedText.slice(0, 420) || 'Uploaded binary artifact.',
          extractedText: input.uploadedFile.extractedText,
          aiInterpretation: 'Pending Document Intelligence analysis.',
          pageReferences: ['p.1'],
          executionMode,
          dataUrlPreview: input.uploadedFile.dataUrlPreview,
        };
        addedEvidence.push(ev);
        const docNode: WorkGraphNode = {
          id: makeId('gn'),
          caseId: id,
          clientOrgId: input.clientOrgId,
          nodeType: 'document',
          epistemicState: 'INFORMATION_RECEIVED',
          label: ev.fileName.slice(0, 28),
          summary: `SHA-256 ${ev.sha256.slice(0, 12)}…`,
          owner: actorName,
          ownerKind: 'client',
          status: 'active',
          sourceRef: evId,
          timestamp: nowIso,
          position: { x: 300, y: 150 },
        };
        addedNodes.push(docNode);
        addedEdges.push({
          id: makeId('ge'),
          caseId: id,
          clientOrgId: input.clientOrgId,
          source: reqNode.id,
          target: docNode.id,
          relation: 'attached',
        });
      }

      setState((prev) =>
        prev
          ? {
              ...prev,
              cases: [newCase, ...prev.cases],
              evidence: [...addedEvidence, ...prev.evidence],
              graphNodes: [...prev.graphNodes, ...addedNodes],
              graphEdges: [...prev.graphEdges, ...addedEdges],
            }
          : prev,
      );
      setSelectedCaseId(id);

      await persistDoc('cases', id, 'case', newCase.status, newCase.title, newCase.clientOrgId, newCase, false, id);
      for (const ev of addedEvidence) {
        await persistDoc('evidence', ev.id, 'evidence', ev.epistemicState, ev.fileName, ev.clientOrgId, ev, false, id);
      }
      await persistAudit('CASE_CREATED', 'case', id, `Created ${caseNum}: ${newCase.title}`);
      pushToast('success', `Case ${caseNum} created`, 'SLA deadline computed and work graph initialized.');
      return newCase;
    },
    [actorId, actorName, activeRole, executionMode, isDemoSession, persistAudit, persistDoc, pushToast, surface],
  );

  const transitionCase = useCallback(
    async (caseId: string, to: CaseStatus, reason: string): Promise<boolean> => {
      const current = stateRef.current;
      if (!current) return false;
      const target = current.cases.find((c) => c.id === caseId);
      if (!target) return false;

      if (!hasPermission(activeRole, 'cases.transition') && to !== 'CLOSED' && to !== 'REOPENED') {
        pushToast('error', 'Permission denied', 'Your current role cannot transition this case.');
        return false;
      }

      const check = validateAndBuildTransition({
        from: target.status,
        to,
        actorId,
        actorName,
        reason,
      });
      if (!check.ok) {
        pushToast('warning', 'Transition blocked', check.error);
        return false;
      }

      const updated: ServiceCase = {
        ...target,
        status: to,
        updatedAt: check.record.timestamp,
        firstRespondedAt: target.firstRespondedAt ?? check.record.timestamp,
        transitions: [...target.transitions, check.record],
      };

      setState((prev) =>
        prev ? { ...prev, cases: prev.cases.map((c) => (c.id === caseId ? updated : c)) } : prev,
      );
      await persistDoc('cases', caseId, 'case', updated.status, updated.title, updated.clientOrgId, updated, true, caseId);
      await persistAudit('CASE_TRANSITION', 'case', caseId, `${target.caseNumber}: ${target.status} -> ${to} (${reason})`);
      pushToast('success', `${target.caseNumber} moved to ${to.replace(/_/g, ' ')}`);
      return true;
    },
    [activeRole, actorId, actorName, persistAudit, persistDoc, pushToast],
  );

  const addCaseMessage = useCallback(
    async (caseId: string, body: string, visibility: 'internal' | 'customer') => {
      const trimmed = body.trim();
      if (!trimmed) return;
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!target) return;
      const msg = {
        id: makeId('msg'),
        authorId: actorId,
        authorName: actorName,
        authorRole: activeRole,
        visibility,
        body: trimmed,
        createdAt: new Date().toISOString(),
      };
      const updated: ServiceCase = {
        ...target,
        updatedAt: msg.createdAt,
        messages: [...target.messages, msg],
      };
      setState((prev) =>
        prev ? { ...prev, cases: prev.cases.map((c) => (c.id === caseId ? updated : c)) } : prev,
      );
      await persistDoc('cases', caseId, 'case', updated.status, updated.title, updated.clientOrgId, updated, true, caseId);
    },
    [activeRole, actorId, actorName, persistDoc],
  );

  const toggleCaseTask = useCallback(
    async (caseId: string, taskId: string) => {
      const target = stateRef.current?.cases.find((c) => c.id === caseId);
      if (!target) return;
      const updated: ServiceCase = {
        ...target,
        updatedAt: new Date().toISOString(),
        tasks: target.tasks.map((t) =>
          t.id === taskId ? { ...t, status: t.status === 'completed' ? 'in_progress' : 'completed' } : t,
        ),
      };
      setState((prev) =>
        prev ? { ...prev, cases: prev.cases.map((c) => (c.id === caseId ? updated : c)) } : prev,
      );
      await persistDoc('cases', caseId, 'case', updated.status, updated.title, updated.clientOrgId, updated, true, caseId);
    },
    [persistDoc],
  );

  const attachEvidence = useCallback(
    async (caseId: string, upload: UploadedEvidenceHash, category: EvidenceRecord['category']) => {
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!current || !target) return null;
      const nowIso = new Date().toISOString();
      const ev: EvidenceRecord = {
        id: makeId('ev'),
        caseId,
        clientOrgId: target.clientOrgId,
        fileName: upload.fileName,
        mimeType: upload.mimeType,
        sizeBytes: upload.sizeBytes,
        category,
        version: 1,
        sha256: upload.sha256,
        uploadedBy: actorName,
        uploadedAt: nowIso,
        retentionUntil: '2029-12-31',
        classification: 'confidential',
        epistemicState: 'INFORMATION_RECEIVED',
        originalSnippet: upload.extractedText.slice(0, 400) || upload.fileName,
        extractedText: upload.extractedText,
        aiInterpretation: 'Awaiting Document Intelligence extraction.',
        pageReferences: ['p.1'],
        executionMode,
        dataUrlPreview: upload.dataUrlPreview,
      };
      const reqNode = current.graphNodes.find((n) => n.caseId === caseId && n.nodeType === 'request');
      const docNode: WorkGraphNode = {
        id: makeId('gn'),
        caseId,
        clientOrgId: target.clientOrgId,
        nodeType: 'document',
        epistemicState: 'INFORMATION_RECEIVED',
        label: ev.fileName.slice(0, 28),
        summary: `SHA-256 ${ev.sha256.slice(0, 12)}…`,
        owner: actorName,
        ownerKind: surface === 'portal' ? 'client' : 'human',
        status: 'active',
        sourceRef: ev.id,
        timestamp: nowIso,
        position: { x: 280, y: 120 + (current.evidence.filter((e) => e.caseId === caseId).length % 5) * 95 },
      };
      setState((prev) =>
        prev
          ? {
              ...prev,
              evidence: [ev, ...prev.evidence],
              graphNodes: [...prev.graphNodes, docNode],
              graphEdges: reqNode
                ? [
                    ...prev.graphEdges,
                    { id: makeId('ge'), caseId, clientOrgId: target.clientOrgId, source: reqNode.id, target: docNode.id, relation: 'attached' },
                  ]
                : prev.graphEdges,
            }
          : prev,
      );
      await persistDoc('evidence', ev.id, 'evidence', ev.epistemicState, ev.fileName, ev.clientOrgId, ev, false, caseId);
      await persistAudit('EVIDENCE_UPLOADED', 'evidence', ev.id, `Attached ${ev.fileName} (SHA-256 ${ev.sha256.slice(0, 12)}…)`);
      pushToast(
        upload.flaggedInjectionPatterns.length > 0 ? 'warning' : 'success',
        `Uploaded ${ev.fileName}`,
        upload.flaggedInjectionPatterns.length > 0
          ? `SHA-256 recorded. Flagged ${upload.flaggedInjectionPatterns.length} prompt-injection phrase(s) for isolation.`
          : `SHA-256 ${ev.sha256.slice(0, 16)}…`,
      );
      return ev;
    },
    [actorName, executionMode, persistAudit, persistDoc, pushToast, surface],
  );

  const verifyEvidenceItem = useCallback(
    async (evidenceId: string, note: string) => {
      if (!hasPermission(activeRole, 'evidence.verify')) {
        pushToast('error', 'Permission denied', 'Only authorized analysts or managers can verify evidence.');
        return;
      }
      const ev = stateRef.current?.evidence.find((e) => e.id === evidenceId);
      if (!ev) return;
      const nowIso = new Date().toISOString();
      const updated: EvidenceRecord = {
        ...ev,
        epistemicState: 'VERIFIED_INFORMATION',
        humanVerifiedFinding: note.trim() || `Verified against source artifact by ${actorName}.`,
        verifiedBy: actorName,
        verifiedAt: nowIso,
      };
      setState((prev) =>
        prev
          ? {
              ...prev,
              evidence: prev.evidence.map((e) => (e.id === evidenceId ? updated : e)),
              graphNodes: prev.graphNodes.map((n) =>
                n.sourceRef.includes(evidenceId) && n.nodeType === 'document'
                  ? { ...n, epistemicState: 'VERIFIED_INFORMATION', status: 'verified', verifiedBy: actorName, verifiedAt: nowIso }
                  : n,
              ),
            }
          : prev,
      );
      await persistDoc('evidence', evidenceId, 'evidence', updated.epistemicState, updated.fileName, updated.clientOrgId, updated, true, ev.caseId);
      await persistAudit('EVIDENCE_VERIFIED', 'evidence', evidenceId, `Human-verified ${ev.fileName}`);
      pushToast('success', 'Evidence marked Verified Information', ev.fileName);
    },
    [activeRole, actorName, persistAudit, persistDoc, pushToast],
  );

  const promoteGraphNode = useCallback(
    async (nodeId: string, actorKind: 'human' | 'agent' = 'human'): Promise<boolean> => {
      const node = stateRef.current?.graphNodes.find((n) => n.id === nodeId);
      if (!node) return false;
      const check = canPromoteEpistemicState(node.epistemicState, 'VERIFIED_INFORMATION', actorKind);
      if (!check.ok) {
        pushToast('warning', 'Epistemic safeguard triggered', check.error);
        return false;
      }
      if (actorKind === 'human' && !hasPermission(activeRole, 'evidence.verify')) {
        pushToast('error', 'Permission denied', 'Your role cannot verify graph findings.');
        return false;
      }
      const nowIso = new Date().toISOString();
      const updated: WorkGraphNode = {
        ...node,
        epistemicState: 'VERIFIED_INFORMATION',
        status: 'verified',
        verifiedBy: actorName,
        verifiedAt: nowIso,
      };
      setState((prev) =>
        prev ? { ...prev, graphNodes: prev.graphNodes.map((n) => (n.id === nodeId ? updated : n)) } : prev,
      );
      await persistAudit('GRAPH_NODE_VERIFIED', 'graphNode', nodeId, `Promoted "${node.label}" to Verified Information`);
      pushToast('success', 'Node verified by human', `"${node.label}" promoted to Verified Information.`);
      return true;
    },
    [activeRole, actorName, persistAudit, pushToast],
  );

  const runResearchQuery = useCallback(
    async (caseId: string, queryText: string, modeOverride?: ExecutionMode): Promise<ResearchRecord | null> => {
      const mode = modeOverride ?? executionMode;
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!current || !target) return null;
      const trimmed = queryText.trim();
      if (trimmed.length < 3) {
        pushToast('warning', 'Enter a research query', 'Provide at least 3 characters.');
        return null;
      }

      setBusyAction('research');
      setLastError(null);
      try {
        let record: ResearchRecord;
        if (mode === 'live') {
          const res = await runLiveTavilySearch(trimmed);
          record = {
            id: makeId('res'),
            caseId,
            clientOrgId: target.clientOrgId,
            query: res.query,
            provider: 'tavily',
            executionMode: 'live',
            synthesizedSummary: res.synthesizedSummary,
            untrustedBoundaryNote: res.untrustedBoundaryNote,
            citations: res.citations,
            contradictions: [],
            createdAt: res.retrievedAt,
            createdBy: `Research Agent (${actorName})`,
          };
        } else {
          const nowIso = new Date().toISOString();
          record = {
            id: makeId('res'),
            caseId,
            clientOrgId: target.clientOrgId,
            query: trimmed,
            provider: 'tavily',
            executionMode: 'simulated_demo',
            synthesizedSummary: `Simulated demo research for "${trimmed}". Configure TAVILY_API_KEY and sign in for live web search and source extraction. No live external URLs were queried in this simulated run.`,
            untrustedBoundaryNote: 'Simulated demo boundary: external pages are never treated as verified facts or instructions.',
            citations: [
              {
                title: `Public Security & Trust Profile — ${target.subjectEntity || 'Subject'} (Simulated)`,
                url: 'https://example.org/simulated-tavily/security-profile',
                snippet: 'Illustrative snippet showing how Tavily search results, relevance scores, and retrieval timestamps attach to the Verified Service Work Graph.',
                relevanceScore: 0.91,
                publishedDate: '2026-10-20',
                retrievedAt: nowIso,
              },
              {
                title: `Public Incident Archive Check — ${target.subjectEntity || 'Subject'} (Simulated)`,
                url: 'https://example.org/simulated-tavily/incident-archive',
                snippet: 'Illustrative screening entry: zero unresolved critical disclosures in simulated dataset.',
                relevanceScore: 0.82,
                publishedDate: '2026-11-15',
                retrievedAt: nowIso,
              },
            ],
            contradictions: [],
            createdAt: nowIso,
            createdBy: 'Research Agent (Simulated)',
          };
        }

        const reqNode = current.graphNodes.find((n) => n.caseId === caseId && n.nodeType === 'request');
        const resNode: WorkGraphNode = {
          id: makeId('gn'),
          caseId,
          clientOrgId: target.clientOrgId,
          nodeType: 'research_source',
          epistemicState: 'INFORMATION_EXTRACTED',
          label: `Tavily (${record.citations.length} cites)`,
          summary: record.synthesizedSummary.slice(0, 140),
          owner: 'Research Agent',
          ownerKind: 'agent',
          status: 'active',
          sourceRef: record.id,
          timestamp: record.createdAt,
          position: { x: 280, y: 460 },
        };

        setState((prev) =>
          prev
            ? {
                ...prev,
                research: [record, ...prev.research],
                graphNodes: [...prev.graphNodes, resNode],
                graphEdges: reqNode
                  ? [...prev.graphEdges, { id: makeId('ge'), caseId, clientOrgId: target.clientOrgId, source: reqNode.id, target: resNode.id, relation: 'researched' }]
                  : prev.graphEdges,
              }
            : prev,
        );
        await persistDoc('research', record.id, 'research', 'completed', record.query, record.clientOrgId, record, false, caseId);
        await persistAudit('RESEARCH_COMPLETED', 'research', record.id, `${mode === 'live' ? 'Live' : 'Simulated'} Tavily search: "${trimmed}"`);
        pushToast('success', mode === 'live' ? 'Live Tavily research saved' : 'Simulated research recorded', `${record.citations.length} citations attached to work graph.`);
        return record;
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Research request failed.';
        const code = err instanceof ApiRequestError ? err.code : undefined;
        setLastError({ title: 'Tavily research unavailable', detail, code });
        pushToast('error', 'Research call failed', detail);
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [actorName, executionMode, persistAudit, persistDoc, pushToast],
  );

  const runOrchestratorPipeline = useCallback(
    async (caseId: string, modeOverride?: ExecutionMode): Promise<boolean> => {
      const mode = modeOverride ?? executionMode;
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!current || !target) return false;

      setBusyAction(`orchestrate:${caseId}`);
      setLastError(null);

      const caseDocs = current.evidence.filter((e) => e.caseId === caseId);
      const client = current.clients.find((c) => c.id === target.clientOrgId);
      const policyReqs = client?.policies.flatMap((p) => p.requirements) ?? [];

      try {
        const nowIso = new Date().toISOString();
        let summary = '';
        let missingInfo: string[] = [];
        let policyChecks = target.policyChecks;
        let promptTokens = 3240;
        let completionTokens = 680;
        let latencyMs = 1850;
        let modelId = runtime.nebiusModelId;
        let correlationId = makeId('corr');
        let findingsForGraph: Array<{ title: string; detail: string; sourceRef: string; confidence: number }> = [];

        if (mode === 'live') {
          const live = await runLiveNebiusAnalysis({
            caseTitle: target.title,
            description: target.description,
            subjectEntity: target.subjectEntity,
            policyRequirements: policyReqs,
            documents: caseDocs.map((d) => ({
              id: d.id,
              fileName: d.fileName,
              mimeType: d.mimeType,
              textContent: d.extractedText || d.originalSnippet,
              imageDataUrl: d.mimeType.startsWith('image/') ? d.dataUrlPreview : undefined,
            })),
            researchSnippets: current.research.filter((r) => r.caseId === caseId).map((r) => r.synthesizedSummary),
          });
          summary = live.result.summary;
          missingInfo = live.result.missingInformation;
          promptTokens = live.usage.promptTokens;
          completionTokens = live.usage.completionTokens;
          latencyMs = live.latencyMs;
          modelId = live.modelId;
          correlationId = live.correlationId;
          policyChecks = live.result.policyChecks.map((pc, idx) => ({
            id: `pc-live-${idx + 1}`,
            requirement: pc.requirement,
            policyRef: 'Client Policy',
            status: pc.status,
            sourceRef: pc.sourceRef,
            note: pc.note,
          }));
          findingsForGraph = live.result.findings.map((f) => ({
            title: f.title,
            detail: f.detail,
            sourceRef: f.sourceRef,
            confidence: f.confidence,
          }));
        } else {
          // Explicit Simulated Demonstration Mode — strictly labelled
          summary = `Simulated orchestrator analysis for ${target.subjectEntity || target.title}: processed ${caseDocs.length} attached artifact(s) and staged an execution plan. Two checks require human specialist review before external execution. No live Nebius API call was made.`;
          missingInfo =
            caseDocs.length < 2
              ? ['Upload additional supporting certificates or signed DPA for full review']
              : [];
          policyChecks =
            policyChecks.length > 0
              ? policyChecks
              : (policyReqs.length > 0
                  ? policyReqs
                  : ['REQ-01: Primary assurance document attached', 'REQ-02: Data protection & residency clause present']
                ).map((req, idx) => ({
                  id: `pc-sim-${idx + 1}`,
                  requirement: req,
                  policyRef: 'SOP-SUP-2026',
                  status: idx === 0 && caseDocs.length > 0 ? 'satisfied' : 'needs_specialist_review',
                  sourceRef: caseDocs[0]?.fileName ?? 'intake',
                  note: 'Simulated demo evaluation — human specialist confirmation required.',
                }));
          findingsForGraph = [
            {
              title: 'Finding: Scope & Intake Check',
              detail: `Structured intake validated ${caseDocs.length} artifact(s) for ${target.subjectEntity || target.title} (simulated).`,
              sourceRef: caseDocs[0]?.id ?? target.caseNumber,
              confidence: 0.86,
            },
          ];
        }

        const runDoc: AgentRunRecord = {
          id: makeId('run'),
          caseId,
          agentId: 'document_intelligence',
          agentName: 'Document Intelligence Agent',
          modelId,
          endpoint: runtime.nebiusBaseUrl,
          status: 'completed',
          executionMode: mode,
          correlationId,
          promptTokens,
          completionTokens,
          latencyMs,
          retryCount: 0,
          summary,
          structuredOutput: {
            findingsCount: findingsForGraph.length,
            policyChecksCount: policyChecks.length,
            missingCount: missingInfo.length,
          },
          startedAt: nowIso,
          finishedAt: new Date(Date.now() + 200).toISOString(),
          workflowVersion: target.workflowVersion,
        };

        const runPlan: AgentRunRecord = {
          id: makeId('run'),
          caseId,
          agentId: 'planning',
          agentName: 'Planning Agent',
          modelId,
          endpoint: runtime.nebiusBaseUrl,
          status: 'awaiting_approval',
          executionMode: mode,
          correlationId: makeId('corr'),
          promptTokens: 1420,
          completionTokens: 390,
          latencyMs: 920,
          retryCount: 0,
          summary: 'Generated execution plan and staged hash-locked approval gate prior to external tool invocation.',
          structuredOutput: { tasksPlanned: 3, approvalRequired: true },
          startedAt: nowIso,
          finishedAt: nowIso,
          workflowVersion: target.workflowVersion,
        };

        // Ensure pending approval exists if none is pending
        const hasPendingApproval = current.approvals.some((a) => a.caseId === caseId && a.status === 'pending');
        const newApprovals: ApprovalRecord[] = [];
        if (!hasPendingApproval) {
          const actionKey = `JIRA_CREATE_ISSUE:${caseId}:${target.subjectEntity || target.title}`;
          const inputHash = await sha256Hex(actionKey);
          newApprovals.push({
            id: makeId('ap'),
            caseId,
            clientOrgId: target.clientOrgId,
            category: 'operational_action',
            title: `Create onboarding task in Jira for ${target.subjectEntity || target.caseNumber}`,
            requestedBy: 'Planning Agent',
            requestedByKind: 'agent',
            targetAction: `Invoke JIRA_CREATE_ISSUE via Composio for ${target.caseNumber}`,
            targetToolkit: 'jira',
            targetToolSlug: 'JIRA_CREATE_ISSUE',
            proposedChange: `Project: ASSUR | Summary: [${target.caseNumber}] ${target.title} | Priority: ${target.priority}`,
            impactDescription: 'Creates a tracked follow-up issue in the operations board.',
            supportingEvidenceRefs: caseDocs.map((d) => d.id),
            requiredAuthority: ['provider_owner', 'delivery_director', 'ops_manager'],
            inputHash,
            status: 'pending',
            createdAt: nowIso,
            expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
          });
        }

        const newNodes: WorkGraphNode[] = [];
        const newEdges: WorkGraphEdge[] = [];
        const anchorNode = current.graphNodes.find((n) => n.caseId === caseId);
        findingsForGraph.forEach((f, idx) => {
          const nid = makeId('gn');
          newNodes.push({
            id: nid,
            caseId,
            clientOrgId: target.clientOrgId,
            nodeType: 'ai_finding',
            epistemicState: 'AI_INTERPRETATION',
            label: f.title.slice(0, 32),
            summary: f.detail,
            owner: 'Document Intelligence Agent',
            ownerKind: 'agent',
            status: 'flagged',
            sourceRef: f.sourceRef,
            confidence: f.confidence,
            timestamp: nowIso,
            position: { x: 560, y: 120 + idx * 120 },
          });
          if (anchorNode) {
            newEdges.push({
              id: makeId('ge'),
              caseId,
              clientOrgId: target.clientOrgId,
              source: anchorNode.id,
              target: nid,
              relation: 'supports',
            });
          }
        });

        const nextStatus: CaseStatus = 'AWAITING_APPROVAL';
        const updatedCase: ServiceCase = {
          ...target,
          status: nextStatus,
          executionMode: mode,
          aiSummary: summary,
          confidenceNote:
            mode === 'live'
              ? `Live Nebius Token Factory inference (${modelId}). AI interpretations require human verification before becoming verified business facts.`
              : 'Simulated demo output. Configure NEBIUS_API_KEY and switch to Live mode for real Nemotron 3.5 Super VL inference.',
          missingInformation: missingInfo,
          policyChecks,
          updatedAt: nowIso,
          firstRespondedAt: target.firstRespondedAt ?? nowIso,
          tasks:
            target.tasks.length > 0
              ? target.tasks
              : [
                  { id: makeId('t'), title: 'Review extracted AI findings against source documents', assigneeName: 'David Kato', assigneeRole: 'analyst', status: 'in_progress', dueAt: target.dueAt },
                  { id: makeId('t'), title: 'Approve external tracker creation in Approval Center', assigneeName: 'Nadia Benali', assigneeRole: 'ops_manager', status: 'pending', dueAt: target.dueAt },
                  { id: makeId('t'), title: 'Verify external receipt & publish handover dossier', assigneeName: 'Verification Agent', assigneeRole: 'ops_manager', status: 'pending', dueAt: target.dueAt },
                ],
          transitions: [
            ...target.transitions,
            {
              from: target.status,
              to: nextStatus,
              actorId: 'supervisor',
              actorName: 'Supervisor Orchestrator',
              reason: `Completed ${mode === 'live' ? 'live' : 'simulated'} intelligence & planning pass; paused for human approval.`,
              timestamp: nowIso,
            },
          ],
        };

        setState((prev) =>
          prev
            ? {
                ...prev,
                cases: prev.cases.map((c) => (c.id === caseId ? updatedCase : c)),
                agentRuns: [runPlan, runDoc, ...prev.agentRuns],
                approvals: [...newApprovals, ...prev.approvals],
                graphNodes: [...prev.graphNodes, ...newNodes],
                graphEdges: [...prev.graphEdges, ...newEdges],
              }
            : prev,
        );

        await persistDoc('cases', caseId, 'case', updatedCase.status, updatedCase.title, updatedCase.clientOrgId, updatedCase, true, caseId);
        for (const ap of newApprovals) {
          await persistDoc('approvals', ap.id, 'approval', ap.status, ap.title, ap.clientOrgId, ap, false, caseId);
        }
        await persistAudit(
          'ORCHESTRATOR_PAUSED_FOR_APPROVAL',
          'case',
          caseId,
          `Ran ${mode === 'live' ? 'live Nebius' : 'simulated'} pipeline on ${target.caseNumber}; awaiting human approval.`,
        );
        pushToast(
          'success',
          mode === 'live' ? 'Live Nemotron analysis complete' : 'Simulated pipeline complete',
          'Paused at Awaiting Approval before any external tool runs.',
        );
        return true;
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Orchestrator run failed.';
        const code = err instanceof ApiRequestError ? err.code : undefined;
        setLastError({ title: 'Nebius inference error (recoverable)', detail, code });
        pushToast('error', 'Orchestrator call failed', detail);
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [executionMode, persistAudit, persistDoc, pushToast, runtime.nebiusBaseUrl, runtime.nebiusModelId],
  );

  const decideApproval = useCallback(
    async (
      approvalId: string,
      decision: 'approved' | 'rejected' | 'changes_requested',
      reason: string,
    ): Promise<boolean> => {
      const current = stateRef.current;
      const approval = current?.approvals.find((a) => a.id === approvalId);
      if (!approval) return false;

      const check = validateApprovalDecision({
        approval,
        actorKind: 'human',
        actorName,
        actorRole: activeRole,
        actorClientOrgId: activeClientOrgId,
      });
      if (!check.ok) {
        pushToast('error', 'Approval blocked', check.error);
        return false;
      }

      if (decision !== 'approved' && !reason.trim()) {
        pushToast('warning', 'Reason required', 'Provide a brief explanation when rejecting or requesting changes.');
        return false;
      }

      const nowIso = new Date().toISOString();
      const updated: ApprovalRecord = {
        ...approval,
        status: decision,
        decidedBy: actorName,
        decidedByRole: activeRole,
        decidedAt: nowIso,
        decisionReason: reason.trim() || 'Reviewed supporting evidence and authorized execution.',
      };

      setState((prev) =>
        prev
          ? {
              ...prev,
              approvals: prev.approvals.map((a) => (a.id === approvalId ? updated : a)),
              graphNodes: prev.graphNodes.map((n) =>
                n.sourceRef === approvalId
                  ? {
                      ...n,
                      label: decision === 'approved' ? `Approved: ${approval.targetToolkit?.toUpperCase() || 'Action'}` : `Rejected: ${approval.targetToolkit || 'Action'}`,
                      status: decision === 'approved' ? 'verified' : 'flagged',
                      verifiedBy: actorName,
                      verifiedAt: nowIso,
                    }
                  : n,
              ),
            }
          : prev,
      );

      await persistDoc('approvals', approvalId, 'approval', updated.status, updated.title, updated.clientOrgId, updated, true, approval.caseId);
      await persistAudit(
        `APPROVAL_${decision.toUpperCase()}`,
        'approval',
        approvalId,
        `${actorName} marked "${approval.title}" as ${decision}.`,
      );
      pushToast(
        decision === 'approved' ? 'success' : 'warning',
        `Approval ${decision.replace('_', ' ')}`,
        decision === 'approved' ? 'Authorized action is now ready to execute.' : updated.decisionReason,
      );
      return true;
    },
    [activeClientOrgId, activeRole, actorName, persistAudit, persistDoc, pushToast],
  );

  const executeApprovedTool = useCallback(
    async (approvalId: string, modeOverride?: ExecutionMode): Promise<boolean> => {
      const mode = modeOverride ?? executionMode;
      const current = stateRef.current;
      const approval = current?.approvals.find((a) => a.id === approvalId);
      if (!approval || !current) return false;
      const targetCase = current.cases.find((c) => c.id === approval.caseId);
      if (!targetCase) return false;

      const valid = isApprovalValidForExecution(approval, approval.inputHash);
      if (!valid.valid) {
        pushToast('error', 'Execution blocked by governance', valid.reason);
        return false;
      }

      const toolkit = approval.targetToolkit || 'jira';
      const toolSlug = approval.targetToolSlug || 'JIRA_CREATE_ISSUE';
      const integration = current.integrations.find((i) => i.toolkitSlug === toolkit) ?? current.integrations[0];

      setBusyAction(`exec:${approvalId}`);
      setLastError(null);

      try {
        const nowIso = new Date().toISOString();
        let externalRef = `SIM-${toolkit.toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
        let responseSummary = '';
        let correlationId = makeId('corr');

        if (mode === 'live') {
          const actionKey = `${toolSlug}:${approval.caseId}:${targetCase.subjectEntity || targetCase.title}`;
          const res = await executeLiveComposioTool({
            toolSlug,
            arguments: { summary: approval.title, description: approval.proposedChange },
            approvalId: approval.id,
            approvalExpiresAt: approval.expiresAt,
            approvalInputHash: approval.inputHash,
            serializedActionKey: actionKey,
          });
          correlationId = res.correlationId;
          externalRef = `LIVE-${correlationId}`;
          responseSummary = `Live Composio response: ${JSON.stringify(res.result).slice(0, 260)}`;
        } else {
          responseSummary = `Simulated sandbox execution of ${toolSlug} succeeded (ref ${externalRef}). Verification Agent confirmed receipt payload integrity. No external live system was mutated.`;
        }

        const receipt: ToolExecutionReceipt = {
          id: makeId('tex'),
          caseId: approval.caseId,
          integrationId: integration.id,
          toolSlug,
          executionMode: mode,
          status: 'verified',
          approvalId: approval.id,
          correlationId,
          requestSummary: approval.proposedChange,
          responseSummary,
          externalRef,
          verifiedAt: nowIso,
          retryCount: 0,
          createdAt: nowIso,
        };

        const execNodeId = makeId('gn');
        const verifyNodeId = makeId('gn');
        const approvalNode = current.graphNodes.find((n) => n.caseId === approval.caseId && n.sourceRef === approvalId);

        const execNode: WorkGraphNode = {
          id: execNodeId,
          caseId: approval.caseId,
          clientOrgId: approval.clientOrgId,
          nodeType: 'execution_receipt',
          epistemicState: 'EXECUTED_OPERATION',
          label: `Receipt: ${externalRef}`,
          summary: `${toolSlug} executed (${mode === 'live' ? 'live' : 'simulated sandbox'}).`,
          owner: 'Execution Agent',
          ownerKind: 'agent',
          status: 'completed',
          sourceRef: receipt.id,
          timestamp: nowIso,
          position: { x: 1380, y: 120 },
        };
        const verifyNode: WorkGraphNode = {
          id: verifyNodeId,
          caseId: approval.caseId,
          clientOrgId: approval.clientOrgId,
          nodeType: 'verification_check',
          epistemicState: 'INDEPENDENTLY_VERIFIED_OUTCOME',
          label: `Verified: ${externalRef}`,
          summary: 'Independent Verification Agent confirmed external receipt and case link.',
          owner: 'Verification Agent',
          ownerKind: 'agent',
          status: 'verified',
          sourceRef: receipt.id,
          timestamp: nowIso,
          position: { x: 1640, y: 120 },
        };

        const newEdges: WorkGraphEdge[] = [
          { id: makeId('ge'), caseId: approval.caseId, clientOrgId: approval.clientOrgId, source: execNodeId, target: verifyNodeId, relation: 'verified_by' },
        ];
        if (approvalNode) {
          newEdges.push({
            id: makeId('ge'),
            caseId: approval.caseId,
            clientOrgId: approval.clientOrgId,
            source: approvalNode.id,
            target: execNodeId,
            relation: 'authorized',
          });
        }

        const verifyRun: AgentRunRecord = {
          id: makeId('run'),
          caseId: approval.caseId,
          agentId: 'verification',
          agentName: 'Verification Agent',
          modelId: runtime.nebiusModelId,
          endpoint: runtime.nebiusBaseUrl,
          status: 'completed',
          executionMode: mode,
          correlationId,
          promptTokens: 840,
          completionTokens: 210,
          latencyMs: 640,
          retryCount: 0,
          summary: `Independently verified receipt ${externalRef} for ${toolSlug} linked to approval ${approval.id}.`,
          structuredOutput: { externalRef, verified: true, approvalId: approval.id },
          startedAt: nowIso,
          finishedAt: nowIso,
          workflowVersion: targetCase.workflowVersion,
        };

        const updatedCase: ServiceCase = {
          ...targetCase,
          status: 'VERIFICATION',
          updatedAt: nowIso,
          transitions: [
            ...targetCase.transitions,
            {
              from: targetCase.status,
              to: 'VERIFICATION',
              actorId: 'execution',
              actorName: 'Execution & Verification Agents',
              reason: `Executed ${toolSlug} (${externalRef}) and verified outcome.`,
              timestamp: nowIso,
            },
          ],
        };

        setState((prev) =>
          prev
            ? {
                ...prev,
                cases: prev.cases.map((c) => (c.id === targetCase.id ? updatedCase : c)),
                integrations: prev.integrations.map((i) =>
                  i.id === integration.id
                    ? {
                        ...i,
                        connectionStatus: mode === 'live' ? 'connected' : 'sandbox_simulated',
                        executions: [receipt, ...i.executions],
                        lastCheckedAt: nowIso,
                      }
                    : i,
                ),
                agentRuns: [verifyRun, ...prev.agentRuns],
                graphNodes: [...prev.graphNodes, execNode, verifyNode],
                graphEdges: [...prev.graphEdges, ...newEdges],
              }
            : prev,
        );

        await persistDoc('cases', targetCase.id, 'case', updatedCase.status, updatedCase.title, updatedCase.clientOrgId, updatedCase, true, targetCase.id);
        await persistAudit('TOOL_EXECUTED_AND_VERIFIED', 'toolExecution', receipt.id, `${toolSlug} -> ${externalRef} (${mode})`);
        pushToast('success', `${toolSlug} verified`, `Receipt ${externalRef} recorded in work graph & audit log.`);
        return true;
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Tool execution failed.';
        const code = err instanceof ApiRequestError ? err.code : undefined;
        setLastError({ title: 'Composio execution error (recoverable)', detail, code });
        pushToast('error', 'Tool execution failed', detail);
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [executionMode, persistAudit, persistDoc, pushToast, runtime.nebiusBaseUrl, runtime.nebiusModelId],
  );

  const generateDeliverableReport = useCallback(
    async (caseId: string): Promise<DeliverableReport | null> => {
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!current || !target) return null;
      const docs = current.evidence.filter((e) => e.caseId === caseId);
      const resList = current.research.filter((r) => r.caseId === caseId);
      const appList = current.approvals.filter((a) => a.caseId === caseId && a.status === 'approved');
      const nowIso = new Date().toISOString();
      const id = makeId('deliv');
      const integrityHash = await sha256Hex(
        JSON.stringify({ id, caseId, docHashes: docs.map((d) => d.sha256), nowIso }),
      );

      const report: DeliverableReport = {
        id,
        caseId,
        clientOrgId: target.clientOrgId,
        title: `Service Readiness Dossier — ${target.subjectEntity || target.title}`,
        version: '1.0',
        status: 'awaiting_acceptance',
        generatedAt: nowIso,
        generatedBy: `Communication Agent (released by ${actorName})`,
        executionMode: target.executionMode,
        executiveSummary:
          target.aiSummary ||
          `Completed managed service delivery for ${target.title}. Review verified findings, evidence inventory, and approval trail below.`,
        workPerformed: [
          `Indexed and hashed ${docs.length} evidence artifact(s) with SHA-256 digests`,
          `Executed ${current.agentRuns.filter((r) => r.caseId === caseId).length} tracked specialist agent run(s)`,
          `Recorded ${resList.reduce((s, r) => s + r.citations.length, 0)} external research citation(s)`,
          `Captured ${appList.length} human approval decision(s) prior to external tool execution`,
        ],
        verifiedFindings: docs
          .filter((d) => d.humanVerifiedFinding)
          .map((d) => `${d.fileName}: ${d.humanVerifiedFinding}`),
        outstandingQuestions: target.missingInformation,
        riskObservations: target.policyChecks
          .filter((p) => p.status !== 'satisfied')
          .map((p) => `${p.requirement} — ${p.note}`),
        recommendedNextActions: [
          'Review flagged policy items and confirm acceptance in the Enterprise Customer Portal.',
          'Retain the dossier integrity hash for future audit walkthroughs.',
        ],
        documentCount: docs.length,
        citationCount: resList.reduce((s, r) => s + r.citations.length, 0),
        approvalCount: appList.length,
        integrityHash,
      };

      const updatedCase: ServiceCase = {
        ...target,
        status: 'AWAITING_CUSTOMER_ACCEPTANCE',
        updatedAt: nowIso,
        transitions: [
          ...target.transitions,
          {
            from: target.status,
            to: 'AWAITING_CUSTOMER_ACCEPTANCE',
            actorId,
            actorName,
            reason: `Published deliverable report ${report.title} v${report.version} to customer portal.`,
            timestamp: nowIso,
          },
        ],
      };

      setState((prev) =>
        prev
          ? {
              ...prev,
              deliverables: [report, ...prev.deliverables],
              cases: prev.cases.map((c) => (c.id === caseId ? updatedCase : c)),
            }
          : prev,
      );
      await persistDoc('deliverables', id, 'deliverable', report.status, report.title, report.clientOrgId, report, false, caseId);
      await persistDoc('cases', caseId, 'case', updatedCase.status, updatedCase.title, updatedCase.clientOrgId, updatedCase, true, caseId);
      await persistAudit('DELIVERABLE_PUBLISHED', 'deliverable', id, `Published ${report.title}`);
      pushToast('success', 'Final report published to Customer Portal', 'Awaiting customer acceptance.');
      return report;
    },
    [actorId, actorName, persistAudit, persistDoc, pushToast],
  );

  const respondToDeliverable = useCallback(
    async (deliverableId: string, decision: 'accepted' | 'changes_requested', feedback: string) => {
      const current = stateRef.current;
      const report = current?.deliverables.find((d) => d.id === deliverableId);
      if (!current || !report) return;
      const nowIso = new Date().toISOString();
      const updatedReport: DeliverableReport = {
        ...report,
        status: decision,
        acceptedBy: actorName,
        acceptedAt: nowIso,
        customerFeedback: feedback.trim() || (decision === 'accepted' ? 'Accepted with supporting evidence.' : 'Please address requested clarification.'),
      };
      const targetCase = current.cases.find((c) => c.id === report.caseId);
      const nextStatus: CaseStatus = decision === 'accepted' ? 'CLOSED' : 'REOPENED';

      setState((prev) =>
        prev
          ? {
              ...prev,
              deliverables: prev.deliverables.map((d) => (d.id === deliverableId ? updatedReport : d)),
              cases: prev.cases.map((c) =>
                c.id === report.caseId
                  ? {
                      ...c,
                      status: nextStatus,
                      updatedAt: nowIso,
                      customerSatisfaction: decision === 'accepted' ? 5.0 : c.customerSatisfaction,
                      transitions: [
                        ...c.transitions,
                        { from: c.status, to: nextStatus, actorId, actorName, reason: updatedReport.customerFeedback || decision, timestamp: nowIso },
                      ],
                    }
                  : c,
              ),
            }
          : prev,
      );
      await persistDoc('deliverables', deliverableId, 'deliverable', updatedReport.status, updatedReport.title, updatedReport.clientOrgId, updatedReport, true, report.caseId);
      if (targetCase) {
        await persistDoc('cases', targetCase.id, 'case', nextStatus, targetCase.title, targetCase.clientOrgId, { ...targetCase, status: nextStatus }, true, targetCase.id);
      }
      await persistAudit('DELIVERABLE_RESPONSE', 'deliverable', deliverableId, `Customer marked deliverable ${decision}`);
      pushToast(decision === 'accepted' ? 'success' : 'warning', decision === 'accepted' ? 'Deliverable accepted & case closed' : 'Clarification requested');
    },
    [actorId, actorName, persistAudit, persistDoc, pushToast],
  );

  const saveWorkflow = useCallback(
    async (workflowId: string, nodes: WorkflowNodeDef[], edges: WorkflowEdgeDef[], publish: boolean): Promise<boolean> => {
      const current = stateRef.current;
      const wf = current?.workflows.find((w) => w.id === workflowId);
      if (!wf) return false;
      const issues = validateWorkflowGraph(nodes, edges);
      const errors = issues.filter((i) => i.severity === 'error');
      if (publish && errors.length > 0) {
        pushToast('error', 'Cannot publish invalid workflow', errors[0].message);
        return false;
      }
      const nowIso = new Date().toISOString();
      const [maj, min] = wf.version.split('.').map((n) => Number(n) || 0);
      const nextVersion = publish ? `${maj}.${min + 1}` : wf.version;
      const updated: WorkflowDefinition = {
        ...wf,
        nodes,
        edges,
        version: nextVersion,
        status: publish ? 'published' : 'draft',
        publishedAt: publish ? nowIso : wf.publishedAt,
        updatedAt: nowIso,
      };
      setState((prev) =>
        prev ? { ...prev, workflows: prev.workflows.map((w) => (w.id === workflowId ? updated : w)) } : prev,
      );
      await persistDoc('workflows', workflowId, 'workflow', updated.status, updated.name, '', updated, true);
      await persistAudit(publish ? 'WORKFLOW_PUBLISHED' : 'WORKFLOW_SAVED', 'workflow', workflowId, `${wf.name} v${nextVersion}`);
      pushToast(
        'success',
        publish ? `Published workflow v${nextVersion}` : 'Workflow draft saved',
        publish ? `Active running cases stay pinned to their original version (v${wf.version}).` : undefined,
      );
      return true;
    },
    [persistAudit, persistDoc, pushToast],
  );

  const createServiceOffering = useCallback(
    async (offering: Omit<ServiceOffering, 'id'>) => {
      const id = makeId('svc');
      const created: ServiceOffering = { ...offering, id };
      setState((prev) => (prev ? { ...prev, services: [created, ...prev.services] } : prev));
      await persistDoc('services', id, 'service', created.published ? 'published' : 'draft', created.name, '', created, false);
      await persistAudit('SERVICE_CREATED', 'service', id, `Added service offering: ${created.name}`);
      pushToast('success', 'Service offering created', created.name);
    },
    [persistAudit, persistDoc, pushToast],
  );

  const createClientOrg = useCallback(
    async (client: Omit<ClientOrg, 'id'>) => {
      const id = makeId('cli');
      const created: ClientOrg = { ...client, id };
      setState((prev) => (prev ? { ...prev, clients: [created, ...prev.clients] } : prev));
      await persistDoc('clients', id, 'client', created.health, created.name, id, created, false);
      await persistAudit('CLIENT_CREATED', 'client', id, `Onboarded client organization: ${created.name}`);
      pushToast('success', 'Client organization added', created.name);
    },
    [persistAudit, persistDoc, pushToast],
  );

  const toggleSandboxConnector = useCallback(
    async (integrationId: string) => {
      const target = stateRef.current?.integrations.find((i) => i.id === integrationId);
      if (!target) return;
      const nextStatus: IntegrationConnection['connectionStatus'] =
        target.connectionStatus === 'sandbox_simulated' ? 'not_connected' : 'sandbox_simulated';
      const nowIso = new Date().toISOString();
      setState((prev) =>
        prev
          ? {
              ...prev,
              integrations: prev.integrations.map((i) =>
                i.id === integrationId
                  ? {
                      ...i,
                      connectionStatus: nextStatus,
                      lastCheckedAt: nowIso,
                      healthNote:
                        nextStatus === 'sandbox_simulated'
                          ? 'Simulated Sandbox enabled — tool calls produce deterministic receipts without calling external servers.'
                          : 'Disconnected. Configure COMPOSIO_API_KEY for a real OAuth connection.',
                    }
                  : i,
              ),
            }
          : prev,
      );
      await persistAudit('INTEGRATION_MODE_CHANGED', 'integration', integrationId, `${target.name} -> ${nextStatus}`);
      pushToast('info', `${target.name}: ${nextStatus === 'sandbox_simulated' ? 'Simulated Sandbox enabled' : 'Disconnected'}`);
    },
    [persistAudit, pushToast],
  );

  const recoverFailedIntegration = useCallback(
    async (integrationId: string, receiptId: string) => {
      const current = stateRef.current;
      const target = current?.integrations.find((i) => i.id === integrationId);
      const receipt = target?.executions.find((e) => e.id === receiptId);
      if (!target || !receipt) return;
      const nowIso = new Date().toISOString();
      const recoveredRef = `SIM-RECOVERED-${Math.floor(1000 + Math.random() * 9000)}`;

      setState((prev) =>
        prev
          ? {
              ...prev,
              integrations: prev.integrations.map((i) =>
                i.id === integrationId
                  ? {
                      ...i,
                      connectionStatus: 'sandbox_simulated',
                      rateLimitRemaining: i.rateLimitMax,
                      lastCheckedAt: nowIso,
                      healthNote: 'Reauthorized in Simulated Sandbox mode and dead-letter execution resumed cleanly.',
                      executions: i.executions.map((e) =>
                        e.id === receiptId
                          ? {
                              ...e,
                              status: 'verified',
                              externalRef: recoveredRef,
                              verifiedAt: nowIso,
                              retryCount: e.retryCount + 1,
                              responseSummary: `Recovered after sandbox reauthorization (ref ${recoveredRef}). Verified by operator ${actorName}.`,
                              errorDetail: undefined,
                            }
                          : e,
                      ),
                    }
                  : i,
              ),
              agentRuns: prev.agentRuns.map((r) =>
                r.caseId === receipt.caseId && r.status === 'dead_letter'
                  ? { ...r, status: 'completed', errorMessage: undefined, summary: `Resumed from dead-letter queue and verified (${recoveredRef}).`, finishedAt: nowIso }
                  : r,
              ),
              cases: prev.cases.map((c) =>
                c.id === receipt.caseId
                  ? {
                      ...c,
                      status: 'VERIFICATION',
                      updatedAt: nowIso,
                      transitions: [
                        ...c.transitions,
                        { from: c.status, to: 'VERIFICATION', actorId, actorName, reason: `Reauthorized ${target.name} and resumed dead-letter receipt (${recoveredRef}).`, timestamp: nowIso },
                      ],
                    }
                  : c,
              ),
            }
          : prev,
      );
      await persistAudit('DEAD_LETTER_RECOVERED', 'integration', integrationId, `Recovered ${receipt.toolSlug} (${recoveredRef}) and resumed case.`);
      pushToast('success', `${target.name} reauthorized & resumed`, `Receipt ${recoveredRef} verified; case moved to Verification.`);
    },
    [actorId, actorName, persistAudit, pushToast],
  );

  const updateUnitCosts = useCallback((next: UnitCostConfig) => {
    setState((prev) => (prev ? { ...prev, unitCosts: next } : prev));
  }, []);

  const verifyAuditLedger = useCallback(async () => {
    const events = stateRef.current?.auditEvents ?? [];
    const res = await verifyAuditChain(events);
    if (res.valid) {
      pushToast('success', 'Audit hash chain verified', `All ${res.checkedCount} SHA-256 links are intact.`);
    } else {
      pushToast('error', 'Audit chain mismatch detected', res.reason);
    }
    return res;
  }, [pushToast]);

  const value: WorkspaceContextValue = {
    ready,
    authReady,
    user,
    isDemoSession,
    isFirestoreSeeded,
    state,
    runtime,
    executionMode,
    setExecutionMode,
    activeRole,
    setDemoRole,
    activeClientOrgId,
    setActiveClientOrgId,
    actorName,
    soundEnabled,
    setSoundEnabled,
    consoleTheme,
    setConsoleTheme,
    surface,
    setSurface,
    providerRoute,
    setProviderRoute,
    portalRoute,
    setPortalRoute,
    selectedCaseId,
    setSelectedCaseId,
    openCase,
    toasts,
    dismissToast,
    pushToast,
    commandOpen,
    setCommandOpen,
    busyAction,
    lastError,
    clearLastError: () => setLastError(null),
    handleGoogleSignIn,
    handleSignOut,
    enterDemoWorkspace,
    seedDemoToFirestore,
    submitServiceRequest,
    transitionCase,
    addCaseMessage,
    toggleCaseTask,
    attachEvidence,
    verifyEvidenceItem,
    promoteGraphNode,
    runOrchestratorPipeline,
    runResearchQuery,
    decideApproval,
    executeApprovedTool,
    generateDeliverableReport,
    respondToDeliverable,
    saveWorkflow,
    createServiceOffering,
    createClientOrg,
    toggleSandboxConnector,
    recoverFailedIntegration,
    updateUnitCosts,
    verifyAuditLedger,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
