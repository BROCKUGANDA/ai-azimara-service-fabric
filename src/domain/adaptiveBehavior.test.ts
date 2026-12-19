import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDemoBehaviorBurst,
  buildWorkflowProposal,
  evaluateBehaviorPosture,
  summarizeSnapshotForApi,
  type BehaviorEvent,
} from './adaptiveBehavior';

const NOW = 1_766_160_000_000;

test('defaults smoothly to executive_brief when no signals exist', () => {
  const res = evaluateBehaviorPosture([], 'executive_brief', NOW);
  assert.equal(res.recommended, 'executive_brief');
  assert.equal(res.switched, false);
  assert.equal(res.signalCount, 0);
  assert.equal(res.reasons.length, 0);
});

test('detects triage_sprint on failed-case and integration spike', () => {
  const burst = buildDemoBehaviorBurst('triage_spike', NOW);
  const res = evaluateBehaviorPosture(burst, 'executive_brief', NOW);
  assert.equal(res.recommended, 'triage_sprint');
  assert.equal(res.switched, true);
  assert.ok(res.reasons.length > 0);
});

test('detects governance_audit on approval, evidence, and guardrail signals', () => {
  const burst = buildDemoBehaviorBurst('audit_review', NOW);
  const res = evaluateBehaviorPosture(burst, 'executive_brief', NOW);
  assert.equal(res.recommended, 'governance_audit');
  assert.equal(res.switched, true);
});

test('detects workflow_architect on workflow studio and agent visits', () => {
  const burst = buildDemoBehaviorBurst('workflow_design', NOW);
  const res = evaluateBehaviorPosture(burst, 'executive_brief', NOW);
  assert.equal(res.recommended, 'workflow_architect');
  assert.equal(res.switched, true);
});

test('applies hysteresis so a single weak visit does not thrash posture', () => {
  const events: BehaviorEvent[] = [
    { id: '1', kind: 'route_visit', label: 'Opened Approvals', route: 'approvals', timestamp: NOW - 1000 },
  ];
  const res = evaluateBehaviorPosture(events, 'executive_brief', NOW);
  assert.equal(res.recommended, 'executive_brief');
  assert.equal(res.switched, false);
});

test('ignores expired events outside the rolling 5-minute window', () => {
  const stale = buildDemoBehaviorBurst('triage_spike', NOW - 10 * 60 * 1000);
  const res = evaluateBehaviorPosture(stale, 'executive_brief', NOW);
  assert.equal(res.signalCount, 0);
  assert.equal(res.recommended, 'executive_brief');
});

test('buildWorkflowProposal omits duplicate node labels and preserves Nebius source when supplied', () => {
  const local = buildWorkflowProposal('triage_sprint', ['Portal Request Trigger'], 5);
  assert.ok(local);
  assert.equal(local.source, 'local_engine');

  const duplicate = buildWorkflowProposal('triage_sprint', [local.nodeLabel], 5);
  assert.equal(duplicate, null);

  const live = buildWorkflowProposal('governance_audit', ['Portal Request Trigger'], 4, {
    posture: 'governance_audit',
    headline: 'Insert policy attestation node',
    rationale: 'Observed frequent guardrail tests.',
    uiRecommendation: 'Keep audit controls visible.',
    proposedNode: {
      kind: 'approval',
      label: 'Secondary Privacy Sign-Off',
      configSummary: 'Require DPO sign-off on unsigned annexes.',
      afterNodeKind: 'policy_validation',
    },
    modelId: 'nvidia/Nemotron-3.5-Super-VL',
    latencyMs: 820,
    generatedAt: new Date(NOW).toISOString(),
  });
  assert.ok(live);
  assert.equal(live.source, 'nebius_live');
  assert.equal(live.nodeLabel, 'Secondary Privacy Sign-Off');
});

test('summarizeSnapshotForApi returns strictly anonymized counts without raw labels', () => {
  const events: BehaviorEvent[] = [
    { id: '1', kind: 'case_open', label: 'Opened secret-email@example.com case', route: 'cases', timestamp: NOW - 500 },
  ];
  const summary = summarizeSnapshotForApi({
    events,
    currentPosture: 'executive_brief',
    activeCaseStatus: 'FAILED',
    pendingApprovalsCount: 2,
    failedCasesCount: 1,
    workflowNodeKinds: ['request_trigger', 'ai_analysis'],
    nowMs: NOW,
  });
  const serialized = JSON.stringify(summary);
  assert.equal(serialized.includes('secret-email@example.com'), false);
  assert.equal(summary.eventCounts.case_open, 1);
  assert.equal(summary.routeCounts.cases, 1);
});
