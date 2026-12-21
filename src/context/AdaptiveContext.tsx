import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  POSTURE_META,
  buildDemoBehaviorBurst,
  buildWorkflowProposal,
  evaluateBehaviorPosture,
  formatRouteLabel,
  summarizeSnapshotForApi,
  type AdaptivePosture,
  type AdaptivePostureMeta,
  type AdaptiveReason,
  type BehaviorEvent,
  type BehaviorEventKind,
  type DemoPatternPreset,
  type NebiusAdaptiveSynthesis,
  type WorkflowAdaptationProposal,
} from '../domain/adaptiveBehavior';
import { useWorkspace } from './WorkspaceContext';
import { ApiRequestError, runLiveAdaptiveSynthesis } from '../lib/apiClient';
import type { WorkflowEdgeDef, WorkflowNodeDef } from '../domain/types';

const PREFS_KEY = 'azimara.adaptive.prefs.v1';
const MAX_EVENTS = 60;

interface StoredPrefs {
  autoAdapt: boolean;
  ambientWebgl: boolean;
}

function readPrefs(): StoredPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { autoAdapt: true, ambientWebgl: true };
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    return {
      autoAdapt: typeof parsed.autoAdapt === 'boolean' ? parsed.autoAdapt : true,
      ambientWebgl: typeof parsed.ambientWebgl === 'boolean' ? parsed.ambientWebgl : true,
    };
  } catch {
    return { autoAdapt: true, ambientWebgl: true };
  }
}

function writePrefs(prefs: StoredPrefs): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or sandboxed iframe restrictions
  }
}

export interface AdaptiveContextValue {
  posture: AdaptivePosture;
  meta: AdaptivePostureMeta;
  autoAdapt: boolean;
  setAutoAdapt: (enabled: boolean) => void;
  ambientWebgl: boolean;
  setAmbientWebgl: (enabled: boolean) => void;
  lockedPosture: AdaptivePosture | null;
  lockPosture: (posture: AdaptivePosture | null) => void;
  events: BehaviorEvent[];
  signalCount: number;
  eventsPerMinute: number;
  scores: Record<AdaptivePosture, number>;
  reasons: AdaptiveReason[];
  proposal: WorkflowAdaptationProposal | null;
  appliedProposal: { workflowId: string; nodeId: string; label: string } | null;
  proposalBusy: boolean;
  applyWorkflowProposal: () => Promise<boolean>;
  undoWorkflowProposal: () => Promise<void>;
  dismissProposal: () => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  recordEvent: (kind: BehaviorEventKind, label: string, route?: string, weight?: number) => void;
  replayPattern: (preset: DemoPatternPreset) => void;
  resetAdaptation: () => void;
  nebiusSynthesis: NebiusAdaptiveSynthesis | null;
  synthesizing: boolean;
  synthesisError: string | null;
  runNebiusSynthesis: () => Promise<void>;
}

const AdaptiveContext = createContext<AdaptiveContextValue | null>(null);

export const AdaptiveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    surface,
    providerRoute,
    selectedCaseId,
    commandOpen,
    lastError,
    saveWorkflow,
    pushToast,
  } = useWorkspace();

  const initialPrefs = useMemo(() => readPrefs(), []);
  const [autoAdapt, setAutoAdaptState] = useState<boolean>(initialPrefs.autoAdapt);
  const [ambientWebgl, setAmbientWebglState] = useState<boolean>(initialPrefs.ambientWebgl);
  const [lockedPosture, setLockedPosture] = useState<AdaptivePosture | null>(null);
  const [detectedPosture, setDetectedPosture] = useState<AdaptivePosture>('executive_brief');
  const [events, setEvents] = useState<BehaviorEvent[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [appliedProposal, setAppliedProposal] = useState<{ workflowId: string; nodeId: string; label: string } | null>(
    null,
  );
  const [nebiusSynthesis, setNebiusSynthesis] = useState<NebiusAdaptiveSynthesis | null>(null);
  const [synthesizing, setSynthesizing] = useState(false);
  const [synthesisError, setSynthesisError] = useState<string | null>(null);
  const [proposalBusy, setProposalBusy] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const prevRouteRef = useRef<string | null>(null);
  const prevCaseRef = useRef<string | null>(null);
  const prevCommandRef = useRef<boolean>(false);
  const prevErrorRef = useRef<string | null>(null);
  const prevSurfaceRef = useRef<string>(surface);
  const clickTimestampsRef = useRef<number[]>([]);
  const lastPostureToastRef = useRef<number>(0);
  const proposalLockRef = useRef(false);
  const synthesizingRef = useRef(false);
  const synthesisSeqRef = useRef(0);

  const setAutoAdapt = useCallback(
    (enabled: boolean) => {
      setAutoAdaptState(enabled);
      writePrefs({ autoAdapt: enabled, ambientWebgl });
    },
    [ambientWebgl],
  );

  const setAmbientWebgl = useCallback(
    (enabled: boolean) => {
      setAmbientWebglState(enabled);
      writePrefs({ autoAdapt, ambientWebgl: enabled });
    },
    [autoAdapt],
  );

  const recordEvent = useCallback((kind: BehaviorEventKind, label: string, route?: string, weight?: number) => {
    const now = Date.now();
    const ev: BehaviorEvent = {
      id: `beh-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      label,
      route,
      timestamp: now,
      weight,
    };
    setEvents((prev) => [...prev.slice(-(MAX_EVENTS - 1)), ev]);
    setNowTick(now);
  }, []);

  // Observe real navigation inside Provider Console
  useEffect(() => {
    if (surface !== 'provider') return;
    if (prevRouteRef.current === providerRoute) return;
    const isInitial = prevRouteRef.current === null;
    prevRouteRef.current = providerRoute;
    if (!isInitial) {
      recordEvent('route_visit', `Opened ${formatRouteLabel(providerRoute)}`, providerRoute);
    }
  }, [surface, providerRoute, recordEvent]);

  // Observe surface transitions (e.g. entering Customer Portal)
  useEffect(() => {
    if (prevSurfaceRef.current === surface) return;
    prevSurfaceRef.current = surface;
    if (surface === 'portal') {
      recordEvent('portal_switch', 'Switched to Customer Portal');
    }
  }, [surface, recordEvent]);

  // Observe opened case severity (failed/at-risk vs normal)
  useEffect(() => {
    if (surface !== 'provider' || !selectedCaseId || selectedCaseId === prevCaseRef.current) return;
    prevCaseRef.current = selectedCaseId;
    const found = state?.cases.find((c) => c.id === selectedCaseId);
    if (!found) return;
    const isFailed = found.status === 'FAILED' || found.status === 'ESCALATED' || found.status === 'BLOCKED';
    recordEvent(
      isFailed ? 'case_failed_open' : 'case_open',
      isFailed ? `Opened at-risk case ${found.caseNumber}` : `Opened case ${found.caseNumber}`,
      'cases',
    );
  }, [surface, selectedCaseId, state?.cases, recordEvent]);

  // Observe command palette usage
  useEffect(() => {
    if (commandOpen && !prevCommandRef.current) {
      recordEvent('command_palette', 'Opened quick command palette', providerRoute);
    }
    prevCommandRef.current = commandOpen;
  }, [commandOpen, providerRoute, recordEvent]);

  // Observe runtime error states
  useEffect(() => {
    const key = lastError ? `${lastError.code ?? ''}:${lastError.title}` : null;
    if (key && key !== prevErrorRef.current) {
      recordEvent('error_encountered', `Error: ${lastError!.title}`, providerRoute);
    }
    prevErrorRef.current = key;
  }, [lastError, providerRoute, recordEvent]);

  // Gentle dwell timer (every 20s while visible in provider console)
  useEffect(() => {
    if (surface !== 'provider') return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        recordEvent('dwell_tick', `Focused on ${formatRouteLabel(providerRoute)}`, providerRoute, 0.9);
      }
    }, 20_000);
    return () => window.clearInterval(id);
  }, [surface, providerRoute, recordEvent]);

  // Passive click-tempo detector (no element values or PII ever read)
  useEffect(() => {
    const onPointerDown = () => {
      const now = Date.now();
      const recent = clickTimestampsRef.current.filter((t) => now - t <= 2500);
      recent.push(now);
      clickTimestampsRef.current = recent;
      if (recent.length === 5) {
        clickTimestampsRef.current = [];
        recordEvent('rapid_click', 'High-tempo click cadence detected', providerRoute, 0.85);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [providerRoute, recordEvent]);

  // Evaluate posture deterministically from rolling event window
  const evaluation = useMemo(
    () => evaluateBehaviorPosture(events, detectedPosture, nowTick),
    [events, detectedPosture, nowTick],
  );

  // Apply posture update when autoAdapt is enabled and not manually locked
  useEffect(() => {
    if (!autoAdapt || lockedPosture) return;
    if (evaluation.recommended !== detectedPosture) {
      setDetectedPosture(evaluation.recommended);
      const now = Date.now();
      if (surface === 'provider' && now - lastPostureToastRef.current > 4000) {
        lastPostureToastRef.current = now;
        const nextMeta = POSTURE_META[evaluation.recommended];
        pushToast('info', `Workspace adapted to ${nextMeta.label}`, nextMeta.adaptations[0]);
      }
    }
  }, [autoAdapt, lockedPosture, evaluation.recommended, detectedPosture, surface, pushToast]);

  const activePosture: AdaptivePosture = lockedPosture ?? detectedPosture;
  const meta = POSTURE_META[activePosture];

  // Reflect posture aura & density CSS variables on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.posture = activePosture;
    root.dataset.density = meta.density;
    root.style.setProperty('--loom-aura-1', meta.aura1);
    root.style.setProperty('--loom-aura-2', meta.aura2);
    root.style.setProperty('--loom-aura-3', meta.aura3);
    root.style.setProperty('--loom-posture-accent', meta.accentHex);
    root.style.setProperty('--loom-posture-secondary', meta.secondaryHex);
  }, [activePosture, meta]);

  // Build active workflow adaptation proposal
  const primaryWorkflow = state?.workflows[0];
  const proposal = useMemo(() => {
    if (!primaryWorkflow) return null;
    const labels = primaryWorkflow.nodes.map((n) => n.label);
    const candidate = buildWorkflowProposal(activePosture, labels, evaluation.signalCount, nebiusSynthesis);
    if (!candidate || dismissedIds.has(candidate.id)) return null;
    return candidate;
  }, [primaryWorkflow, activePosture, evaluation.signalCount, nebiusSynthesis, dismissedIds]);

  const applyWorkflowProposal = useCallback(async (): Promise<boolean> => {
    if (!primaryWorkflow || !proposal || proposalLockRef.current) return false;
    proposalLockRef.current = true;
    setProposalBusy(true);
    try {
      const anchor =
        primaryWorkflow.nodes.find((n) => n.kind === proposal.afterNodeKind) ??
        primaryWorkflow.nodes[primaryWorkflow.nodes.length - 1];
      const newNodeId = `adapt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const newNode: WorkflowNodeDef = {
        id: newNodeId,
        kind: proposal.nodeKind,
        label: proposal.nodeLabel,
        configSummary: proposal.configSummary,
        position: {
          x: (anchor?.position.x ?? 380) + 120,
          y: (anchor?.position.y ?? 200) + 125,
        },
      };
      const nextNodes: WorkflowNodeDef[] = [...primaryWorkflow.nodes, newNode];
      const nextEdges: WorkflowEdgeDef[] = anchor
        ? [
            ...primaryWorkflow.edges,
            {
              id: `e-${anchor.id}-${newNodeId}`,
              source: anchor.id,
              target: newNodeId,
              condition: 'adaptive',
            },
          ]
        : [...primaryWorkflow.edges];

      const ok = await saveWorkflow(primaryWorkflow.id, nextNodes, nextEdges, false);
      if (ok) {
        setAppliedProposal({ workflowId: primaryWorkflow.id, nodeId: newNodeId, label: proposal.nodeLabel });
        recordEvent('workflow_edit', `Applied adaptive node: ${proposal.nodeLabel}`, 'workflows');
        pushToast('success', 'Workflow adapted (draft saved)', `Inserted "${proposal.nodeLabel}" into ${primaryWorkflow.name}.`);
      }
      return ok;
    } finally {
      proposalLockRef.current = false;
      setProposalBusy(false);
    }
  }, [primaryWorkflow, proposal, saveWorkflow, recordEvent, pushToast]);

  const undoWorkflowProposal = useCallback(async () => {
    if (!primaryWorkflow || !appliedProposal || primaryWorkflow.id !== appliedProposal.workflowId || proposalLockRef.current) return;
    proposalLockRef.current = true;
    setProposalBusy(true);
    try {
      const nextNodes = primaryWorkflow.nodes.filter((n) => n.id !== appliedProposal.nodeId);
      const nextEdges = primaryWorkflow.edges.filter(
        (e) => e.source !== appliedProposal.nodeId && e.target !== appliedProposal.nodeId,
      );
      const ok = await saveWorkflow(primaryWorkflow.id, nextNodes, nextEdges, false);
      if (ok) {
        pushToast('info', 'Workflow adaptation reverted', `Removed "${appliedProposal.label}".`);
        setAppliedProposal(null);
      }
    } finally {
      proposalLockRef.current = false;
      setProposalBusy(false);
    }
  }, [primaryWorkflow, appliedProposal, saveWorkflow, pushToast]);

  const dismissProposal = useCallback(() => {
    if (!proposal) return;
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(proposal.id);
      return next;
    });
  }, [proposal]);

  const lockPosture = useCallback(
    (next: AdaptivePosture | null) => {
      setLockedPosture(next);
      if (next) {
        setDetectedPosture(next);
        pushToast('info', `Posture locked: ${POSTURE_META[next].label}`, 'Auto-adaptation paused until unlocked.');
      } else {
        pushToast('info', 'Posture unlocked', 'Auto-adaptation resumed from live behavior.');
      }
    },
    [pushToast],
  );

  const replayPattern = useCallback(
    (preset: DemoPatternPreset) => {
      const now = Date.now();
      const burst = buildDemoBehaviorBurst(preset, now);
      synthesisSeqRef.current += 1;
      synthesizingRef.current = false;
      setSynthesizing(false);
      setLockedPosture(null);
      setAutoAdaptState(true);
      writePrefs({ autoAdapt: true, ambientWebgl });
      setEvents(burst);
      setNowTick(now);
      setDismissedIds(new Set());
      setNebiusSynthesis(null);
      setSynthesisError(null);
    },
    [ambientWebgl],
  );

  const resetAdaptation = useCallback(() => {
    synthesisSeqRef.current += 1;
    synthesizingRef.current = false;
    setSynthesizing(false);
    setEvents([]);
    setLockedPosture(null);
    setDetectedPosture('executive_brief');
    setAutoAdaptState(true);
    writePrefs({ autoAdapt: true, ambientWebgl });
    setDismissedIds(new Set());
    setNebiusSynthesis(null);
    setSynthesisError(null);
    setNowTick(Date.now());
    pushToast('info', 'Adaptive session reset', 'Cleared in-memory signals and returned to Executive Brief.');
  }, [ambientWebgl, pushToast]);

  const runNebiusSynthesis = useCallback(async () => {
    if (synthesizingRef.current) return;
    synthesizingRef.current = true;
    const seq = synthesisSeqRef.current + 1;
    synthesisSeqRef.current = seq;
    setSynthesizing(true);
    setSynthesisError(null);
    try {
      const activeCase = state?.cases.find((c) => c.id === selectedCaseId);
      const summary = summarizeSnapshotForApi({
        events,
        currentPosture: activePosture,
        activeCaseStatus: activeCase?.status ?? 'NONE',
        pendingApprovalsCount: state?.approvals.filter((a) => a.status === 'pending').length ?? 0,
        failedCasesCount:
          state?.cases.filter((c) => c.status === 'FAILED' || c.status === 'ESCALATED' || c.status === 'BLOCKED').length ??
          0,
        workflowNodeKinds: primaryWorkflow?.nodes.map((n) => n.kind) ?? [],
      });
      const res = await runLiveAdaptiveSynthesis(summary);
      if (synthesisSeqRef.current !== seq) return;
      setNebiusSynthesis({
        ...res.synthesis,
        modelId: res.modelId,
        latencyMs: res.latencyMs,
        generatedAt: new Date().toISOString(),
      });
      if (!lockedPosture && autoAdapt) {
        setDetectedPosture(res.synthesis.posture);
      }
      pushToast('success', 'Nebius VL adaptation ready', `Synthesized in ${res.latencyMs}ms via ${res.modelId}.`);
    } catch (err) {
      if (synthesisSeqRef.current !== seq) return;
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Could not reach live Nebius adaptive endpoint. Using local behavioral engine.';
      setSynthesisError(msg);
    } finally {
      if (synthesisSeqRef.current === seq) {
        synthesizingRef.current = false;
        setSynthesizing(false);
      }
    }
  }, [state, selectedCaseId, events, activePosture, primaryWorkflow, lockedPosture, autoAdapt, pushToast]);

  const value: AdaptiveContextValue = {
    posture: activePosture,
    meta,
    autoAdapt,
    setAutoAdapt,
    ambientWebgl,
    setAmbientWebgl,
    lockedPosture,
    lockPosture,
    events,
    signalCount: evaluation.signalCount,
    eventsPerMinute: evaluation.eventsPerMinute,
    scores: evaluation.scores,
    reasons: evaluation.reasons,
    proposal,
    appliedProposal,
    proposalBusy,
    applyWorkflowProposal,
    undoWorkflowProposal,
    dismissProposal,
    drawerOpen,
    setDrawerOpen,
    recordEvent,
    replayPattern,
    resetAdaptation,
    nebiusSynthesis,
    synthesizing,
    synthesisError,
    runNebiusSynthesis,
  };

  return <AdaptiveContext.Provider value={value}>{children}</AdaptiveContext.Provider>;
};

export function useAdaptive(): AdaptiveContextValue {
  const ctx = useContext(AdaptiveContext);
  if (!ctx) throw new Error('useAdaptive must be used inside AdaptiveProvider');
  return ctx;
}
