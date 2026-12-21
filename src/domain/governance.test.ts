import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessClientRecord,
  hasPermission,
  isApprovalValidForExecution,
  validateApprovalDecision,
} from './governance';
import type { ApprovalRecord } from './types';

const sampleApproval: ApprovalRecord = {
  id: 'ap-1',
  caseId: 'c-1',
  clientOrgId: 'cli-meridian',
  category: 'operational_action',
  title: 'Create onboarding tracker issue in Jira',
  requestedBy: 'Planning Agent',
  requestedByKind: 'agent',
  targetAction: 'JIRA_CREATE_ISSUE',
  proposedChange: 'Create task SEC-409',
  impactDescription: 'Creates external ticket in security board',
  supportingEvidenceRefs: ['ev-1'],
  requiredAuthority: ['provider_owner', 'ops_manager'],
  inputHash: 'abc123def456',
  status: 'pending',
  createdAt: '2026-12-18T08:00:00.000Z',
  expiresAt: '2026-12-20T08:00:00.000Z',
};

test('RBAC separates provider owner, analyst, auditor, and client requester', () => {
  assert.equal(hasPermission('provider_owner', 'workspace.manage'), true);
  assert.equal(hasPermission('analyst', 'approvals.decide_provider'), false);
  assert.equal(hasPermission('auditor', 'audit.read'), true);
  assert.equal(hasPermission('auditor', 'cases.transition'), false);
  assert.equal(hasPermission('client_requester', 'cases.read_all'), false);
  assert.equal(hasPermission('client_requester', 'cases.create'), true);
});

test('tenant isolation blocks cross-client reads', () => {
  assert.equal(canAccessClientRecord('client_admin', 'cli-a', 'cli-a'), true);
  assert.equal(canAccessClientRecord('client_admin', 'cli-a', 'cli-b'), false);
  assert.equal(canAccessClientRecord('analyst', '', 'cli-b'), true);
});

test('blocks agent self-approval, expired approval, and changed material input', () => {
  const agentTry = validateApprovalDecision({
    approval: sampleApproval,
    actorKind: 'agent',
    actorName: 'Execution Agent',
    actorRole: 'ops_manager',
    nowIso: '2026-12-18T10:00:00.000Z',
  });
  assert.equal(agentTry.ok, false);

  const expiredTry = validateApprovalDecision({
    approval: sampleApproval,
    actorKind: 'human',
    actorName: 'Amara',
    actorRole: 'ops_manager',
    nowIso: '2026-12-21T10:00:00.000Z',
  });
  assert.equal(expiredTry.ok, false);

  const changedHash = validateApprovalDecision({
    approval: sampleApproval,
    actorKind: 'human',
    actorName: 'Amara',
    actorRole: 'ops_manager',
    currentInputHash: 'different-hash',
    nowIso: '2026-12-18T10:00:00.000Z',
  });
  assert.equal(changedHash.ok, false);

  const wrongRole = validateApprovalDecision({
    approval: sampleApproval,
    actorKind: 'human',
    actorName: 'Analyst',
    actorRole: 'analyst',
    nowIso: '2026-12-18T10:00:00.000Z',
  });
  assert.equal(wrongRole.ok, false);

  const valid = validateApprovalDecision({
    approval: sampleApproval,
    actorKind: 'human',
    actorName: 'Amara',
    actorRole: 'ops_manager',
    currentInputHash: 'abc123def456',
    nowIso: '2026-12-18T10:00:00.000Z',
  });
  assert.equal(valid.ok, true);
});

test('isApprovalValidForExecution rejects altered payload after approval', () => {
  const approved: ApprovalRecord = { ...sampleApproval, status: 'approved' };
  assert.equal(isApprovalValidForExecution(approved, 'abc123def456', '2026-12-19T00:00:00Z').valid, true);
  assert.equal(isApprovalValidForExecution(approved, 'tampered', '2026-12-19T00:00:00Z').valid, false);
  assert.equal(isApprovalValidForExecution(approved, 'abc123def456', '2026-12-22T00:00:00Z').valid, false);
  const consumed: ApprovalRecord = { ...approved, executedAt: '2026-12-19T01:00:00Z' };
  assert.equal(isApprovalValidForExecution(consumed, 'abc123def456', '2026-12-19T02:00:00Z').valid, false);
  const malformedDate: ApprovalRecord = { ...approved, expiresAt: 'not-a-date' };
  assert.equal(isApprovalValidForExecution(malformedDate, 'abc123def456', '2026-12-19T02:00:00Z').valid, false);
});

test('validateApprovalDecision rejects malformed expiry timestamps', () => {
  const malformed: ApprovalRecord = { ...sampleApproval, expiresAt: 'invalid' };
  const res = validateApprovalDecision({
    approval: malformed,
    actorKind: 'human',
    actorName: 'Amara',
    actorRole: 'ops_manager',
    nowIso: '2026-12-18T10:00:00.000Z',
  });
  assert.equal(res.ok, false);
});
