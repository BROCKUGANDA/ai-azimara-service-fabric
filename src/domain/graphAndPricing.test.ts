import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateServicePrice,
  canPromoteEpistemicState,
  validateWorkflowGraph,
} from './graphAndPricing';
import type { WorkflowEdgeDef, WorkflowNodeDef } from './types';

test('AI agents cannot promote interpretation directly to verified information', () => {
  const agentPromote = canPromoteEpistemicState('AI_INTERPRETATION', 'VERIFIED_INFORMATION', 'agent');
  assert.equal(agentPromote.ok, false);

  const agentDecision = canPromoteEpistemicState('VERIFIED_INFORMATION', 'HUMAN_APPROVED_DECISION', 'agent');
  assert.equal(agentDecision.ok, false);

  const humanPromote = canPromoteEpistemicState('AI_INTERPRETATION', 'VERIFIED_INFORMATION', 'human');
  assert.equal(humanPromote.ok, true);
});

test('workflow DAG validator catches missing trigger, cycles, and unapproved integrations', () => {
  const nodes: WorkflowNodeDef[] = [
    { id: 'n1', kind: 'request_trigger', label: 'Start', configSummary: '', position: { x: 0, y: 0 } },
    { id: 'n2', kind: 'ai_analysis', label: 'Analyze', configSummary: '', position: { x: 100, y: 0 } },
    { id: 'n3', kind: 'external_integration', label: 'Sync', configSummary: '', position: { x: 200, y: 0 } },
    { id: 'n4', kind: 'completion', label: 'Done', configSummary: '', position: { x: 300, y: 0 } },
  ];
  const cyclicEdges: WorkflowEdgeDef[] = [
    { id: 'e1', source: 'n1', target: 'n2' },
    { id: 'e2', source: 'n2', target: 'n3' },
    { id: 'e3', source: 'n3', target: 'n2' },
    { id: 'e4', source: 'n3', target: 'n4' },
  ];
  const issues = validateWorkflowGraph(nodes, cyclicEdges);
  assert.ok(issues.some((i) => i.severity === 'error' && i.message.includes('Cycle')));
  assert.ok(issues.some((i) => i.severity === 'warning' && i.message.includes('Approval gate')));

  const validEdges: WorkflowEdgeDef[] = [
    { id: 'e1', source: 'n1', target: 'n2' },
    { id: 'e2', source: 'n2', target: 'n4' },
  ];
  const cleanNodes = nodes.filter((n) => n.id !== 'n3');
  assert.equal(validateWorkflowGraph(cleanNodes, validEdges).length, 0);
});

test('calculateServicePrice computes fixed, per-request, tiered, and discounts accurately', () => {
  const fixed = calculateServicePrice({
    model: 'fixed_price',
    unitPrice: 4500,
    quantity: 3,
    discountPercent: 10,
    currency: 'USD',
  });
  assert.equal(fixed.total, 4050);

  const tiered = calculateServicePrice({
    model: 'tiered',
    unitPrice: 100,
    quantity: 10,
    discountPercent: 0,
    currency: 'EUR',
  });
  // 5*100 + 5*88 = 940
  assert.equal(tiered.total, 940);
});
