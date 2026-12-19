import type { WorkflowNodeKind } from './types';

export type AdaptivePosture =
  | 'executive_brief'
  | 'triage_sprint'
  | 'governance_audit'
  | 'deep_investigation'
  | 'workflow_architect';

export type BehaviorEventKind =
  | 'route_visit'
  | 'case_open'
  | 'case_failed_open'
  | 'case_tab_switch'
  | 'approval_focus'
  | 'evidence_inspect'
  | 'guardrail_triggered'
  | 'pipeline_run'
  | 'workflow_edit'
  | 'command_palette'
  | 'rapid_click'
  | 'error_encountered'
  | 'integration_recover'
  | 'economics_inspect'
  | 'portal_switch'
  | 'dwell_tick';

export interface BehaviorEvent {
  id: string;
  kind: BehaviorEventKind;
  label: string;
  route?: string;
  timestamp: number;
  weight?: number;
}

export interface AdaptiveReason {
  signal: string;
  count: number;
  summary: string;
}

export interface AdaptivePostureMeta {
  id: AdaptivePosture;
  label: string;
  shortLabel: string;
  tagline: string;
  density: 'comfortable' | 'compact';
  focusChrome: boolean;
  promoteQueueFirst: boolean;
  defaultPerspective: 'executive' | 'delivery' | 'ai_ops' | 'customer' | 'economics';
  priorityRoutes: string[];
  accentHex: string;
  secondaryHex: string;
  aura1: string;
  aura2: string;
  aura3: string;
  webgl: {
    colorA: string;
    colorB: string;
    colorC: string;
    speed: number;
    amplitude: number;
    nodeOpacity: number;
  };
  adaptations: string[];
}

export const POSTURE_ORDER: AdaptivePosture[] = [
  'executive_brief',
  'triage_sprint',
  'governance_audit',
  'deep_investigation',
  'workflow_architect',
];

export const POSTURE_META: Record<AdaptivePosture, AdaptivePostureMeta> = {
  executive_brief: {
    id: 'executive_brief',
    label: 'Executive Brief',
    shortLabel: 'Executive',
    tagline: 'Balanced posture emphasizing KPI posture, live topology, and service margin clarity.',
    density: 'comfortable',
    focusChrome: false,
    promoteQueueFirst: false,
    defaultPerspective: 'executive',
    priorityRoutes: ['command', 'economics', 'clients'],
    accentHex: '#4BE8C4',
    secondaryHex: '#6EB0FF',
    aura1: 'rgba(75, 232, 196, 0.14)',
    aura2: 'rgba(110, 176, 255, 0.13)',
    aura3: 'rgba(244, 193, 109, 0.06)',
    webgl: {
      colorA: '#3CE3BE',
      colorB: '#4E9BFF',
      colorC: '#D9E8EE',
      speed: 0.42,
      amplitude: 0.58,
      nodeOpacity: 0.72,
    },
    adaptations: [
      'Comfortable spacing across KPI and topology views',
      'Service Operations Loom anchored above the case queue',
      'Economics and Clients pinned in Quick Focus',
    ],
  },
  triage_sprint: {
    id: 'triage_sprint',
    label: 'Incident Triage',
    shortLabel: 'Triage',
    tagline: 'High-tempo response mode promoting at-risk cases, compact rows, and connector recovery.',
    density: 'compact',
    focusChrome: false,
    promoteQueueFirst: true,
    defaultPerspective: 'delivery',
    priorityRoutes: ['cases', 'integrations', 'approvals'],
    accentHex: '#F4C16D',
    secondaryHex: '#F2746B',
    aura1: 'rgba(244, 193, 109, 0.16)',
    aura2: 'rgba(242, 116, 107, 0.12)',
    aura3: 'rgba(75, 232, 196, 0.07)',
    webgl: {
      colorA: '#F4B95A',
      colorB: '#E96A62',
      colorC: '#4BE8C4',
      speed: 0.92,
      amplitude: 0.88,
      nodeOpacity: 0.88,
    },
    adaptations: [
      'Compact layout density for faster queue scanning',
      'Active Service Cases promoted above the Loom map',
      'Cases, Integrations, and Approvals pinned in Quick Focus',
    ],
  },
  governance_audit: {
    id: 'governance_audit',
    label: 'Governance & Audit',
    shortLabel: 'Audit',
    tagline: 'Verification-first posture foregrounding approval gates, evidence digests, and chain integrity.',
    density: 'comfortable',
    focusChrome: false,
    promoteQueueFirst: false,
    defaultPerspective: 'ai_ops',
    priorityRoutes: ['approvals', 'evidence', 'audit'],
    accentHex: '#6EB0FF',
    secondaryHex: '#4BE8C4',
    aura1: 'rgba(110, 176, 255, 0.17)',
    aura2: 'rgba(75, 232, 196, 0.11)',
    aura3: 'rgba(182, 218, 255, 0.06)',
    webgl: {
      colorA: '#5EA6FF',
      colorB: '#38D6B5',
      colorC: '#9EC8FF',
      speed: 0.34,
      amplitude: 0.44,
      nodeOpacity: 0.68,
    },
    adaptations: [
      'AI Ops perspective surfaced with gate & artifact counts',
      'Approvals, Evidence Vault, and Security pinned first',
      'Inline epistemic verification & audit shortcuts highlighted',
    ],
  },
  deep_investigation: {
    id: 'deep_investigation',
    label: 'Deep Investigation',
    shortLabel: 'Focus',
    tagline: 'Low-distraction analysis mode quieting ambient motion while inspecting evidence and graphs.',
    density: 'comfortable',
    focusChrome: true,
    promoteQueueFirst: false,
    defaultPerspective: 'ai_ops',
    priorityRoutes: ['cases', 'research', 'evidence'],
    accentHex: '#5CE6CF',
    secondaryHex: '#7BC3FF',
    aura1: 'rgba(92, 230, 207, 0.10)',
    aura2: 'rgba(84, 150, 230, 0.10)',
    aura3: 'rgba(20, 42, 58, 0.12)',
    webgl: {
      colorA: '#2BB59D',
      colorB: '#3A7BD5',
      colorC: '#80CBC4',
      speed: 0.22,
      amplitude: 0.32,
      nodeOpacity: 0.45,
    },
    adaptations: [
      'Ambient WebGL cadence softened to reduce distraction',
      'Secondary sidebar chrome dimmed during graph inspection',
      'Cases, Research Intel, and Evidence pinned in Quick Focus',
    ],
  },
  workflow_architect: {
    id: 'workflow_architect',
    label: 'Workflow Architect',
    shortLabel: 'Architect',
    tagline: 'Design and orchestration posture surfacing DAG validation, agents, and catalog packaging.',
    density: 'comfortable',
    focusChrome: false,
    promoteQueueFirst: false,
    defaultPerspective: 'ai_ops',
    priorityRoutes: ['workflows', 'agents', 'catalog'],
    accentHex: '#4BE8C4',
    secondaryHex: '#F4C16D',
    aura1: 'rgba(75, 232, 196, 0.15)',
    aura2: 'rgba(244, 193, 109, 0.12)',
    aura3: 'rgba(110, 176, 255, 0.08)',
    webgl: {
      colorA: '#4BE8C4',
      colorB: '#E7B963',
      colorC: '#6EB0FF',
      speed: 0.56,
      amplitude: 0.68,
      nodeOpacity: 0.78,
    },
    adaptations: [
      'Workflow Studio, Agent Workforce, and Catalog pinned',
      'Inline adaptive DAG checkpoint suggestion enabled',
      'Harmonic dual-tone loom weave reflects pipeline state',
    ],
  },
};

export interface BehaviorEvaluation {
  recommended: AdaptivePosture;
  scores: Record<AdaptivePosture, number>;
  signalCount: number;
  eventsPerMinute: number;
  routeSwitchesInWindow: number;
  switched: boolean;
  reasons: AdaptiveReason[];
}

export interface WorkflowAdaptationProposal {
  id: string;
  posture: AdaptivePosture;
  title: string;
  nodeKind: WorkflowNodeKind;
  nodeLabel: string;
  configSummary: string;
  afterNodeKind: WorkflowNodeKind;
  rationale: string;
  source: 'local_engine' | 'nebius_live';
  basedOnSignals: number;
}

export interface NebiusAdaptiveSynthesis {
  posture: AdaptivePosture;
  headline: string;
  rationale: string;
  uiRecommendation: string;
  proposedNode: {
    kind: WorkflowNodeKind;
    label: string;
    configSummary: string;
    afterNodeKind: WorkflowNodeKind;
  } | null;
  modelId: string;
  latencyMs: number;
  generatedAt: string;
}

export interface AnonymizedBehaviorSummary {
  currentPosture: AdaptivePosture;
  signalCount: number;
  eventsPerMinute: number;
  routeSwitches: number;
  routeCounts: Record<string, number>;
  eventCounts: Record<string, number>;
  activeCaseStatus: string;
  pendingApprovalsCount: number;
  failedCasesCount: number;
  workflowNodeKinds: WorkflowNodeKind[];
}

const WINDOW_MS = 5 * 60 * 1000;
const HYSTERESIS_MARGIN = 2.1;

const ROUTE_AFFINITY: Record<string, Partial<Record<AdaptivePosture, number>>> = {
  command: { executive_brief: 1.6 },
  analytics: { executive_brief: 2.0 },
  economics: { executive_brief: 2.6 },
  clients: { executive_brief: 1.8 },
  engagements: { executive_brief: 1.8 },
  cases: { triage_sprint: 1.2, deep_investigation: 1.3 },
  integrations: { triage_sprint: 2.6 },
  approvals: { governance_audit: 2.8, triage_sprint: 0.7 },
  evidence: { governance_audit: 2.1, deep_investigation: 1.9 },
  audit: { governance_audit: 3.1 },
  research: { deep_investigation: 2.6 },
  workflows: { workflow_architect: 3.2 },
  agents: { workflow_architect: 2.4 },
  catalog: { workflow_architect: 2.1, executive_brief: 0.6 },
  knowledge: { deep_investigation: 1.6 },
  admin: { governance_audit: 1.7 },
  settings: { governance_audit: 1.0 },
};

const EVENT_AFFINITY: Record<BehaviorEventKind, Partial<Record<AdaptivePosture, number>>> = {
  route_visit: {},
  case_open: { deep_investigation: 1.8, triage_sprint: 0.6 },
  case_failed_open: { triage_sprint: 4.2 },
  case_tab_switch: { deep_investigation: 1.7 },
  approval_focus: { governance_audit: 3.0 },
  evidence_inspect: { governance_audit: 2.0, deep_investigation: 2.0 },
  guardrail_triggered: { governance_audit: 3.6 },
  pipeline_run: { deep_investigation: 1.8, workflow_architect: 1.4 },
  workflow_edit: { workflow_architect: 3.8 },
  command_palette: { triage_sprint: 1.3, workflow_architect: 0.8 },
  rapid_click: { triage_sprint: 1.4 },
  error_encountered: { triage_sprint: 3.0 },
  integration_recover: { triage_sprint: 3.2 },
  economics_inspect: { executive_brief: 3.0 },
  portal_switch: { executive_brief: 1.0 },
  dwell_tick: { deep_investigation: 1.1 },
};

export function evaluateBehaviorPosture(
  events: BehaviorEvent[],
  currentPosture: AdaptivePosture,
  nowMs: number = Date.now(),
): BehaviorEvaluation {
  const recent = events.filter((e) => nowMs - e.timestamp <= WINDOW_MS && e.timestamp <= nowMs + 1000);

  const scores: Record<AdaptivePosture, number> = {
    executive_brief: 1.5, // gentle neutral baseline
    triage_sprint: 0,
    governance_audit: 0,
    deep_investigation: 0,
    workflow_architect: 0,
  };

  let routeSwitches = 0;
  let lastRoute: string | undefined;
  let recent60sCount = 0;

  const reasonBuckets = new Map<string, { count: number; summary: string; score: number }>();
  const bumpReason = (key: string, summary: (n: number) => string, scoreDelta: number) => {
    const prev = reasonBuckets.get(key) ?? { count: 0, summary: '', score: 0 };
    const nextCount = prev.count + 1;
    reasonBuckets.set(key, {
      count: nextCount,
      summary: summary(nextCount),
      score: prev.score + scoreDelta,
    });
  };

  for (const ev of recent) {
    const ageMs = Math.max(0, nowMs - ev.timestamp);
    // Smooth exponential recency decay (half-life ~120s)
    const decay = Math.pow(0.5, ageMs / 120_000);
    const mult = (ev.weight ?? 1) * decay;

    if (ageMs <= 60_000) recent60sCount += 1;

    if (ev.kind === 'route_visit' && ev.route) {
      if (lastRoute && lastRoute !== ev.route) routeSwitches += 1;
      lastRoute = ev.route;
      const routeMap = ROUTE_AFFINITY[ev.route];
      if (routeMap) {
        for (const [posture, pts] of Object.entries(routeMap) as Array<[AdaptivePosture, number]>) {
          scores[posture] += pts * mult;
        }
      }
      bumpReason(`route:${ev.route}`, (n) => `Visited ${formatRouteLabel(ev.route!)} (${n}×)`, 1.4 * mult);
    } else {
      const evMap = EVENT_AFFINITY[ev.kind];
      for (const [posture, pts] of Object.entries(evMap) as Array<[AdaptivePosture, number]>) {
        scores[posture] += pts * mult;
      }
      bumpReason(`ev:${ev.kind}`, (n) => describeEventKind(ev.kind, n), 2.1 * mult);
    }

    if (ev.kind === 'dwell_tick' && ev.route) {
      const routeMap = ROUTE_AFFINITY[ev.route];
      if (routeMap) {
        for (const [posture, pts] of Object.entries(routeMap) as Array<[AdaptivePosture, number]>) {
          scores[posture] += pts * 0.45 * mult;
        }
      }
    }
  }

  // Velocity / rapid context-switch bonus toward triage_sprint
  if (routeSwitches >= 4 && recent60sCount >= 4) {
    scores.triage_sprint += Math.min(3.5, (routeSwitches - 2) * 0.85);
    reasonBuckets.set('velocity:switches', {
      count: routeSwitches,
      summary: `${routeSwitches} rapid view switches in session`,
      score: 4.5,
    });
  }

  // Pick top posture with hysteresis to avoid visual thrash
  let leader: AdaptivePosture = currentPosture;
  let leaderScore = scores[currentPosture];
  for (const p of POSTURE_ORDER) {
    if (scores[p] > leaderScore) {
      leader = p;
      leaderScore = scores[p];
    }
  }

  const shouldSwitch = leader !== currentPosture && leaderScore >= scores[currentPosture] + HYSTERESIS_MARGIN;
  const recommended = shouldSwitch ? leader : currentPosture;

  const reasons = Array.from(reasonBuckets.entries())
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, 3)
    .map(([signal, data]) => ({
      signal,
      count: data.count,
      summary: data.summary,
    }));

  const roundedScores: Record<AdaptivePosture, number> = {
    executive_brief: Number(scores.executive_brief.toFixed(2)),
    triage_sprint: Number(scores.triage_sprint.toFixed(2)),
    governance_audit: Number(scores.governance_audit.toFixed(2)),
    deep_investigation: Number(scores.deep_investigation.toFixed(2)),
    workflow_architect: Number(scores.workflow_architect.toFixed(2)),
  };

  return {
    recommended,
    scores: roundedScores,
    signalCount: recent.length,
    eventsPerMinute: recent60sCount,
    routeSwitchesInWindow: routeSwitches,
    switched: shouldSwitch,
    reasons,
  };
}

export function buildWorkflowProposal(
  posture: AdaptivePosture,
  existingNodeLabels: string[],
  signalCount: number,
  nebius?: NebiusAdaptiveSynthesis | null,
): WorkflowAdaptationProposal | null {
  const normalized = new Set(existingNodeLabels.map((l) => l.trim().toLowerCase()));

  if (nebius?.proposedNode && !normalized.has(nebius.proposedNode.label.trim().toLowerCase())) {
    return {
      id: `prop-nebius-${nebius.posture}`,
      posture: nebius.posture,
      title: nebius.headline,
      nodeKind: nebius.proposedNode.kind,
      nodeLabel: nebius.proposedNode.label,
      configSummary: nebius.proposedNode.configSummary,
      afterNodeKind: nebius.proposedNode.afterNodeKind,
      rationale: nebius.rationale,
      source: 'nebius_live',
      basedOnSignals: signalCount,
    };
  }

  const catalog: Record<AdaptivePosture, Omit<WorkflowAdaptationProposal, 'id' | 'basedOnSignals' | 'source'>> = {
    triage_sprint: {
      posture: 'triage_sprint',
      title: 'Add automated SLA escalation checkpoint',
      nodeKind: 'notification',
      nodeLabel: 'SLA Breach Escalation Alert',
      configSummary: 'Auto-inserted by Adaptive Loom: notify on-call lead immediately on failed integration or high-priority stall.',
      afterNodeKind: 'external_integration',
      rationale: 'Triggered by triage-pace switching and incident inspection signals.',
    },
    governance_audit: {
      posture: 'governance_audit',
      title: 'Insert dual-attestation verification gate',
      nodeKind: 'verification',
      nodeLabel: 'Evidence Completeness Gate',
      configSummary: 'Confirm SHA-256 digest coverage and signed annex checksums prior to human approval.',
      afterNodeKind: 'policy_validation',
      rationale: 'Triggered by sustained approval, evidence vault, and audit review activity.',
    },
    deep_investigation: {
      posture: 'deep_investigation',
      title: 'Add secondary source triangulation branch',
      nodeKind: 'conditional_branch',
      nodeLabel: 'Low-Confidence Research Branch',
      configSummary: 'Route cases with unresolved policy findings for a second targeted Tavily screening pass.',
      afterNodeKind: 'research',
      rationale: 'Triggered by repeated cross-checking across Work Graph, Evidence, and Research.',
    },
    workflow_architect: {
      posture: 'workflow_architect',
      title: 'Add parallel pre-flight classifier',
      nodeKind: 'classification',
      nodeLabel: 'Risk Tier Auto-Classifier',
      configSummary: 'Segment incoming vendor requests into Standard vs Enhanced assurance tracks immediately after intake.',
      afterNodeKind: 'document_intake',
      rationale: 'Triggered by active orchestration design in Workflow Studio and Agent Workforce.',
    },
    executive_brief: {
      posture: 'executive_brief',
      title: 'Add executive summary briefing step',
      nodeKind: 'notification',
      nodeLabel: 'Executive Readiness Digest',
      configSummary: 'Deliver a concise margin, SLA, and risk-posture briefing once final verification completes.',
      afterNodeKind: 'report_generation',
      rationale: 'Triggered by executive overview and economics monitoring signals.',
    },
  };

  const candidate = catalog[posture];
  if (normalized.has(candidate.nodeLabel.trim().toLowerCase())) {
    return null;
  }

  return {
    id: `prop-local-${posture}`,
    ...candidate,
    source: 'local_engine',
    basedOnSignals: signalCount,
  };
}

export type DemoPatternPreset = 'triage_spike' | 'audit_review' | 'deep_case' | 'workflow_design' | 'executive_scan';

export function buildDemoBehaviorBurst(preset: DemoPatternPreset, nowMs: number = Date.now()): BehaviorEvent[] {
  const mk = (offsetMs: number, kind: BehaviorEventKind, label: string, route?: string): BehaviorEvent => ({
    id: `demo-${preset}-${offsetMs}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    label,
    route,
    timestamp: nowMs - offsetMs,
  });

  switch (preset) {
    case 'triage_spike':
      return [
        mk(9000, 'route_visit', 'Opened Case Operations', 'cases'),
        mk(7200, 'case_failed_open', 'Opened failed case CS-2026-040', 'cases'),
        mk(5400, 'route_visit', 'Checked Integrations health', 'integrations'),
        mk(3600, 'error_encountered', 'Inspected PagerDuty dead-letter', 'integrations'),
        mk(1800, 'route_visit', 'Jumped to Approval Center', 'approvals'),
        mk(400, 'route_visit', 'Returned to Command Center', 'command'),
      ];
    case 'audit_review':
      return [
        mk(10000, 'route_visit', 'Opened Approval Center', 'approvals'),
        mk(7800, 'approval_focus', 'Inspected hash-locked approval gate', 'approvals'),
        mk(5500, 'route_visit', 'Opened Evidence Vault', 'evidence'),
        mk(3200, 'guardrail_triggered', 'Tested AI self-verify safeguard', 'cases'),
        mk(1100, 'route_visit', 'Opened Security & Audit ledger', 'audit'),
      ];
    case 'deep_case':
      return [
        mk(14000, 'case_open', 'Opened CS-2026-041 dossier', 'cases'),
        mk(10500, 'case_tab_switch', 'Switched to Work Graph tab', 'cases'),
        mk(7200, 'evidence_inspect', 'Reviewed ISO 27001 scan', 'evidence'),
        mk(4000, 'route_visit', 'Cross-checked Research Intel', 'research'),
        mk(1200, 'dwell_tick', 'Sustained focus on case graph', 'cases'),
      ];
    case 'workflow_design':
      return [
        mk(9500, 'route_visit', 'Opened Workflow Studio', 'workflows'),
        mk(6400, 'workflow_edit', 'Inspected pipeline DAG node', 'workflows'),
        mk(3800, 'route_visit', 'Checked Agent Workforce', 'agents'),
        mk(1500, 'route_visit', 'Reviewed Service Catalog', 'catalog'),
      ];
    case 'executive_scan':
      return [
        mk(12000, 'route_visit', 'Opened Command Center', 'command'),
        mk(8000, 'route_visit', 'Reviewed Service Economics', 'economics'),
        mk(4500, 'economics_inspect', 'Checked margin breakdown', 'economics'),
        mk(1400, 'route_visit', 'Reviewed Clients portfolio', 'clients'),
      ];
  }
}

export function summarizeSnapshotForApi(params: {
  events: BehaviorEvent[];
  currentPosture: AdaptivePosture;
  activeCaseStatus: string;
  pendingApprovalsCount: number;
  failedCasesCount: number;
  workflowNodeKinds: WorkflowNodeKind[];
  nowMs?: number;
}): AnonymizedBehaviorSummary {
  const nowMs = params.nowMs ?? Date.now();
  const evalResult = evaluateBehaviorPosture(params.events, params.currentPosture, nowMs);
  const recent = params.events.filter((e) => nowMs - e.timestamp <= WINDOW_MS);
  const routeCounts: Record<string, number> = {};
  const eventCounts: Record<string, number> = {};

  for (const ev of recent) {
    eventCounts[ev.kind] = (eventCounts[ev.kind] ?? 0) + 1;
    if (ev.route) {
      routeCounts[ev.route] = (routeCounts[ev.route] ?? 0) + 1;
    }
  }

  return {
    currentPosture: params.currentPosture,
    signalCount: evalResult.signalCount,
    eventsPerMinute: evalResult.eventsPerMinute,
    routeSwitches: evalResult.routeSwitchesInWindow,
    routeCounts,
    eventCounts,
    activeCaseStatus: params.activeCaseStatus.slice(0, 40),
    pendingApprovalsCount: Math.max(0, Math.min(999, params.pendingApprovalsCount)),
    failedCasesCount: Math.max(0, Math.min(999, params.failedCasesCount)),
    workflowNodeKinds: params.workflowNodeKinds.slice(0, 30),
  };
}

export function formatRouteLabel(route: string): string {
  const map: Record<string, string> = {
    command: 'Command Center',
    cases: 'Case Operations',
    approvals: 'Approval Center',
    agents: 'Agent Workforce',
    workflows: 'Workflow Studio',
    research: 'Research Intel',
    evidence: 'Evidence Vault',
    clients: 'Clients',
    catalog: 'Service Catalog',
    engagements: 'Engagements',
    integrations: 'Integrations',
    analytics: 'Service Analytics',
    economics: 'Service Economics',
    knowledge: 'Knowledge Center',
    audit: 'Security & Audit',
    admin: 'Administration',
    settings: 'Settings',
  };
  return map[route] ?? route;
}

function describeEventKind(kind: BehaviorEventKind, count: number): string {
  const suffix = count > 1 ? ` (${count}×)` : '';
  switch (kind) {
    case 'case_failed_open':
      return `Opened at-risk or failed case${suffix}`;
    case 'case_open':
      return `Inspected service case${suffix}`;
    case 'case_tab_switch':
      return `Cross-checked case tabs${suffix}`;
    case 'approval_focus':
      return `Reviewed approval gate${suffix}`;
    case 'evidence_inspect':
      return `Inspected evidence artifact${suffix}`;
    case 'guardrail_triggered':
      return `Triggered epistemic safeguard${suffix}`;
    case 'pipeline_run':
      return `Ran AI analysis pipeline${suffix}`;
    case 'workflow_edit':
      return `Edited workflow DAG${suffix}`;
    case 'command_palette':
      return `Used keyboard quick-jump${suffix}`;
    case 'rapid_click':
      return `High-tempo interaction bursts${suffix}`;
    case 'error_encountered':
      return `Encountered failure state${suffix}`;
    case 'integration_recover':
      return `Recovered connector workflow${suffix}`;
    case 'economics_inspect':
      return `Reviewed unit economics${suffix}`;
    case 'portal_switch':
      return `Switched to Customer Portal${suffix}`;
    case 'dwell_tick':
      return `Sustained focused dwell${suffix}`;
    default:
      return `Workspace navigation${suffix}`;
  }
}
