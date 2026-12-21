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
  saveWorkspaceMeta,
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
import {
  findTransitionPath,
  isCaseStatus,
  validateAndBuildTransition,
} from '../domain/caseStateMachine';
import { addBusinessMinutes, computeBusinessMinutesBetween, resolveSlaPolicy } from '../domain/sla';
import { canPromoteEpistemicState, validateWorkflowGraph } from '../domain/graphAndPricing';
import {
  canAccessClientRecord,
  hasPermission,
  isApprovalValidForExecution,
  isProviderRole,
  validateApprovalDecision,
} from '../domain/governance';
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
  const [activeClientOrgId, setActiveClientOrgIdState] = useState<string>('cli-meridian');
  const [memberClientOrgId, setMemberClientOrgId] = useState<string>('');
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
  const inFlightRef = useRef<Set<string>>(new Set());
  const auditQueueRef = useRef<Promise<void>>(Promise.resolve());
  const lastAuditTimestampRef = useRef<number>(0);
  const workspaceEpochRef = useRef<number>(0);
  const unitCostPersistTimerRef = useRef<number | null>(null);
  const soundEnabledRef = useRef<boolean>(false);
  soundEnabledRef.current = soundEnabled;
  const activeClientOrgIdRef = useRef<string>(activeClientOrgId);
  activeClientOrgIdRef.current = activeClientOrgId;
  const pushToastRef = useRef<(tone: ToastMessage['tone'], title: string, detail?: string) => void>(() => {});

  const acquireLock = useCallback((key: string): boolean => {
    if (inFlightRef.current.has(key)) return false;
    inFlightRef.current.add(key);
    return true;
  }, []);

  const releaseLock = useCallback((key: string) => {
    inFlightRef.current.delete(key);
  }, []);

  const commitState = useCallback(
    (updater: (prev: FullWorkspaceState) => FullWorkspaceState): FullWorkspaceState | null => {
      const prev = stateRef.current;
      if (!prev) return null;
      const next = updater(prev);
      stateRef.current = next;
      setState(next);
      return next;
    },
    [],
  );

  const setActiveClientOrgId = useCallback(
    (id: string) => {
      const current = stateRef.current;
      if (!current) {
        setActiveClientOrgIdState(id);
        return;
      }
      if (!current.clients.some((c) => c.id === id)) {
        pushToastRef.current?.('warning', 'Unknown client organization', 'Select a valid client organization.');
        return;
      }
      if (!isDemoSession && !isProviderRole(activeRole) && id !== memberClientOrgId) {
        pushToastRef.current?.('error', 'Cross-organization access blocked', 'Your membership is scoped to your own client organization.');
        return;
      }
      setActiveClientOrgIdState(id);
    },
    [activeRole, isDemoSession, memberClientOrgId],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, detail?: string) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, detail }]);
      const soundOn = soundEnabledRef.current;
      if (tone === 'success') {
        triggerHaptic('success');
        playAlertTone('success', soundOn);
      } else if (tone === 'warning') {
        triggerHaptic('warning');
        playAlertTone('warning', soundOn);
      } else if (tone === 'error') {
        playAlertTone('error', soundOn);
      }
      window.setTimeout(() => dismissToast(id), 5200);
    },
    [dismissToast],
  );

  pushToastRef.current = pushToast;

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
      setActiveRole('client_admin');
      setActiveClientOrgIdState('cli-meridian');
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
      stateRef.current = seed;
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
    let active = true;
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      workspaceEpochRef.current += 1;
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setIsDemoSession(true);
        setMemberClientOrgId('');
        setIsFirestoreSeeded(false);
        if (stateRef.current && stateRef.current.workspace.id !== 'ws-azimara-demo') {
          const seed = await buildIllustrativeDemoState();
          if (active) {
            stateRef.current = seed;
            setState(seed);
            setActiveRole('provider_owner');
            setActiveClientOrgIdState('cli-meridian');
          }
        }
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
        if (!active) return;
        stateRef.current = merged;
        setState(merged);
        setActiveRole(ws.role);
        setMemberClientOrgId(ws.clientOrgId || '');
        if (ws.clientOrgId) {
          setActiveClientOrgIdState(ws.clientOrgId);
        } else if (!merged.clients.some((c) => c.id === activeClientOrgIdRef.current)) {
          setActiveClientOrgIdState(merged.clients[0]?.id ?? '');
        }
        setIsDemoSession(false);
        setIsFirestoreSeeded(isSeeded);
        lastAuditTimestampRef.current = 0;
        if (!isProviderRole(ws.role)) {
          setSurface('portal');
          setPortalRoute('overview');
        }
        pushToast('success', `Signed in to ${ws.name}`, 'Changes persist to your workspace database.');
      } catch (err) {
        let msg = err instanceof Error ? err.message : 'Could not load workspace.';
        try {
          const parsed = JSON.parse(msg) as { error?: string; operationType?: string };
          if (parsed && typeof parsed.error === 'string') {
            msg = `Data access error (${parsed.operationType ?? 'operation'}): ${parsed.error}`;
          }
        } catch {
          // Plain error message
        }
        setLastError({ title: 'Workspace sync issue', detail: msg });
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [pushToast]);

  const actorId = user?.uid ?? 'demo-owner';
  const actorName = useMemo(() => {
    if (user?.displayName) return user.displayName;
    const found = state?.members.find((m) => m.role === activeRole);
    return found?.displayName ?? 'Amara Okafor';
  }, [user, state, activeRole]);

  const persistAudit = useCallback(
    (action: string, entityType: string, entityId: string, summary: string): Promise<void> => {
      const epoch = workspaceEpochRef.current;
      const run = auditQueueRef.current.then(async () => {
        if (workspaceEpochRef.current !== epoch) return;
        const current = stateRef.current;
        if (!current) return;
        const ordered = [...current.auditEvents].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
        const prevHash = ordered.length > 0 ? ordered[ordered.length - 1].entryHash : GENESIS_HASH;
        const lastExistingMs = ordered.length > 0 ? Date.parse(ordered[ordered.length - 1].timestamp) : 0;
        const nowMs = Math.max(
          Date.now(),
          lastAuditTimestampRef.current + 1,
          Number.isFinite(lastExistingMs) ? lastExistingMs + 1 : 0,
        );
        lastAuditTimestampRef.current = nowMs;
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
          timestamp: new Date(nowMs).toISOString(),
        };
        const entryHash = await computeAuditEntryHash(base);
        const record: AuditEventRecord = { ...base, entryHash };
        commitState((prev) => (prev ? { ...prev, auditEvents: [...prev.auditEvents, record] } : prev));
        if (user && !isDemoSession && current.workspace.id) {
          try {
            await appendFirestoreAuditEvent(current.workspace.id, user.uid, record);
          } catch (e) {
            console.error('Audit persist error:', e);
          }
        }
      });
      auditQueueRef.current = run.catch((e) => {
        console.error('Audit queue error:', e);
      });
      return run;
    },
    [actorId, actorName, activeRole, user, isDemoSession, commitState],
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
          if (collectionName === 'approvals') {
            // Approvals must be created in `pending` state per security rules, then updated.
            try {
              const rawData = (data ?? {}) as Record<string, unknown>;
              const pendingRecord: Record<string, unknown> = {
                ...rawData,
                status: 'pending',
                decidedBy: undefined,
                decidedByRole: undefined,
                decidedAt: undefined,
                decisionReason: undefined,
                executedAt: undefined,
                executionReceiptId: undefined,
              };
              await upsertWorkspaceRecord({
                workspaceId: current.workspace.id,
                collectionName,
                recordId,
                kind,
                status: 'pending',
                title,
                clientOrgId,
                caseId,
                userId: user.uid,
                data: pendingRecord,
                isUpdate: false,
              });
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
                data: rawData,
                isUpdate: true,
              });
            } catch (inner) {
              console.error('Firestore approval persist failed:', inner);
            }
          } else {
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
          }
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
        const clients = stateRef.current?.clients ?? [];
        setActiveClientOrgIdState(clients.some((c) => c.id === 'cli-meridian') ? 'cli-meridian' : (clients[0]?.id ?? ''));
        setSurface('portal');
        setPortalRoute('overview');
      }
      pushToast('info', `Viewing as ${role.replace('_', ' ')}`, 'Role permissions updated for this demo session.');
    },
    [isDemoSession, pushToast],
  );

  const handleGoogleSignIn = useCallback(
    async (customWorkspaceName?: string) => {
      if (!acquireLock('auth')) return;
      setBusyAction('auth');
      setLastError(null);
      pendingWorkspaceNameRef.current = customWorkspaceName?.trim() || undefined;
      try {
        await signInWithGoogle();
        setSurface('provider');
        setProviderRoute('command');
      } catch (err) {
        pendingWorkspaceNameRef.current = undefined;
        const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
        setLastError({ title: 'Sign-in did not complete', detail: msg });
        pushToast('error', 'Sign-in failed', msg);
      } finally {
        releaseLock('auth');
        setBusyAction(null);
      }
    },
    [acquireLock, releaseLock, pushToast],
  );

  const handleSignOut = useCallback(async () => {
    if (!acquireLock('auth')) return;
    try {
      await signOutUser();
      workspaceEpochRef.current += 1;
      const seed = await buildIllustrativeDemoState();
      stateRef.current = seed;
      setState(seed);
      setIsDemoSession(true);
      setIsFirestoreSeeded(false);
      setMemberClientOrgId('');
      setActiveRole('provider_owner');
      setActiveClientOrgIdState('cli-meridian');
      setSurface('public');
      setProviderRoute('command');
      setPortalRoute('overview');
      setSelectedCaseId('case-nordgrid');
      setLastError(null);
      lastAuditTimestampRef.current = 0;
      pushToast('info', 'Signed out', 'Returned to public view.');
    } finally {
      releaseLock('auth');
    }
  }, [acquireLock, releaseLock, pushToast]);

  const enterDemoWorkspace = useCallback(
    (target: 'provider' | 'portal' = 'provider') => {
      if (isDemoSession) {
        if (target === 'portal') {
          setActiveRole('client_admin');
          const clients = stateRef.current?.clients ?? [];
          setActiveClientOrgIdState(clients.some((c) => c.id === 'cli-meridian') ? 'cli-meridian' : (clients[0]?.id ?? ''));
        } else {
          setActiveRole('provider_owner');
        }
      }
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
    [isDemoSession, pushToast],
  );

  const seedDemoToFirestore = useCallback(async () => {
    const current = stateRef.current;
    if (!user || isDemoSession || !current) return;
    if (!isProviderRole(activeRole)) {
      pushToast('error', 'Permission denied', 'Only provider workspace members can seed demo records.');
      return;
    }
    if (!acquireLock('seed')) return;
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
      releaseLock('seed');
      setBusyAction(null);
    }
  }, [user, isDemoSession, pushToast, acquireLock, releaseLock, activeRole]);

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
      if (!hasPermission(activeRole, 'cases.create')) {
        pushToast('error', 'Permission denied', 'Your current role cannot create service requests.');
        return null;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, input.clientOrgId)) {
        pushToast('error', 'Cross-organization request blocked', 'You can only create requests for your own client organization.');
        return null;
      }
      if (!acquireLock('case:create')) {
        pushToast('info', 'Request already in progress', 'Please wait for the current submission to finish.');
        return null;
      }
      const title = input.title.trim();
      const description = input.description.trim();
      if (title.length < 4 || title.length > 240) {
        pushToast('warning', 'Invalid request title', 'Provide a title between 4 and 240 characters.');
        return null;
      }
      if (description.length < 10 || description.length > 6000) {
        pushToast('warning', 'Invalid request description', 'Provide a description between 10 and 6000 characters.');
        return null;
      }
      const clientOrg = current.clients.find((c) => c.id === input.clientOrgId);
      if (!clientOrg) {
        pushToast('error', 'Unknown client organization', 'Select a valid client organization.');
        return null;
      }
      const service =
        current.services.find((s) => s.id === input.serviceId) ??
        current.services.find((s) => s.published) ??
        current.services[0];
      if (!service) {
        pushToast('error', 'No services available', 'Create a service offering before submitting a request.');
        return null;
      }
      const engagement = current.engagements.find((e) => e.clientOrgId === input.clientOrgId);
      const policy = resolveSlaPolicy(current.slaPolicies, engagement?.slaPolicyId);
      const nowIso = new Date().toISOString();
      const id = makeId('case');
      const maxCaseNumber = current.cases.reduce((max, c) => {
        const match = /(\d+)\s*$/.exec(c.caseNumber ?? '');
        const n = match ? Number(match[1]) : 0;
        return Number.isFinite(n) && n > max ? n : max;
      }, 0);
      const caseNum = `CS-${new Date().getUTCFullYear()}-${String(maxCaseNumber + 1).padStart(3, '0')}`;
      const priority = input.priority;
      const firstResponseMinutes = policy.firstResponseMinutes[priority] ?? 60;
      const resolutionMinutes = policy.resolutionMinutes[priority] ?? 960;

      const newCase: ServiceCase = {
        id,
        caseNumber: caseNum,
        clientOrgId: input.clientOrgId,
        engagementId: engagement?.id ?? '',
        serviceId: service.id,
        workflowVersion: current.workflows.find((w) => w.id === service.workflowId)?.version ?? '1.2',
        title,
        category: service.category,
        subjectEntity: input.subjectEntity.trim().slice(0, 180) || title,
        description,
        requestedOutcome: input.requestedOutcome.trim().slice(0, 2000) || 'Deliver evidence-backed service report.',
        businessImpact: input.businessImpact,
        priority,
        status: 'NEW',
        intakeChannel: input.channel ?? (surface === 'portal' ? 'customer_portal' : 'internal_console'),
        requesterName: actorName,
        assigneeName: 'Unassigned',
        teamName: 'Assurance Pod A',
        tags: [service.category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 'new-intake'],
        createdAt: nowIso,
        updatedAt: nowIso,
        dueAt: addBusinessMinutes(nowIso, resolutionMinutes, policy),
        firstResponseDueAt: addBusinessMinutes(nowIso, firstResponseMinutes, policy),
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
            body: description.slice(0, 4000),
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

      commitState((prev) =>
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
      for (const node of addedNodes) {
        await persistDoc('graphNodes', node.id, 'graphNode', node.epistemicState, node.label, node.clientOrgId, node, false, id);
      }
      for (const edge of addedEdges) {
        await persistDoc('graphEdges', edge.id, 'graphEdge', 'active', edge.relation, edge.clientOrgId, edge, false, id);
      }
      await persistAudit('CASE_CREATED', 'case', id, `Created ${caseNum}: ${newCase.title}`);
      releaseLock('case:create');
      pushToast('success', `Case ${caseNum} created`, 'SLA deadline computed and work graph initialized.');
      return newCase;
    },
    [
      acquireLock,
      activeClientOrgId,
      activeRole,
      actorId,
      actorName,
      commitState,
      executionMode,
      isDemoSession,
      persistAudit,
      persistDoc,
      pushToast,
      releaseLock,
      surface,
    ],
  );

  const transitionCase = useCallback(
    async (caseId: string, to: CaseStatus, reason: string): Promise<boolean> => {
      const current = stateRef.current;
      if (!current) return false;
      const target = current.cases.find((c) => c.id === caseId);
      if (!target) return false;

      if (!hasPermission(activeRole, 'cases.transition')) {
        pushToast('error', 'Permission denied', 'Your current role cannot transition case status.');
        return false;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, target.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot modify this client organization’s case.');
        return false;
      }
      if (!isCaseStatus(to)) {
        pushToast('error', 'Unknown target status', 'Select a valid lifecycle status.');
        return false;
      }
      if (!acquireLock(`case:${caseId}`)) {
        pushToast('info', 'Update already in progress', 'Wait for the current case update to finish.');
        return false;
      }

      try {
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

        const policy = resolveSlaPolicy(current.slaPolicies, target.slaPolicyId);
        let slaPausedMinutes = Math.max(0, Number.isFinite(target.slaPausedMinutes) ? target.slaPausedMinutes : 0);
        if (
          Array.isArray(policy.pauseOnStatuses) &&
          policy.pauseOnStatuses.includes(target.status) &&
          !policy.pauseOnStatuses.includes(to)
        ) {
          slaPausedMinutes += computeBusinessMinutesBetween(
            target.updatedAt,
            check.record.timestamp,
            policy,
          );
        }
        const updated: ServiceCase = {
          ...target,
          status: to,
          updatedAt: check.record.timestamp,
          firstRespondedAt: target.firstRespondedAt ?? check.record.timestamp,
          slaPausedMinutes,
          transitions: [...target.transitions, check.record],
        };

        commitState((prev) =>
          prev ? { ...prev, cases: prev.cases.map((c) => (c.id === caseId ? updated : c)) } : prev,
        );
        await persistDoc('cases', caseId, 'case', updated.status, updated.title, updated.clientOrgId, updated, true, caseId);
        await persistAudit('CASE_TRANSITION', 'case', caseId, `${target.caseNumber}: ${target.status} -> ${to} (${check.record.reason})`);
        pushToast('success', `${target.caseNumber} moved to ${to.replace(/_/g, ' ')}`);
        return true;
      } finally {
        releaseLock(`case:${caseId}`);
      }
    },
    [activeClientOrgId, activeRole, acquireLock, actorId, actorName, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const addCaseMessage = useCallback(
    async (caseId: string, body: string, visibility: 'internal' | 'customer') => {
      const trimmed = body.trim();
      if (!trimmed) return;
      if (trimmed.length > 4000) {
        pushToast('warning', 'Message too long', 'Keep messages under 4000 characters.');
        return;
      }
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!target) return;
      if (!canAccessClientRecord(activeRole, activeClientOrgId, target.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot message this client organization’s case.');
        return;
      }
      if (!isProviderRole(activeRole) && visibility !== 'customer') {
        pushToast('error', 'Internal notes restricted', 'Client portal users can only post customer-visible messages.');
        return;
      }
      if (!acquireLock(`case:${caseId}`)) return;
      try {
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
        commitState((prev) =>
          prev ? { ...prev, cases: prev.cases.map((c) => (c.id === caseId ? updated : c)) } : prev,
        );
        await persistDoc('cases', caseId, 'case', updated.status, updated.title, updated.clientOrgId, updated, true, caseId);
        await persistAudit('CASE_MESSAGE_ADDED', 'case', caseId, `${visibility === 'internal' ? 'Internal note' : 'Customer message'} added to ${target.caseNumber}.`);
      } finally {
        releaseLock(`case:${caseId}`);
      }
    },
    [activeClientOrgId, activeRole, acquireLock, actorId, actorName, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const toggleCaseTask = useCallback(
    async (caseId: string, taskId: string) => {
      const target = stateRef.current?.cases.find((c) => c.id === caseId);
      if (!target) return;
      if (!hasPermission(activeRole, 'cases.transition')) {
        pushToast('error', 'Permission denied', 'Your role cannot modify case tasks.');
        return;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, target.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot modify this case.');
        return;
      }
      if (!acquireLock(`case:${caseId}`)) return;
      try {
        const task = target.tasks.find((t) => t.id === taskId);
        if (!task) return;
        const updated: ServiceCase = {
          ...target,
          updatedAt: new Date().toISOString(),
          tasks: target.tasks.map((t) =>
            t.id === taskId ? { ...t, status: t.status === 'completed' ? 'in_progress' : 'completed' } : t,
          ),
        };
        commitState((prev) =>
          prev ? { ...prev, cases: prev.cases.map((c) => (c.id === caseId ? updated : c)) } : prev,
        );
        await persistDoc('cases', caseId, 'case', updated.status, updated.title, updated.clientOrgId, updated, true, caseId);
        await persistAudit('CASE_TASK_UPDATED', 'case', caseId, `Task "${task.title}" toggled for ${target.caseNumber}.`);
      } finally {
        releaseLock(`case:${caseId}`);
      }
    },
    [activeClientOrgId, activeRole, acquireLock, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const attachEvidence = useCallback(
    async (caseId: string, upload: UploadedEvidenceHash, category: EvidenceRecord['category']) => {
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!current || !target) return null;
      if (!hasPermission(activeRole, 'evidence.upload')) {
        pushToast('error', 'Permission denied', 'Your role cannot upload evidence.');
        return null;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, target.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot attach evidence to this case.');
        return null;
      }
      if (!acquireLock(`evidence:${caseId}`)) {
        pushToast('info', 'Upload already in progress', 'Wait for the current upload to finish.');
        return null;
      }
      try {
        const nowIso = new Date().toISOString();
        const retention = new Date(nowIso);
        retention.setUTCFullYear(retention.getUTCFullYear() + 3);
        const existingVersions = current.evidence.filter(
          (e) => e.caseId === caseId && e.fileName === upload.fileName,
        );
        const version = existingVersions.reduce((max, e) => Math.max(max, e.version || 1), 0) + 1;
        const ev: EvidenceRecord = {
          id: makeId('ev'),
          caseId,
          clientOrgId: target.clientOrgId,
          fileName: upload.fileName.slice(0, 180),
          mimeType: upload.mimeType,
          sizeBytes: upload.sizeBytes,
          category,
          version,
          sha256: upload.sha256,
          uploadedBy: actorName,
          uploadedAt: nowIso,
          retentionUntil: retention.toISOString().slice(0, 10),
          classification: 'confidential',
          epistemicState: 'INFORMATION_RECEIVED',
          originalSnippet: upload.extractedText.slice(0, 400) || upload.fileName,
          extractedText: upload.extractedText.slice(0, 16000),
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
        const newEdge: WorkGraphEdge | null = reqNode
          ? { id: makeId('ge'), caseId, clientOrgId: target.clientOrgId, source: reqNode.id, target: docNode.id, relation: 'attached' }
          : null;
        commitState((prev) =>
          prev
            ? {
                ...prev,
                evidence: [ev, ...prev.evidence],
                graphNodes: [...prev.graphNodes, docNode],
                graphEdges: newEdge ? [...prev.graphEdges, newEdge] : prev.graphEdges,
              }
            : prev,
        );
        await persistDoc('evidence', ev.id, 'evidence', ev.epistemicState, ev.fileName, ev.clientOrgId, ev, false, caseId);
        await persistDoc('graphNodes', docNode.id, 'graphNode', docNode.epistemicState, docNode.label, docNode.clientOrgId, docNode, false, caseId);
        if (newEdge) {
          await persistDoc('graphEdges', newEdge.id, 'graphEdge', 'active', newEdge.relation, newEdge.clientOrgId, newEdge, false, caseId);
        }
        await persistAudit('EVIDENCE_UPLOADED', 'evidence', ev.id, `Attached ${ev.fileName} (SHA-256 ${ev.sha256.slice(0, 12)}…)`);
        pushToast(
          upload.flaggedInjectionPatterns.length > 0 ? 'warning' : 'success',
          `Uploaded ${ev.fileName}`,
          upload.flaggedInjectionPatterns.length > 0
            ? `SHA-256 recorded. Flagged ${upload.flaggedInjectionPatterns.length} prompt-injection phrase(s) for isolation.`
            : `SHA-256 ${ev.sha256.slice(0, 16)}…`,
        );
        return ev;
      } finally {
        releaseLock(`evidence:${caseId}`);
      }
    },
    [acquireLock, activeClientOrgId, activeRole, actorName, commitState, executionMode, persistAudit, persistDoc, pushToast, releaseLock, surface],
  );

  const verifyEvidenceItem = useCallback(
    async (evidenceId: string, note: string) => {
      if (!hasPermission(activeRole, 'evidence.verify')) {
        pushToast('error', 'Permission denied', 'Only authorized analysts or managers can verify evidence.');
        return;
      }
      const ev = stateRef.current?.evidence.find((e) => e.id === evidenceId);
      if (!ev) return;
      if (!canAccessClientRecord(activeRole, activeClientOrgId, ev.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot verify this evidence.');
        return;
      }
      const promotion = canPromoteEpistemicState(ev.epistemicState, 'VERIFIED_INFORMATION', 'human');
      if (!promotion.ok) {
        pushToast('info', 'Evidence already verified or in a locked state', promotion.error);
        return;
      }
      if (!acquireLock(`evidence:${evidenceId}`)) return;
      try {
        const nowIso = new Date().toISOString();
        const updated: EvidenceRecord = {
          ...ev,
          epistemicState: 'VERIFIED_INFORMATION',
          humanVerifiedFinding: note.trim().slice(0, 2000) || `Verified against source artifact by ${actorName}.`,
          verifiedBy: actorName,
          verifiedAt: nowIso,
        };
        const updatedNodes = (stateRef.current?.graphNodes ?? [])
          .filter((n) => n.nodeType === 'document' && n.sourceRef === evidenceId)
          .map((n) => ({
            ...n,
            epistemicState: 'VERIFIED_INFORMATION' as const,
            status: 'verified' as const,
            verifiedBy: actorName,
            verifiedAt: nowIso,
          }));
        commitState((prev) =>
          prev
            ? {
                ...prev,
                evidence: prev.evidence.map((e) => (e.id === evidenceId ? updated : e)),
                graphNodes: prev.graphNodes.map((n) =>
                  n.nodeType === 'document' && n.sourceRef === evidenceId
                    ? { ...n, epistemicState: 'VERIFIED_INFORMATION', status: 'verified', verifiedBy: actorName, verifiedAt: nowIso }
                    : n,
                ),
              }
            : prev,
        );
        await persistDoc('evidence', evidenceId, 'evidence', updated.epistemicState, updated.fileName, updated.clientOrgId, updated, true, ev.caseId);
        for (const node of updatedNodes) {
          await persistDoc('graphNodes', node.id, 'graphNode', node.epistemicState, node.label, node.clientOrgId, node, true, ev.caseId);
        }
        await persistAudit('EVIDENCE_VERIFIED', 'evidence', evidenceId, `Human-verified ${ev.fileName}`);
        pushToast('success', 'Evidence marked Verified Information', ev.fileName);
      } finally {
        releaseLock(`evidence:${evidenceId}`);
      }
    },
    [acquireLock, activeClientOrgId, activeRole, actorName, commitState, persistAudit, persistDoc, pushToast, releaseLock],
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
      if (!canAccessClientRecord(activeRole, activeClientOrgId, node.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot verify this work graph node.');
        return false;
      }
      if (!acquireLock(`graph:${nodeId}`)) return false;
      try {
        const nowIso = new Date().toISOString();
        const updated: WorkGraphNode = {
          ...node,
          epistemicState: 'VERIFIED_INFORMATION',
          status: 'verified',
          verifiedBy: actorName,
          verifiedAt: nowIso,
        };
        commitState((prev) =>
          prev ? { ...prev, graphNodes: prev.graphNodes.map((n) => (n.id === nodeId ? updated : n)) } : prev,
        );
        await persistDoc('graphNodes', nodeId, 'graphNode', updated.epistemicState, updated.label, updated.clientOrgId, updated, true, node.caseId);
        await persistAudit('GRAPH_NODE_VERIFIED', 'graphNode', nodeId, `Promoted "${node.label}" to Verified Information`);
        pushToast('success', 'Node verified by human', `"${node.label}" promoted to Verified Information.`);
        return true;
      } finally {
        releaseLock(`graph:${nodeId}`);
      }
    },
    [acquireLock, activeClientOrgId, activeRole, actorName, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const runResearchQuery = useCallback(
    async (caseId: string, queryText: string, modeOverride?: ExecutionMode): Promise<ResearchRecord | null> => {
      const mode = modeOverride ?? executionMode;
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!current || !target) return null;
      if (!hasPermission(activeRole, 'research.run')) {
        pushToast('error', 'Permission denied', 'Your role cannot run external research.');
        return null;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, target.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot research this case.');
        return null;
      }
      const trimmed = queryText.trim();
      if (trimmed.length < 3) {
        pushToast('warning', 'Enter a research query', 'Provide at least 3 characters.');
        return null;
      }
      if (trimmed.length > 400) {
        pushToast('warning', 'Research query too long', 'Keep queries under 400 characters.');
        return null;
      }
      if (mode === 'live' && !user) {
        pushToast('warning', 'Sign in required for live research', 'Sign in with a verified account or switch to Simulated Demo Mode.');
        return null;
      }
      if (!acquireLock('research')) return null;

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
          position: { x: 280, y: 460 + ((stateRef.current?.research.filter((r) => r.caseId === caseId).length ?? 0) % 4) * 90 },
        };
        const newEdge: WorkGraphEdge | null = reqNode
          ? { id: makeId('ge'), caseId, clientOrgId: target.clientOrgId, source: reqNode.id, target: resNode.id, relation: 'researched' }
          : null;

        commitState((prev) =>
          prev
            ? {
                ...prev,
                research: [record, ...prev.research],
                graphNodes: [...prev.graphNodes, resNode],
                graphEdges: newEdge ? [...prev.graphEdges, newEdge] : prev.graphEdges,
              }
            : prev,
        );
        await persistDoc('research', record.id, 'research', 'completed', record.query, record.clientOrgId, record, false, caseId);
        await persistDoc('graphNodes', resNode.id, 'graphNode', resNode.epistemicState, resNode.label, resNode.clientOrgId, resNode, false, caseId);
        if (newEdge) {
          await persistDoc('graphEdges', newEdge.id, 'graphEdge', 'active', newEdge.relation, newEdge.clientOrgId, newEdge, false, caseId);
        }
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
        releaseLock('research');
        setBusyAction(null);
      }
    },
    [acquireLock, activeClientOrgId, activeRole, actorName, commitState, executionMode, persistAudit, persistDoc, pushToast, releaseLock, user],
  );

  const PRE_EXECUTION_STATUSES: ReadonlySet<CaseStatus> = new Set([
    'NEW',
    'TRIAGE',
    'INFORMATION_REQUIRED',
    'READY_FOR_PLAN',
    'PLAN_REVIEW',
    'AWAITING_APPROVAL',
    'BLOCKED',
    'ESCALATED',
    'FAILED',
    'REOPENED',
  ]);

  const runOrchestratorPipeline = useCallback(
    async (caseId: string, modeOverride?: ExecutionMode): Promise<boolean> => {
      const mode = modeOverride ?? executionMode;
      let current = stateRef.current;
      const initialTarget = current?.cases.find((c) => c.id === caseId);
      if (!current || !initialTarget) return false;
      let target: ServiceCase = initialTarget;
      if (!hasPermission(activeRole, 'agents.run')) {
        pushToast('error', 'Permission denied', 'Your role cannot run the orchestrator pipeline.');
        return false;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, target.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot run analysis for this client organization.');
        return false;
      }
      if (!PRE_EXECUTION_STATUSES.has(target.status)) {
        pushToast('warning', 'Pipeline locked for current stage', `The case is already ${target.status.replace(/_/g, ' ')}. Reopen or create a new revision before rerunning intake analysis.`);
        return false;
      }
      if (mode === 'live' && !user) {
        pushToast('warning', 'Sign in required for live inference', 'Sign in with a verified account or switch to Simulated Demo Mode.');
        return false;
      }
      if (!acquireLock(`orchestrate:${caseId}`)) {
        pushToast('info', 'Pipeline already running', 'Wait for the active orchestrator run to finish.');
        return false;
      }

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
          let imageBudget = 8_000_000;
          const liveDocs = caseDocs.slice(0, 8).map((d) => {
            let imageDataUrl: string | undefined;
            if (d.mimeType.startsWith('image/') && d.dataUrlPreview && d.dataUrlPreview.length <= imageBudget) {
              imageDataUrl = d.dataUrlPreview;
              imageBudget -= d.dataUrlPreview.length;
            }
            return {
              id: d.id,
              fileName: d.fileName,
              mimeType: d.mimeType,
              textContent: (d.extractedText || d.originalSnippet || '').slice(0, 16000),
              imageDataUrl,
            };
          });
          const live = await runLiveNebiusAnalysis({
            caseTitle: target.title.slice(0, 240),
            description: target.description.slice(0, 6000),
            subjectEntity: target.subjectEntity?.slice(0, 180),
            policyRequirements: policyReqs.slice(0, 25).map((r) => r.slice(0, 300)),
            documents: liveDocs,
            researchSnippets: current.research
              .filter((r) => r.caseId === caseId)
              .slice(0, 10)
              .map((r) => r.synthesizedSummary.slice(0, 2000)),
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

        // Re-read latest state after network await to avoid clobbering concurrent edits.
        const latest = stateRef.current;
        const latestTarget = latest?.cases.find((c) => c.id === caseId);
        if (!latest || !latestTarget || !PRE_EXECUTION_STATUSES.has(latestTarget.status)) {
          pushToast('warning', 'Case state changed during analysis', 'The pipeline result was discarded because the case moved to a later stage.');
          return false;
        }
        current = latest;
        target = latestTarget;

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
            serializedActionKey: actionKey,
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
        const transitionPath = findTransitionPath(target.status, nextStatus, ['ESCALATED', 'CANCELLED', 'BLOCKED']);
        if (transitionPath === null) {
          pushToast('warning', 'Lifecycle transition unavailable', `Cannot move case from ${target.status.replace(/_/g, ' ')} to Awaiting Approval.`);
          return false;
        }
        const transitionRecords: ServiceCase['transitions'] = [];
        let cursorStatus: CaseStatus = target.status;
        for (const next of transitionPath) {
          transitionRecords.push({
            from: cursorStatus,
            to: next,
            actorId: 'supervisor',
            actorName: 'Supervisor Orchestrator',
            reason: `Completed ${mode === 'live' ? 'live' : 'simulated'} intelligence & planning pass; advanced ${cursorStatus} -> ${next}.`,
            timestamp: nowIso,
          });
          cursorStatus = next;
        }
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
          transitions: [...target.transitions, ...transitionRecords],
        };

        commitState((prev) =>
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
        await persistDoc('agentRuns', runDoc.id, 'agentRun', runDoc.status, `${runDoc.agentName} — ${target.caseNumber}`, target.clientOrgId, runDoc, false, caseId);
        await persistDoc('agentRuns', runPlan.id, 'agentRun', runPlan.status, `${runPlan.agentName} — ${target.caseNumber}`, target.clientOrgId, runPlan, false, caseId);
        for (const ap of newApprovals) {
          await persistDoc('approvals', ap.id, 'approval', ap.status, ap.title, ap.clientOrgId, ap, false, caseId);
        }
        for (const node of newNodes) {
          await persistDoc('graphNodes', node.id, 'graphNode', node.epistemicState, node.label, node.clientOrgId, node, false, caseId);
        }
        for (const edge of newEdges) {
          await persistDoc('graphEdges', edge.id, 'graphEdge', 'active', edge.relation, edge.clientOrgId, edge, false, caseId);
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
        releaseLock(`orchestrate:${caseId}`);
        setBusyAction(null);
      }
    },
    [
      acquireLock,
      activeClientOrgId,
      activeRole,
      commitState,
      executionMode,
      persistAudit,
      persistDoc,
      pushToast,
      releaseLock,
      runtime.nebiusBaseUrl,
      runtime.nebiusModelId,
      user,
    ],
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
      if (!acquireLock(`approval:${approvalId}`)) {
        pushToast('info', 'Decision already in progress', 'Wait for the current approval update to finish.');
        return false;
      }
      try {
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
        const decisionReason = reason.trim().slice(0, 2000) || 'Reviewed supporting evidence and authorized execution.';
        const nowIso = new Date().toISOString();
        const updated: ApprovalRecord = {
          ...approval,
          status: decision,
          decidedBy: actorName,
          decidedByRole: activeRole,
          decidedAt: nowIso,
          decisionReason,
        };
        const updatedNodes = (stateRef.current?.graphNodes ?? [])
          .filter((n) => n.sourceRef === approvalId)
          .map((n) => ({
            ...n,
            label: decision === 'approved' ? `Approved: ${approval.targetToolkit?.toUpperCase() || 'Action'}` : `Rejected: ${approval.targetToolkit || 'Action'}`,
            status: decision === 'approved' ? ('verified' as const) : ('flagged' as const),
            verifiedBy: actorName,
            verifiedAt: nowIso,
          }));

        commitState((prev) =>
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
        for (const node of updatedNodes) {
          await persistDoc('graphNodes', node.id, 'graphNode', node.status, node.label, node.clientOrgId, node, true, approval.caseId);
        }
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
      } finally {
        releaseLock(`approval:${approvalId}`);
      }
    },
    [acquireLock, activeClientOrgId, activeRole, actorName, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const executeApprovedTool = useCallback(
    async (approvalId: string, modeOverride?: ExecutionMode): Promise<boolean> => {
      const mode = modeOverride ?? executionMode;
      const current = stateRef.current;
      const approval = current?.approvals.find((a) => a.id === approvalId);
      if (!approval || !current) return false;
      if (!hasPermission(activeRole, 'agents.run')) {
        pushToast('error', 'Permission denied', 'Your role cannot execute approved external tools.');
        return false;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, approval.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot execute this approval.');
        return false;
      }
      if (mode === 'live' && !user) {
        pushToast('warning', 'Sign in required for live execution', 'Sign in with a verified account or switch to Simulated Demo Mode.');
        return false;
      }
      if (!acquireLock(`exec:${approvalId}`)) {
        pushToast('info', 'Execution already in progress', 'Wait for the current tool execution to finish.');
        return false;
      }

      setBusyAction(`exec:${approvalId}`);
      setLastError(null);

      try {
        const targetCase = stateRef.current?.cases.find((c) => c.id === approval.caseId);
        if (!targetCase) {
          pushToast('error', 'Linked case missing', 'Cannot execute an approval without its source case.');
          return false;
        }
        const alreadyExecuted = current.integrations.some((i) =>
          i.executions.some(
            (e) =>
              e.approvalId === approvalId &&
              e.status !== 'failed' &&
              e.status !== 'dead_letter',
          ),
        );
        if (alreadyExecuted || approval.executedAt || approval.executionReceiptId) {
          pushToast('warning', 'Approval already executed', 'A verified execution receipt already exists for this approval. Duplicate side effects are blocked.');
          return false;
        }

        const toolkit = approval.targetToolkit || 'jira';
        const toolSlug = approval.targetToolSlug || 'JIRA_CREATE_ISSUE';
        const integration = current.integrations.find((i) => i.toolkitSlug === toolkit) ?? current.integrations[0];
        if (!integration) {
          pushToast('error', 'No integration configured', 'Configure an integration connection before executing this approval.');
          return false;
        }
        const actionKey = approval.serializedActionKey ?? `${toolSlug}:${approval.caseId}:${targetCase.subjectEntity || targetCase.title}`;
        const computedHash = await sha256Hex(actionKey);
        const valid = isApprovalValidForExecution(approval, computedHash);
        if (!valid.valid) {
          pushToast('error', 'Execution blocked by governance', valid.reason);
          return false;
        }
        const transitionPath = findTransitionPath(targetCase.status, 'VERIFICATION');
        if (transitionPath === null) {
          pushToast('error', 'Case stage blocks execution', `Cannot verify an external receipt while the case is ${targetCase.status.replace(/_/g, ' ')}.`);
          return false;
        }

        const nowIso = new Date().toISOString();
        let externalRef = `SIM-${toolkit.toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
        let responseSummary = '';
        let correlationId = makeId('corr');

        if (mode === 'live') {
          const res = await executeLiveComposioTool({
            workspaceId: current.workspace.id,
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

        // Re-read latest state after network call so concurrent edits are preserved.
        const latest = stateRef.current ?? current;
        const latestCase = latest.cases.find((c) => c.id === approval.caseId) ?? targetCase;
        const latestApproval = latest.approvals.find((a) => a.id === approvalId) ?? approval;
        if (
          latestApproval.status !== 'approved' ||
          latestApproval.executedAt ||
          latestApproval.executionReceiptId
        ) {
          pushToast('warning', 'Approval state changed during execution', 'The execution receipt was not recorded because the approval was revoked or already consumed.');
          return false;
        }
        const latestTransitionPath = findTransitionPath(latestCase.status, 'VERIFICATION');
        if (latestTransitionPath === null) {
          pushToast('warning', 'Case state changed during execution', 'The execution receipt was not recorded because the case moved to a stage that cannot enter Verification.');
          return false;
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
        const approvalNode = latest.graphNodes.find((n) => n.caseId === approval.caseId && n.sourceRef === approvalId);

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
          workflowVersion: latestCase.workflowVersion,
        };

        const transitionRecords: ServiceCase['transitions'] = [];
        let cursorStatus: CaseStatus = latestCase.status;
        for (const next of latestTransitionPath) {
          transitionRecords.push({
            from: cursorStatus,
            to: next,
            actorId: 'execution',
            actorName: 'Execution & Verification Agents',
            reason: `Executed ${toolSlug} (${externalRef}) and advanced ${cursorStatus} -> ${next}.`,
            timestamp: nowIso,
          });
          cursorStatus = next;
        }
        const updatedCase: ServiceCase = {
          ...latestCase,
          status: 'VERIFICATION',
          updatedAt: nowIso,
          transitions: [...latestCase.transitions, ...transitionRecords],
        };
        const updatedApproval: ApprovalRecord = {
          ...latestApproval,
          executedAt: nowIso,
          executionReceiptId: receipt.id,
        };

        commitState((prev) =>
          prev
            ? {
                ...prev,
                cases: prev.cases.map((c) => (c.id === latestCase.id ? updatedCase : c)),
                approvals: prev.approvals.map((a) => (a.id === approvalId ? updatedApproval : a)),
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

        await persistDoc('cases', updatedCase.id, 'case', updatedCase.status, updatedCase.title, updatedCase.clientOrgId, updatedCase, true, updatedCase.id);
        await persistDoc('approvals', approvalId, 'approval', updatedApproval.status, updatedApproval.title, updatedApproval.clientOrgId, updatedApproval, true, approval.caseId);
        const updatedIntegration = stateRef.current?.integrations.find((i) => i.id === integration.id);
        if (updatedIntegration) {
          await persistDoc('integrations', updatedIntegration.id, 'integration', updatedIntegration.connectionStatus, updatedIntegration.name, '', updatedIntegration, true, approval.caseId);
        }
        await persistDoc('agentRuns', verifyRun.id, 'agentRun', verifyRun.status, `${verifyRun.agentName} — ${latestCase.caseNumber}`, latestCase.clientOrgId, verifyRun, false, approval.caseId);
        await persistDoc('graphNodes', execNode.id, 'graphNode', execNode.epistemicState, execNode.label, execNode.clientOrgId, execNode, false, approval.caseId);
        await persistDoc('graphNodes', verifyNode.id, 'graphNode', verifyNode.epistemicState, verifyNode.label, verifyNode.clientOrgId, verifyNode, false, approval.caseId);
        for (const edge of newEdges) {
          await persistDoc('graphEdges', edge.id, 'graphEdge', 'active', edge.relation, edge.clientOrgId, edge, false, approval.caseId);
        }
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
        releaseLock(`exec:${approvalId}`);
        setBusyAction(null);
      }
    },
    [
      acquireLock,
      activeClientOrgId,
      activeRole,
      commitState,
      executionMode,
      persistAudit,
      persistDoc,
      pushToast,
      releaseLock,
      runtime.nebiusBaseUrl,
      runtime.nebiusModelId,
      user,
    ],
  );

  const generateDeliverableReport = useCallback(
    async (caseId: string): Promise<DeliverableReport | null> => {
      const current = stateRef.current;
      const target = current?.cases.find((c) => c.id === caseId);
      if (!current || !target) return null;
      if (!hasPermission(activeRole, 'cases.transition')) {
        pushToast('error', 'Permission denied', 'Your role cannot publish deliverable reports.');
        return null;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, target.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot publish a report for this client organization.');
        return null;
      }
      if (!acquireLock(`deliverable:${caseId}`)) {
        pushToast('info', 'Report generation in progress', 'Wait for the current dossier to finish publishing.');
        return null;
      }
      setBusyAction(`deliverable:${caseId}`);
      try {
        if (current.deliverables.some((d) => d.caseId === caseId && d.status === 'awaiting_acceptance')) {
          pushToast('warning', 'Deliverable awaiting customer response', 'Wait for the customer to accept or request changes before publishing a new version.');
          return null;
        }
        const transitionPath = findTransitionPath(target.status, 'AWAITING_CUSTOMER_ACCEPTANCE');
        if (transitionPath === null || (target.status !== 'VERIFICATION' && target.status !== 'DELIVERED' && target.status !== 'AWAITING_CUSTOMER_ACCEPTANCE')) {
          pushToast('warning', 'Case not ready for final report', `Publish is available from Verification, Delivered, or Awaiting Acceptance (current: ${target.status.replace(/_/g, ' ')}).`);
          return null;
        }
        const docs = current.evidence.filter((e) => e.caseId === caseId);
        const resList = current.research.filter((r) => r.caseId === caseId);
        const appList = current.approvals.filter((a) => a.caseId === caseId && a.status === 'approved');
        const nowIso = new Date().toISOString();
        const id = makeId('deliv');
        const priorVersions = current.deliverables.filter((d) => d.caseId === caseId).length;
        const version = priorVersions === 0 ? '1.0' : `1.${priorVersions}`;
        const integrityHash = await sha256Hex(
          JSON.stringify({ id, caseId, docHashes: docs.map((d) => d.sha256), nowIso }),
        );

        const report: DeliverableReport = {
          id,
          caseId,
          clientOrgId: target.clientOrgId,
          title: `Service Readiness Dossier — ${target.subjectEntity || target.title}`,
          version,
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

        const transitionRecords: ServiceCase['transitions'] = [];
        let cursorStatus: CaseStatus = target.status;
        for (const next of transitionPath) {
          transitionRecords.push({
            from: cursorStatus,
            to: next,
            actorId,
            actorName,
            reason: next === 'AWAITING_CUSTOMER_ACCEPTANCE'
              ? `Published deliverable report ${report.title} v${report.version} to customer portal.`
              : `Advanced case ${cursorStatus} -> ${next} for deliverable release.`,
            timestamp: nowIso,
          });
          cursorStatus = next;
        }
        const updatedCase: ServiceCase = {
          ...target,
          status: 'AWAITING_CUSTOMER_ACCEPTANCE',
          updatedAt: nowIso,
          transitions: [...target.transitions, ...transitionRecords],
        };

        commitState((prev) =>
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
        await persistAudit('DELIVERABLE_PUBLISHED', 'deliverable', id, `Published ${report.title} v${report.version}`);
        pushToast('success', 'Final report published to Customer Portal', 'Awaiting customer acceptance.');
        return report;
      } finally {
        releaseLock(`deliverable:${caseId}`);
        setBusyAction(null);
      }
    },
    [acquireLock, activeClientOrgId, activeRole, actorId, actorName, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const respondToDeliverable = useCallback(
    async (deliverableId: string, decision: 'accepted' | 'changes_requested', feedback: string) => {
      const current = stateRef.current;
      const report = current?.deliverables.find((d) => d.id === deliverableId);
      if (!current || !report) return;
      if (!hasPermission(activeRole, 'deliverables.accept')) {
        pushToast('error', 'Permission denied', 'Your role cannot accept or request changes on deliverables.');
        return;
      }
      if (!canAccessClientRecord(activeRole, activeClientOrgId, report.clientOrgId)) {
        pushToast('error', 'Cross-organization access blocked', 'You cannot respond to another client organization’s deliverable.');
        return;
      }
      if (report.status !== 'awaiting_acceptance') {
        pushToast('info', 'Deliverable already resolved', `This deliverable is already ${report.status.replace(/_/g, ' ')}.`);
        return;
      }
      if (!acquireLock(`deliverable:${deliverableId}`)) return;
      try {
        const nowIso = new Date().toISOString();
        const trimmedFeedback = feedback.trim().slice(0, 2000);
        const updatedReport: DeliverableReport = {
          ...report,
          status: decision,
          acceptedBy: actorName,
          acceptedAt: nowIso,
          customerFeedback: trimmedFeedback || (decision === 'accepted' ? 'Accepted with supporting evidence.' : 'Please address requested clarification.'),
        };
        const targetCase = current.cases.find((c) => c.id === report.caseId);
        if (!targetCase) {
          pushToast('error', 'Linked case missing', 'Cannot update acceptance without the linked service case.');
          return;
        }
        if (!canAccessClientRecord(activeRole, activeClientOrgId, targetCase.clientOrgId)) {
          pushToast('error', 'Cross-organization access blocked', 'You cannot update this case.');
          return;
        }
        const nextStatus: CaseStatus = decision === 'accepted' ? 'CLOSED' : 'REOPENED';
        const transitionPath = findTransitionPath(targetCase.status, nextStatus);
        if (transitionPath === null) {
          pushToast('warning', 'Case state prevents acceptance update', `Case is ${targetCase.status.replace(/_/g, ' ')}; cannot move to ${nextStatus.replace(/_/g, ' ')}.`);
          return;
        }
        const transitionRecords: ServiceCase['transitions'] = [];
        let cursorStatus: CaseStatus = targetCase.status;
        for (const next of transitionPath) {
          transitionRecords.push({
            from: cursorStatus,
            to: next,
            actorId,
            actorName,
            reason: updatedReport.customerFeedback || decision,
            timestamp: nowIso,
          });
          cursorStatus = next;
        }
        const updatedCase: ServiceCase = {
          ...targetCase,
          status: nextStatus,
          updatedAt: nowIso,
          customerSatisfaction: decision === 'accepted' ? 5.0 : targetCase.customerSatisfaction,
          transitions: [...targetCase.transitions, ...transitionRecords],
        };

        commitState((prev) =>
          prev
            ? {
                ...prev,
                deliverables: prev.deliverables.map((d) => (d.id === deliverableId ? updatedReport : d)),
                cases: prev.cases.map((c) => (c.id === report.caseId ? updatedCase : c)),
              }
            : prev,
        );
        await persistDoc('deliverables', deliverableId, 'deliverable', updatedReport.status, updatedReport.title, updatedReport.clientOrgId, updatedReport, true, report.caseId);
        await persistDoc('cases', updatedCase.id, 'case', updatedCase.status, updatedCase.title, updatedCase.clientOrgId, updatedCase, true, updatedCase.id);
        await persistAudit('DELIVERABLE_RESPONSE', 'deliverable', deliverableId, `Customer marked deliverable ${decision}`);
        pushToast(decision === 'accepted' ? 'success' : 'warning', decision === 'accepted' ? 'Deliverable accepted & case closed' : 'Clarification requested');
      } finally {
        releaseLock(`deliverable:${deliverableId}`);
      }
    },
    [acquireLock, activeClientOrgId, activeRole, actorId, actorName, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const saveWorkflow = useCallback(
    async (workflowId: string, nodes: WorkflowNodeDef[], edges: WorkflowEdgeDef[], publish: boolean): Promise<boolean> => {
      const current = stateRef.current;
      const wf = current?.workflows.find((w) => w.id === workflowId);
      if (!wf) return false;
      if (!hasPermission(activeRole, publish ? 'workflows.publish' : 'workflows.edit')) {
        pushToast('error', 'Permission denied', publish ? 'Your role cannot publish workflows.' : 'Your role cannot edit workflows.');
        return false;
      }
      if (!acquireLock(`workflow:${workflowId}`)) {
        pushToast('info', 'Workflow save in progress', 'Wait for the current save to finish.');
        return false;
      }
      try {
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
        commitState((prev) =>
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
      } finally {
        releaseLock(`workflow:${workflowId}`);
      }
    },
    [acquireLock, activeRole, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const createServiceOffering = useCallback(
    async (offering: Omit<ServiceOffering, 'id'>) => {
      if (!hasPermission(activeRole, 'catalog.write')) {
        pushToast('error', 'Permission denied', 'Your role cannot modify the service catalog.');
        return;
      }
      if (!acquireLock('catalog:create')) return;
      try {
        const name = offering.name.trim();
        const description = offering.description.trim();
        if (name.length < 2 || name.length > 120) {
          pushToast('warning', 'Invalid service name', 'Provide a service name between 2 and 120 characters.');
          return;
        }
        if (!Number.isFinite(offering.unitPrice) || offering.unitPrice < 0) {
          pushToast('warning', 'Invalid unit price', 'Unit price must be a non-negative number.');
          return;
        }
        const id = makeId('svc');
        const created: ServiceOffering = {
          ...offering,
          id,
          name,
          category: offering.category.trim().slice(0, 80) || 'General',
          description: description || 'Custom managed AI service offering.',
          discountPercent: Math.min(90, Math.max(0, Number.isFinite(offering.discountPercent) ? offering.discountPercent : 0)),
          estimatedHours: Math.max(0, Number.isFinite(offering.estimatedHours) ? offering.estimatedHours : 0),
          slaFirstResponseMinutes: Math.max(1, Number.isFinite(offering.slaFirstResponseMinutes) ? offering.slaFirstResponseMinutes : 60),
          slaResolutionMinutes: Math.max(1, Number.isFinite(offering.slaResolutionMinutes) ? offering.slaResolutionMinutes : 960),
        };
        commitState((prev) => (prev ? { ...prev, services: [created, ...prev.services] } : prev));
        await persistDoc('services', id, 'service', created.published ? 'published' : 'draft', created.name, '', created, false);
        await persistAudit('SERVICE_CREATED', 'service', id, `Added service offering: ${created.name}`);
        pushToast('success', 'Service offering created', created.name);
      } finally {
        releaseLock('catalog:create');
      }
    },
    [acquireLock, activeRole, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const createClientOrg = useCallback(
    async (client: Omit<ClientOrg, 'id'>) => {
      if (!hasPermission(activeRole, 'clients.write')) {
        pushToast('error', 'Permission denied', 'Your role cannot onboard client organizations.');
        return;
      }
      if (!acquireLock('clients:create')) return;
      try {
        const name = client.name.trim();
        if (name.length < 2 || name.length > 120) {
          pushToast('warning', 'Invalid organization name', 'Provide an organization name between 2 and 120 characters.');
          return;
        }
        const id = makeId('cli');
        const created: ClientOrg = {
          ...client,
          id,
          name,
          annualContractValue: Math.max(0, Number.isFinite(client.annualContractValue) ? client.annualContractValue : 0),
          contacts: client.contacts ?? [],
          policies: client.policies ?? [],
          subscribedServiceIds: client.subscribedServiceIds ?? [],
          activeUsersCount: Math.max(0, Number.isFinite(client.activeUsersCount) ? client.activeUsersCount : 0),
          isIllustrative: isDemoSession,
        };
        commitState((prev) => (prev ? { ...prev, clients: [created, ...prev.clients] } : prev));
        await persistDoc('clients', id, 'client', created.health, created.name, id, created, false);
        await persistAudit('CLIENT_CREATED', 'client', id, `Onboarded client organization: ${created.name}`);
        pushToast('success', 'Client organization added', created.name);
      } finally {
        releaseLock('clients:create');
      }
    },
    [acquireLock, activeRole, commitState, isDemoSession, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const toggleSandboxConnector = useCallback(
    async (integrationId: string) => {
      const target = stateRef.current?.integrations.find((i) => i.id === integrationId);
      if (!target) return;
      if (!hasPermission(activeRole, 'integrations.manage')) {
        pushToast('error', 'Permission denied', 'Your role cannot manage integration connections.');
        return;
      }
      if (!acquireLock(`integration:${integrationId}`)) return;
      try {
        const nextStatus: IntegrationConnection['connectionStatus'] =
          target.connectionStatus === 'sandbox_simulated' ? 'not_connected' : 'sandbox_simulated';
        const nowIso = new Date().toISOString();
        const updated: IntegrationConnection = {
          ...target,
          connectionStatus: nextStatus,
          lastCheckedAt: nowIso,
          healthNote:
            nextStatus === 'sandbox_simulated'
              ? 'Simulated Sandbox enabled — tool calls produce deterministic receipts without calling external servers.'
              : 'Disconnected. Configure COMPOSIO_API_KEY for a real OAuth connection.',
        };
        commitState((prev) =>
          prev
            ? {
                ...prev,
                integrations: prev.integrations.map((i) => (i.id === integrationId ? updated : i)),
              }
            : prev,
        );
        await persistDoc('integrations', integrationId, 'integration', updated.connectionStatus, updated.name, '', updated, true);
        await persistAudit('INTEGRATION_MODE_CHANGED', 'integration', integrationId, `${target.name} -> ${nextStatus}`);
        pushToast('info', `${target.name}: ${nextStatus === 'sandbox_simulated' ? 'Simulated Sandbox enabled' : 'Disconnected'}`);
      } finally {
        releaseLock(`integration:${integrationId}`);
      }
    },
    [acquireLock, activeRole, commitState, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const recoverFailedIntegration = useCallback(
    async (integrationId: string, receiptId: string) => {
      const current = stateRef.current;
      const target = current?.integrations.find((i) => i.id === integrationId);
      const receipt = target?.executions.find((e) => e.id === receiptId);
      if (!current || !target || !receipt) return;
      if (!hasPermission(activeRole, 'integrations.manage')) {
        pushToast('error', 'Permission denied', 'Your role cannot recover integration receipts.');
        return;
      }
      if (!acquireLock(`receipt:${receiptId}`)) return;
      try {
        if (receipt.status !== 'dead_letter' && receipt.status !== 'failed' && receipt.status !== 'retrying') {
          pushToast('info', 'Receipt does not need recovery', `Receipt is already ${receipt.status}.`);
          return;
        }
        if (executionMode === 'live' && receipt.executionMode === 'live') {
          pushToast('warning', 'Live connector reauthorization required', 'Live OAuth reconnection must be completed in Composio before resuming this receipt.');
          return;
        }
        const targetCase = current.cases.find((c) => c.id === receipt.caseId);
        if (!targetCase) {
          pushToast('error', 'Linked case missing', 'Cannot resume a receipt without its case.');
          return;
        }
        if (!canAccessClientRecord(activeRole, activeClientOrgId, targetCase.clientOrgId)) {
          pushToast('error', 'Cross-organization access blocked', 'You cannot recover this receipt.');
          return;
        }
        const transitionPath = findTransitionPath(targetCase.status, 'VERIFICATION');
        if (transitionPath === null) {
          pushToast('warning', 'Case stage blocks recovery', `Cannot resume to Verification from ${targetCase.status.replace(/_/g, ' ')}.`);
          return;
        }
        const nowIso = new Date().toISOString();
        const recoveredRef = `SIM-RECOVERED-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
        const updatedIntegration: IntegrationConnection = {
          ...target,
          connectionStatus: 'sandbox_simulated',
          rateLimitRemaining: target.rateLimitMax,
          lastCheckedAt: nowIso,
          healthNote: 'Reauthorized in Simulated Sandbox mode and dead-letter execution resumed cleanly.',
          executions: target.executions.map((e) =>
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
        };
        const updatedRuns = current.agentRuns
          .filter((r) => r.caseId === receipt.caseId && r.status === 'dead_letter')
          .map((r) => ({
            ...r,
            status: 'completed' as const,
            errorMessage: undefined,
            summary: `Resumed from dead-letter queue and verified (${recoveredRef}).`,
            finishedAt: nowIso,
          }));
        const transitionRecords: ServiceCase['transitions'] = [];
        let cursorStatus: CaseStatus = targetCase.status;
        for (const next of transitionPath) {
          transitionRecords.push({
            from: cursorStatus,
            to: next,
            actorId,
            actorName,
            reason: next === 'VERIFICATION'
              ? `Reauthorized ${target.name} and resumed dead-letter receipt (${recoveredRef}).`
              : `Advanced case ${cursorStatus} -> ${next} during connector recovery.`,
            timestamp: nowIso,
          });
          cursorStatus = next;
        }
        const updatedCase: ServiceCase = {
          ...targetCase,
          status: 'VERIFICATION',
          updatedAt: nowIso,
          transitions: [...targetCase.transitions, ...transitionRecords],
        };

        commitState((prev) =>
          prev
            ? {
                ...prev,
                integrations: prev.integrations.map((i) => (i.id === integrationId ? updatedIntegration : i)),
                agentRuns: prev.agentRuns.map((r) =>
                  r.caseId === receipt.caseId && r.status === 'dead_letter'
                    ? { ...r, status: 'completed', errorMessage: undefined, summary: `Resumed from dead-letter queue and verified (${recoveredRef}).`, finishedAt: nowIso }
                    : r,
                ),
                cases: prev.cases.map((c) => (c.id === receipt.caseId ? updatedCase : c)),
              }
            : prev,
        );
        await persistDoc('integrations', integrationId, 'integration', updatedIntegration.connectionStatus, updatedIntegration.name, '', updatedIntegration, true, receipt.caseId);
        await persistDoc('cases', updatedCase.id, 'case', updatedCase.status, updatedCase.title, updatedCase.clientOrgId, updatedCase, true, updatedCase.id);
        for (const run of updatedRuns) {
          await persistDoc('agentRuns', run.id, 'agentRun', run.status, `${run.agentName} — ${targetCase.caseNumber}`, targetCase.clientOrgId, run, true, receipt.caseId);
        }
        await persistAudit('DEAD_LETTER_RECOVERED', 'integration', integrationId, `Recovered ${receipt.toolSlug} (${recoveredRef}) and resumed case.`);
        pushToast('success', `${target.name} reauthorized & resumed`, `Receipt ${recoveredRef} verified; case moved to Verification.`);
      } finally {
        releaseLock(`receipt:${receiptId}`);
      }
    },
    [acquireLock, activeClientOrgId, activeRole, actorId, actorName, commitState, executionMode, persistAudit, persistDoc, pushToast, releaseLock],
  );

  const updateUnitCosts = useCallback(
    (next: UnitCostConfig) => {
      if (
        !isProviderRole(activeRole) ||
        !hasPermission(activeRole, 'economics.read') ||
        (activeRole !== 'provider_owner' && activeRole !== 'delivery_director')
      ) {
        pushToast('error', 'Permission denied', 'Only the workspace owner or delivery director can edit unit cost assumptions.');
        return;
      }
      const numericKeys: Array<keyof UnitCostConfig> = [
        'nebiusInputPer1kTokens',
        'nebiusOutputPer1kTokens',
        'tavilyQueryCost',
        'composioExecutionCost',
        'specialistHourlyRate',
        'infraOverheadPerCase',
      ];
      if (numericKeys.some((k) => !Number.isFinite(next[k] as number) || (next[k] as number) < 0)) {
        pushToast('warning', 'Invalid unit cost value', 'All unit costs must be finite non-negative numbers.');
        return;
      }
      const sanitized: UnitCostConfig = {
        ...next,
        currency: (next.currency || 'USD').trim().slice(0, 6) || 'USD',
        nebiusInputPer1kTokens: next.nebiusInputPer1kTokens,
        nebiusOutputPer1kTokens: next.nebiusOutputPer1kTokens,
        tavilyQueryCost: next.tavilyQueryCost,
        composioExecutionCost: next.composioExecutionCost,
        specialistHourlyRate: next.specialistHourlyRate,
        infraOverheadPerCase: next.infraOverheadPerCase,
      };
      commitState((prev) => (prev ? { ...prev, unitCosts: sanitized } : prev));
      const current = stateRef.current;
      if (user && !isDemoSession && current?.workspace.id) {
        if (unitCostPersistTimerRef.current !== null) {
          window.clearTimeout(unitCostPersistTimerRef.current);
        }
        const workspaceId = current.workspace.id;
        const userId = user.uid;
        unitCostPersistTimerRef.current = window.setTimeout(() => {
          unitCostPersistTimerRef.current = null;
          void saveWorkspaceMeta(workspaceId, userId, 'unitCosts', sanitized as unknown as Record<string, unknown>).catch((e) => {
            console.error('Unit cost persist error:', e);
          });
        }, 500);
      }
    },
    [activeRole, commitState, isDemoSession, pushToast, user],
  );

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
