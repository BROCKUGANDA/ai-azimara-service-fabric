import type { CasePriority, CaseStatus, SlaPolicy } from './types';

function formatYmdUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTimezoneOffsetMinutes(date: Date, timeZone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const hour = get('hour') === 24 ? 0 : get('hour');
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
    return Math.round((asUtc - date.getTime()) / 60000);
  } catch {
    return 0;
  }
}

function toZonedVirtualDate(date: Date, timeZone: string): Date {
  const offset = getTimezoneOffsetMinutes(date, timeZone);
  return new Date(date.getTime() + offset * 60000);
}

function fromZonedVirtualDate(virtualDate: Date, timeZone: string): Date {
  const approx = new Date(virtualDate.getTime());
  const offset = getTimezoneOffsetMinutes(approx, timeZone);
  return new Date(virtualDate.getTime() - offset * 60000);
}

function isWorkingDay(virtualDate: Date, policy: SlaPolicy): boolean {
  const day = virtualDate.getUTCDay(); // 0 Sun .. 6 Sat
  if (!policy.workDays.includes(day)) return false;
  const ymd = formatYmdUtc(virtualDate);
  return !policy.holidays.includes(ymd);
}

/**
 * Adds business minutes respecting policy workDays, business hours, holidays, and timezone.
 */
export function addBusinessMinutes(startIso: string, minutesToAdd: number, policy: SlaPolicy): string {
  if (minutesToAdd <= 0) return new Date(startIso).toISOString();
  const start = new Date(startIso);
  let cursor = toZonedVirtualDate(start, policy.timezone);
  let remaining = minutesToAdd;

  const workDayMinutes = Math.max(1, (policy.endHour - policy.startHour) * 60);
  let safetyIterations = 0;

  while (remaining > 0 && safetyIterations < 3660) {
    safetyIterations += 1;
    if (!isWorkingDay(cursor, policy)) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(policy.startHour, 0, 0, 0);
      continue;
    }

    const currentMinuteOfDay = cursor.getUTCHours() * 60 + cursor.getUTCMinutes();
    const startMinute = policy.startHour * 60;
    const endMinute = policy.endHour * 60;

    if (currentMinuteOfDay < startMinute) {
      cursor.setUTCHours(policy.startHour, 0, 0, 0);
      continue;
    }

    if (currentMinuteOfDay >= endMinute) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(policy.startHour, 0, 0, 0);
      continue;
    }

    const availableToday = endMinute - currentMinuteOfDay;
    if (remaining <= availableToday) {
      cursor = new Date(cursor.getTime() + remaining * 60000);
      remaining = 0;
    } else {
      remaining -= availableToday;
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(policy.startHour, 0, 0, 0);
      // Fast-skip guard if huge SLA spans multiple days without holidays
      if (workDayMinutes <= 0) break;
    }
  }

  return fromZonedVirtualDate(cursor, policy.timezone).toISOString();
}

export function computeBusinessMinutesBetween(startIso: string, endIso: string, policy: SlaPolicy): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (end <= start) return 0;

  let cursor = toZonedVirtualDate(new Date(start), policy.timezone);
  const target = toZonedVirtualDate(new Date(end), policy.timezone);
  let total = 0;
  let safety = 0;

  while (cursor.getTime() < target.getTime() && safety < 3660) {
    safety += 1;
    if (!isWorkingDay(cursor, policy)) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(policy.startHour, 0, 0, 0);
      continue;
    }
    const dayStart = Date.UTC(
      cursor.getUTCFullYear(),
      cursor.getUTCMonth(),
      cursor.getUTCDate(),
      policy.startHour,
      0,
      0,
    );
    const dayEnd = Date.UTC(
      cursor.getUTCFullYear(),
      cursor.getUTCMonth(),
      cursor.getUTCDate(),
      policy.endHour,
      0,
      0,
    );
    const windowStart = Math.max(cursor.getTime(), dayStart);
    const windowEnd = Math.min(target.getTime(), dayEnd);
    if (windowEnd > windowStart) {
      total += Math.floor((windowEnd - windowStart) / 60000);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    cursor.setUTCHours(policy.startHour, 0, 0, 0);
  }
  return total;
}

export interface SlaEvaluation {
  status: 'on_track' | 'at_risk' | 'breached' | 'paused' | 'completed';
  elapsedBusinessMinutes: number;
  targetBusinessMinutes: number;
  remainingBusinessMinutes: number;
  percentConsumed: number;
  dueAt: string;
}

export function evaluateCaseSla(params: {
  createdAt: string;
  priority: CasePriority;
  caseStatus: CaseStatus;
  pausedMinutes: number;
  policy: SlaPolicy;
  nowIso?: string;
}): SlaEvaluation {
  const { createdAt, priority, caseStatus, pausedMinutes, policy } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const target = policy.resolutionMinutes[priority];
  const dueAt = addBusinessMinutes(createdAt, target + pausedMinutes, policy);

  if (caseStatus === 'CLOSED' || caseStatus === 'DELIVERED' || caseStatus === 'CANCELLED') {
    const rawElapsed = computeBusinessMinutesBetween(createdAt, nowIso, policy);
    const netElapsed = Math.max(0, rawElapsed - pausedMinutes);
    return {
      status: 'completed',
      elapsedBusinessMinutes: netElapsed,
      targetBusinessMinutes: target,
      remainingBusinessMinutes: Math.max(0, target - netElapsed),
      percentConsumed: Math.min(100, Math.round((netElapsed / Math.max(1, target)) * 100)),
      dueAt,
    };
  }

  const rawElapsed = computeBusinessMinutesBetween(createdAt, nowIso, policy);
  const netElapsed = Math.max(0, rawElapsed - pausedMinutes);
  const remaining = target - netElapsed;
  const percent = Math.round((netElapsed / Math.max(1, target)) * 100);

  if (policy.pauseOnStatuses.includes(caseStatus)) {
    return {
      status: 'paused',
      elapsedBusinessMinutes: netElapsed,
      targetBusinessMinutes: target,
      remainingBusinessMinutes: Math.max(0, remaining),
      percentConsumed: Math.min(100, percent),
      dueAt,
    };
  }

  if (remaining < 0) {
    return {
      status: 'breached',
      elapsedBusinessMinutes: netElapsed,
      targetBusinessMinutes: target,
      remainingBusinessMinutes: remaining,
      percentConsumed: percent,
      dueAt,
    };
  }

  if (percent >= policy.warningThresholdPercent) {
    return {
      status: 'at_risk',
      elapsedBusinessMinutes: netElapsed,
      targetBusinessMinutes: target,
      remainingBusinessMinutes: remaining,
      percentConsumed: percent,
      dueAt,
    };
  }

  return {
    status: 'on_track',
    elapsedBusinessMinutes: netElapsed,
    targetBusinessMinutes: target,
    remainingBusinessMinutes: remaining,
    percentConsumed: percent,
    dueAt,
  };
}

export function formatDurationMinutes(minutes: number): string {
  const abs = Math.abs(Math.round(minutes));
  const sign = minutes < 0 ? '-' : '';
  const days = Math.floor(abs / 480); // 8h business day
  const hours = Math.floor((abs % 480) / 60);
  const mins = abs % 60;
  if (days > 0) return `${sign}${days}d ${hours}h`;
  if (hours > 0) return `${sign}${hours}h ${mins}m`;
  return `${sign}${mins}m`;
}
