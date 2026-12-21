import test from 'node:test';
import assert from 'node:assert/strict';
import { addBusinessMinutes, computeBusinessMinutesBetween, evaluateCaseSla, resolveSlaPolicy } from './sla';
import type { SlaPolicy } from './types';

const utcPolicy: SlaPolicy = {
  id: 'sla-std',
  name: 'Standard UTC Business Hours',
  timezone: 'UTC',
  workDays: [1, 2, 3, 4, 5],
  startHour: 9,
  endHour: 17,
  holidays: ['2026-12-25'],
  pauseOnStatuses: ['INFORMATION_REQUIRED', 'AWAITING_CUSTOMER_ACCEPTANCE'],
  firstResponseMinutes: { critical: 30, high: 60, medium: 120, low: 240 },
  resolutionMinutes: { critical: 240, high: 480, medium: 960, low: 1440 },
  warningThresholdPercent: 75,
};

test('addBusinessMinutes skips weekends and after-hours', () => {
  // Friday 2026-12-18 at 16:00 UTC + 120 min -> Monday 2026-12-21 at 10:00 UTC
  const due = addBusinessMinutes('2026-12-18T16:00:00.000Z', 120, utcPolicy);
  assert.equal(due, '2026-12-21T10:00:00.000Z');
});

test('addBusinessMinutes skips configured holidays', () => {
  // Thursday 2026-12-24 at 16:30 UTC + 60 min -> skips Dec 25 holiday + weekend -> Mon Dec 28 at 09:30 UTC
  const due = addBusinessMinutes('2026-12-24T16:30:00.000Z', 60, utcPolicy);
  assert.equal(due, '2026-12-28T09:30:00.000Z');
});

test('computeBusinessMinutesBetween excludes weekends', () => {
  const mins = computeBusinessMinutesBetween(
    '2026-12-18T15:00:00.000Z',
    '2026-12-21T11:00:00.000Z',
    utcPolicy,
  );
  // Fri 15-17 (120m) + Mon 09-11 (120m) = 240m
  assert.equal(mins, 240);
});

test('evaluateCaseSla accounts for paused minutes and status', () => {
  const paused = evaluateCaseSla({
    createdAt: '2026-12-14T09:00:00.000Z',
    priority: 'critical', // 240m target
    caseStatus: 'INFORMATION_REQUIRED',
    pausedMinutes: 60,
    policy: utcPolicy,
    nowIso: '2026-12-14T13:00:00.000Z', // 240 raw - 60 paused = 180 elapsed
  });
  assert.equal(paused.status, 'paused');
  assert.equal(paused.elapsedBusinessMinutes, 180);

  const atRisk = evaluateCaseSla({
    createdAt: '2026-12-14T09:00:00.000Z',
    priority: 'critical',
    caseStatus: 'TRIAGE',
    pausedMinutes: 0,
    policy: utcPolicy,
    nowIso: '2026-12-14T12:15:00.000Z', // 195 / 240 = 81% >= 75%
  });
  assert.equal(atRisk.status, 'at_risk');

  const breached = evaluateCaseSla({
    createdAt: '2026-12-14T09:00:00.000Z',
    priority: 'critical',
    caseStatus: 'EXECUTING',
    pausedMinutes: 0,
    policy: utcPolicy,
    nowIso: '2026-12-14T14:00:00.000Z', // 300 > 240
  });
  assert.equal(breached.status, 'breached');
});

test('SLA helpers tolerate malformed policy fields and missing policies', () => {
  const malformed = {
    ...utcPolicy,
    workDays: [],
    startHour: 99,
    endHour: -5,
    warningThresholdPercent: Number.NaN,
    holidays: ['bad-date' as string],
  } as unknown as SlaPolicy;
  const due = addBusinessMinutes('2026-12-18T16:00:00.000Z', 120, malformed);
  assert.ok(!Number.isNaN(Date.parse(due)));
  const evalResult = evaluateCaseSla({
    createdAt: 'not-a-date',
    priority: 'high',
    caseStatus: 'TRIAGE',
    pausedMinutes: Number.NaN,
    policy: malformed,
    nowIso: 'not-a-date',
  });
  assert.ok(['on_track', 'at_risk', 'breached', 'paused', 'completed'].includes(evalResult.status));
  assert.ok(!Number.isNaN(Date.parse(evalResult.dueAt)));
  assert.equal(resolveSlaPolicy([], 'missing').id, 'sla-default');
  assert.equal(resolveSlaPolicy([utcPolicy], 'sla-std').id, 'sla-std');
  assert.equal(computeBusinessMinutesBetween('bad', 'worse', utcPolicy), 0);
});
