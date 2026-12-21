import type {
  AgentRunRecord,
  EpistemicState,
  PricingModel,
  ServiceCase,
  UnitCostConfig,
  WorkflowEdgeDef,
  WorkflowNodeDef,
} from './types';

export const EPISTEMIC_LABELS: Record<EpistemicState, string> = {
  INFORMATION_RECEIVED: 'Information Received',
  INFORMATION_EXTRACTED: 'Information Extracted',
  AI_INTERPRETATION: 'AI Interpretation',
  VERIFIED_INFORMATION: 'Verified Information',
  HUMAN_APPROVED_DECISION: 'Human-Approved Decision',
  EXECUTED_OPERATION: 'Executed Operation',
  INDEPENDENTLY_VERIFIED_OUTCOME: 'Independently Verified Outcome',
};

export const EPISTEMIC_RANK: Record<EpistemicState, number> = {
  INFORMATION_RECEIVED: 1,
  INFORMATION_EXTRACTED: 2,
  AI_INTERPRETATION: 3,
  VERIFIED_INFORMATION: 4,
  HUMAN_APPROVED_DECISION: 5,
  EXECUTED_OPERATION: 6,
  INDEPENDENTLY_VERIFIED_OUTCOME: 7,
};

/**
 * Foundational epistemic safeguard:
 * An AI agent may NEVER directly promote an assertion into verified business fact
 * or human-approved decision. Human verification is mandatory.
 */
export function canPromoteEpistemicState(
  from: EpistemicState,
  to: EpistemicState,
  actorKind: 'human' | 'agent' | 'system',
): { ok: true } | { ok: false; error: string } {
  if (EPISTEMIC_RANK[to] <= EPISTEMIC_RANK[from]) {
    return { ok: false, error: 'Target trust state must advance beyond current state.' };
  }
  if (
    actorKind === 'agent' &&
    (to === 'VERIFIED_INFORMATION' || to === 'HUMAN_APPROVED_DECISION')
  ) {
    return {
      ok: false,
      error: 'An AI agent cannot promote an interpretation into verified information or a human-approved decision.',
    };
  }
  if (to === 'INDEPENDENTLY_VERIFIED_OUTCOME' && from !== 'EXECUTED_OPERATION' && actorKind !== 'human') {
    return {
      ok: false,
      error: 'Independent outcome verification requires an executed operation receipt first.',
    };
  }
  return { ok: true };
}

export interface WorkflowValidationIssue {
  severity: 'error' | 'warning';
  nodeId?: string;
  message: string;
}

export function validateWorkflowGraph(
  nodes: WorkflowNodeDef[],
  edges: WorkflowEdgeDef[],
): WorkflowValidationIssue[] {
  const issues: WorkflowValidationIssue[] = [];
  if (nodes.length === 0) {
    issues.push({ severity: 'error', message: 'Workflow must contain at least one node.' });
    return issues;
  }

  const nodeIds = new Set(nodes.map((n) => n.id));
  if (nodeIds.size !== nodes.length) {
    issues.push({ severity: 'error', message: 'Duplicate node identifiers detected in workflow graph.' });
  }
  const edgeIds = new Set<string>();
  for (const edge of edges) {
    if (!edge.id || edgeIds.has(edge.id)) {
      issues.push({ severity: 'error', message: `Duplicate or missing edge identifier (${edge.id || 'empty'}).` });
    }
    edgeIds.add(edge.id);
  }
  const triggers = nodes.filter((n) => n.kind === 'request_trigger');
  const completions = nodes.filter((n) => n.kind === 'completion');

  if (triggers.length === 0) {
    issues.push({ severity: 'error', message: 'Workflow requires a Request Trigger entry node.' });
  }
  if (triggers.length > 1) {
    issues.push({ severity: 'warning', message: 'Multiple Request Trigger nodes detected; ensure intent is deliberate.' });
  }
  if (completions.length === 0) {
    issues.push({ severity: 'error', message: 'Workflow requires at least one Completion terminal node.' });
  }
  for (const node of nodes) {
    if (!node.id || !node.label || !node.label.trim()) {
      issues.push({ severity: 'error', nodeId: node.id, message: 'Every workflow node requires a non-empty ID and label.' });
    }
  }

  // Validate edge references
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const id of nodeIds) {
    adj.set(id, []);
    inDegree.set(id, 0);
  }

  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      issues.push({ severity: 'error', message: `Edge ${edge.id} references a missing node.` });
      continue;
    }
    if (edge.source === edge.target) {
      issues.push({ severity: 'error', nodeId: edge.source, message: `Node ${edge.source} cannot connect to itself.` });
      continue;
    }
    if (!edge.isErrorBranch) {
      adj.get(edge.source)!.push(edge.target);
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
    }
  }

  // Kahn's algorithm for cycle detection on primary edges
  const queue: string[] = [];
  const tempIn = new Map(inDegree);
  for (const [id, deg] of tempIn.entries()) {
    if (deg === 0) queue.push(id);
  }
  let visited = 0;
  while (queue.length > 0) {
    const curr = queue.shift()!;
    visited += 1;
    for (const next of adj.get(curr) ?? []) {
      const nextDeg = (tempIn.get(next) ?? 0) - 1;
      tempIn.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }
  if (visited !== nodeIds.size) {
    issues.push({ severity: 'error', message: 'Cycle detected in workflow graph. Remove circular connections.' });
  }

  // Orphan / unreachable checks from trigger
  if (triggers.length > 0) {
    const reachable = new Set<string>();
    const stack = triggers.map((t) => t.id);
    while (stack.length > 0) {
      const curr = stack.pop()!;
      if (reachable.has(curr)) continue;
      reachable.add(curr);
      for (const edge of edges) {
        if (edge.source === curr && nodeIds.has(edge.target)) {
          stack.push(edge.target);
        }
      }
    }
    for (const node of nodes) {
      if (!reachable.has(node.id)) {
        issues.push({
          severity: 'warning',
          nodeId: node.id,
          message: `Node "${node.label}" is unreachable from any Request Trigger.`,
        });
      }
    }
  }

  // Governance warning: external integration without an upstream approval node
  const hasApproval = nodes.some((n) => n.kind === 'approval');
  for (const node of nodes) {
    if (node.kind === 'external_integration' && !hasApproval) {
      issues.push({
        severity: 'warning',
        nodeId: node.id,
        message: `External integration "${node.label}" has no Approval gate in this workflow.`,
      });
    }
  }

  return issues;
}

export interface PricingQuoteInput {
  model: PricingModel;
  unitPrice: number;
  quantity: number;
  discountPercent: number;
  currency: string;
}

export interface PricingQuote {
  subtotal: number;
  discountAmount: number;
  total: number;
  currency: string;
  formulaNote: string;
}

export function calculateServicePrice(input: PricingQuoteInput): PricingQuote {
  const safePrice = Math.max(0, Number.isFinite(input.unitPrice) ? input.unitPrice : 0);
  const safeQty = Math.max(1, Number.isFinite(input.quantity) ? input.quantity : 1);
  const safeDiscount = Math.min(90, Math.max(0, Number.isFinite(input.discountPercent) ? input.discountPercent : 0));

  let subtotal = safePrice * safeQty;
  let formulaNote = `${safeQty} × ${safePrice.toFixed(2)} ${input.currency}`;

  if (input.model === 'fixed_price' || input.model === 'custom_enterprise') {
    subtotal = safePrice;
    formulaNote = `Fixed agreement ${safePrice.toFixed(2)} ${input.currency}`;
  } else if (input.model === 'tiered') {
    // Tiered volume schedule: first 5 at 100%, next 10 at 88%, remainder at 75%
    const t1 = Math.min(safeQty, 5);
    const t2 = Math.min(Math.max(0, safeQty - 5), 10);
    const t3 = Math.max(0, safeQty - 15);
    subtotal = t1 * safePrice + t2 * safePrice * 0.88 + t3 * safePrice * 0.75;
    formulaNote = `Tiered (${t1} @100%, ${t2} @88%, ${t3} @75%)`;
  }

  const discountAmount = subtotal * (safeDiscount / 100);
  const total = Math.max(0, subtotal - discountAmount);

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount: Math.round(discountAmount * 100) / 100,
    total: Math.round(total * 100) / 100,
    currency: input.currency,
    formulaNote: safeDiscount > 0 ? `${formulaNote} − ${safeDiscount}% discount` : formulaNote,
  };
}

export interface CaseCostBreakdown {
  aiInferenceCost: number;
  researchCost: number;
  connectorCost: number;
  specialistLaborCost: number;
  infraOverhead: number;
  totalEstimatedCost: number;
  estimatedRevenue: number;
  estimatedGrossMargin: number;
  estimatedMarginPercent: number | null;
  derivation: string;
}

export function deriveCaseEconomics(params: {
  serviceCase: ServiceCase;
  agentRuns: AgentRunRecord[];
  researchCount: number;
  connectorExecutionsCount: number;
  allocatedRevenue: number;
  unitCosts: UnitCostConfig;
}): CaseCostBreakdown {
  const { serviceCase, agentRuns, researchCount, connectorExecutionsCount, allocatedRevenue, unitCosts } = params;
  const safeNumber = (value: unknown): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : 0;
  const promptTokens = (agentRuns ?? []).reduce((sum, r) => sum + safeNumber(r.promptTokens), 0);
  const completionTokens = (agentRuns ?? []).reduce((sum, r) => sum + safeNumber(r.completionTokens), 0);
  const inputRate = Math.max(0, safeNumber(unitCosts?.nebiusInputPer1kTokens));
  const outputRate = Math.max(0, safeNumber(unitCosts?.nebiusOutputPer1kTokens));
  const tavilyRate = Math.max(0, safeNumber(unitCosts?.tavilyQueryCost));
  const composioRate = Math.max(0, safeNumber(unitCosts?.composioExecutionCost));
  const hourlyRate = Math.max(0, safeNumber(unitCosts?.specialistHourlyRate));
  const infraRate = Math.max(0, safeNumber(unitCosts?.infraOverheadPerCase));
  const safeResearchCount = Math.max(0, safeNumber(researchCount));
  const safeConnectorCount = Math.max(0, safeNumber(connectorExecutionsCount));
  const safeRevenue = safeNumber(allocatedRevenue);
  const safeHours = Math.max(0, safeNumber(serviceCase?.specialistHoursLogged));
  const currency = unitCosts?.currency || 'USD';

  const aiInferenceCost = (promptTokens / 1000) * inputRate + (completionTokens / 1000) * outputRate;
  const researchCost = safeResearchCount * tavilyRate;
  const connectorCost = safeConnectorCount * composioRate;
  const specialistLaborCost = safeHours * hourlyRate;
  const infraOverhead = infraRate;

  const totalEstimatedCost =
    aiInferenceCost + researchCost + connectorCost + specialistLaborCost + infraOverhead;
  const estimatedGrossMargin = safeRevenue - totalEstimatedCost;
  const estimatedMarginPercent =
    safeRevenue > 0 ? Math.round((estimatedGrossMargin / safeRevenue) * 1000) / 10 : null;

  const round = (n: number) => Math.round(n * 100) / 100;

  return {
    aiInferenceCost: round(aiInferenceCost),
    researchCost: round(researchCost),
    connectorCost: round(connectorCost),
    specialistLaborCost: round(specialistLaborCost),
    infraOverhead: round(infraOverhead),
    totalEstimatedCost: round(totalEstimatedCost),
    estimatedRevenue: round(safeRevenue),
    estimatedGrossMargin: round(estimatedGrossMargin),
    estimatedMarginPercent,
    derivation: `${(promptTokens + completionTokens).toLocaleString()} tokens, ${safeResearchCount} Tavily queries, ${safeConnectorCount} tool calls, ${safeHours}h specialist labor @ ${currency} ${hourlyRate}/h`,
  };
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  if (!Number.isFinite(amount)) return '—';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: Math.abs(amount) >= 100 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency || 'USD'} ${amount.toFixed(2)}`;
  }
}
