import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionCase,
  getAllowedNextStatuses,
  validateAndBuildTransition,
} from './caseStateMachine';

test('allows valid forward lifecycle transitions', () => {
  assert.equal(canTransitionCase('NEW', 'TRIAGE'), true);
  assert.equal(canTransitionCase('TRIAGE', 'READY_FOR_PLAN'), true);
  assert.equal(canTransitionCase('PLAN_REVIEW', 'AWAITING_APPROVAL'), true);
  assert.equal(canTransitionCase('AWAITING_APPROVAL', 'EXECUTING'), true);
  assert.equal(canTransitionCase('EXECUTING', 'VERIFICATION'), true);
  assert.equal(canTransitionCase('VERIFICATION', 'DELIVERED'), true);
  assert.equal(canTransitionCase('AWAITING_CUSTOMER_ACCEPTANCE', 'CLOSED'), true);
});

test('blocks invalid shortcut transitions', () => {
  assert.equal(canTransitionCase('NEW', 'CLOSED'), false);
  assert.equal(canTransitionCase('NEW', 'EXECUTING'), false);
  assert.equal(canTransitionCase('TRIAGE', 'DELIVERED'), false);
  assert.equal(canTransitionCase('CLOSED', 'EXECUTING'), false);
  assert.equal(canTransitionCase('NEW', 'NEW'), false);
});

test('requires non-empty audit reason and returns transition record', () => {
  const emptyReason = validateAndBuildTransition({
    from: 'NEW',
    to: 'TRIAGE',
    actorId: 'u-1',
    actorName: 'Amara Okafor',
    reason: '   ',
  });
  assert.equal(emptyReason.ok, false);

  const valid = validateAndBuildTransition({
    from: 'NEW',
    to: 'TRIAGE',
    actorId: 'u-1',
    actorName: 'Amara Okafor',
    reason: 'Intake complete; routing to document analyst.',
    timestamp: '2026-12-18T10:00:00.000Z',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.record.from, 'NEW');
    assert.equal(valid.record.to, 'TRIAGE');
    assert.equal(valid.record.actorId, 'u-1');
  }
});

test('reopening from CLOSED or CANCELLED is allowed for governance recovery', () => {
  assert.deepEqual(getAllowedNextStatuses('CLOSED'), ['REOPENED']);
  assert.deepEqual(getAllowedNextStatuses('CANCELLED'), ['REOPENED']);
});
