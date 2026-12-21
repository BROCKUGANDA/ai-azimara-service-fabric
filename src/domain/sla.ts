import type { CasePriority, CaseStatus, SlaPolicy } from './types';

export const DEFAULT_SLA_POLICY: SlaPolicy = {
  id: 'sla-default',
  name: 'Default UTC Business Hours',
  timezone: 'UTC',
  workDays: [1, 2, 3, 4, 5],
  startHour: 9,
  endHour: 17,
  holidays: [],
  pauseOnStatuses: ['INFORMATION_REQUIRED', 'AWAITING_CUSTOMER_ACCEPTANCE'],
  firstResponseMinutes: { critical: 30, high: 60, medium: 120, low: 240 },
  resolutionMinutes: { critical: 240, high: 480, medium: 960, low: 1440 },
  warningThresholdPercent: 75,
};

export function resolveSlaPolicy(policies: SlaPolicy[] | undefined, id?: string): SlaPolicy {
  if (!Array.isArray(policies) || policies.length === 0) return DEFAULT_SLA_POLICY;
  const found = id ? policies.find((p) => p && p.id === id) : undefined;
  return found ?? policies.find((p) => Boolean(p)) ?? DEFAULT_SLA_POLICY;
}

function normalizePolicy(policy: SlaPolicy | null | undefined): SlaPolicy {
  const source = policy ?? DEFAULT_SLA_POLICY;
  const startRaw = Number(source.startHour);
  const endRaw = Number(source.endHour);
  const startHour = Number.isFinite(startRaw) ? Math.min(23, Math.max(0, Math.floor(startRaw))) : 9;
  const endHour = Number.isFinite(endRaw) ? Math.min(24, Math.max(startHour + 1, Math.floor(endRaw))) : 17;
  const workDays = Array.isArray(source.workDays)
    ? Array.from(new Set(source.workDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)))
    : [];
  const holidays = Array.isArray(source.holidays)
    ? source.holidays.filter((h): h is string => typeof h === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h))
    : [];
  return {
    ...DEFAULT_SLA_POLICY,
    ...source,
    timezone: typeof source.timezone === 'string' && source.timezone.trim() ? source.timezone.trim() : 'UTC',
    workDays: workDays.length > 0 ? workDays : [1, 2, 3, 4, 5],
    startHour,
    endHour,
    holidays,
    pauseOnStatuses: Array.isArray(source.pauseOnStatuses) ? source.pauseOnStatuses : [],
    firstResponseMinutes: { ...DEFAULT_SLA_POLICY.firstResponseMinutes, ...(source.firstResponseMinutes ?? {}) },
    resolutionMinutes: { ...DEFAULT_SLA_POLICY.resolutionMinutes, ...(source.resolutionMinutes ?? {}) },
    warningThresholdPercent: Number.isFinite(Number(source.warningThresholdPercent))
      ? Math.min(100, Math.max(1, Number(source.warningThresholdPercent)))
      : DEFAULT_SLA_POLICY.warningThresholdPercent,
  };
}

function parseIsoMs(iso: string): number {
  if (typeof iso !== 'string' || !iso.trim()) return Number.NaN;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : Number.NaN;
}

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
  const startMs = parseIsoMs(startIso);
  if (!Number.isFinite(startMs)) {
    throw new RangeError('addBusinessMinutes requires a valid ISO start timestamp.');
  }
  if (!Number.isFinite(minutesToAdd) || minutesToAdd <= 0) return new Date(startMs).toISOString();
  const normalized = normalizePolicy(policy);
  const start = new Date(startMs);
  let cursor = toZonedVirtualDate(start, normalized.timezone);
  let remaining = Math.min(minutesToAdd, 60 * 24 * 3660);

  const workDayMinutes = Math.max(1, (normalized.endHour - normalized.startHour) * 60);
  let safetyIterations = 0;

  while (remaining > 0 && safetyIterations < 3660) {
    safetyIterations += 1;
    if (!isWorkingDay(cursor, normalized)) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(normalized.startHour, 0, 0, 0);
      continue;
    }

    const currentMinuteOfDay = cursor.getUTCHours() * 60 + cursor.getUTCMinutes();
    const startMinute = normalized.startHour * 60;
    const endMinute = normalized.endHour * 60;

    if (currentMinuteOfDay < startMinute) {
      cursor.setUTCHours(normalized.startHour, 0, 0, 0);
      continue;
    }

    if (currentMinuteOfDay >= endMinute) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(normalized.startHour, 0, 0, 0);
      continue;
    }

    const availableToday = endMinute - currentMinuteOfDay;
    if (remaining <= availableToday) {
      cursor = new Date(cursor.getTime() + remaining * 60000);
      remaining = 0;
    } else {
      remaining -= availableToday;
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(normalized.startHour, 0, 0, 0);
      // Fast-skip guard if huge SLA spans multiple days without holidays
      if (workDayMinutes <= 0) break;
    }
  }

  return fromZonedVirtualDate(cursor, normalized.timezone).toISOString();
}

export function computeBusinessMinutesBetween(startIso: string, endIso: string, policy: SlaPolicy): number {
  const start = parseIsoMs(startIso);
  const end = parseIsoMs(endIso);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  const normalized = normalizePolicy(policy);

  let cursor = toZonedVirtualDate(new Date(start), normalized.timezone);
  const target = toZonedVirtualDate(new Date(end), normalized.timezone);
  let total = 0;
  let safety = 0;

  while (cursor.getTime() < target.getTime() && safety < 3660) {
    safety += 1;
    if (!isWorkingDay(cursor, normalized)) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(normalized.startHour, 0, 0, 0);
      continue;
    }
    const dayStart = Date.UTC(
      cursor.getUTCFullYear(),
      cursor.getUTCMonth(),
      cursor.getUTCDate(),
      normalized.startHour,
      0,
      0,
    );
    const dayEnd = Date.UTC(
      cursor.getUTCFullYear(),
      cursor.getUTCMonth(),
      cursor.getUTCDate(),
      normalized.endHour,
      0,
      0,
    );
    const windowStart = Math.max(cursor.getTime(), dayStart);
    const windowEnd = Math.min(target.getTime(), dayEnd);
    if (windowEnd > windowStart) {
      total += Math.floor((windowEnd - windowStart) / 60000);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    cursor.setUTCHours(normalized.startHour, 0, 0, 0);
  }
  return Math.max(0, total);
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
  const { priority, caseStatus } = params;
  const policy = normalizePolicy(params.policy);
  const nowMsRaw = parseIsoMs(params.nowIso ?? new Date().toISOString());
  const nowMs = Number.isFinite(nowMsRaw) ? nowMsRaw : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const createdMs = parseIsoMs(params.createdAt);
  const createdAt = new Date(Number.isFinite(createdMs) ? createdMs : nowMs).toISOString();
  const pausedMinutes = Number.isFinite(params.pausedMinutes) ? Math.max(0, params.pausedMinutes) : 0;
  const targetRaw = policy.resolutionMinutes?.[priority];
  const target = Number.isFinite(targetRaw) && (targetRaw as number) > 0 ? (targetRaw as number) : 0;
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

  if (Array.isArray(policy.pauseOnStatuses) && policy.pauseOnStatuses.includes(caseStatus)) {
    return {
      status: 'paused',
      elapsedBusinessMinutes: netElapsed,
      targetBusinessMinutes: target,
      remainingBusinessMinutes: Math.max(0, remaining),
      percentConsumed: Math.min(100, Math.max(0, percent)),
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
  const safe = Number.isFinite(minutes) ? minutes : 0;
  const abs = Math.abs(Math.round(safe));
  const sign = safe < 0 ? '-' : '';
  const days = Math.floor(abs / 480); // 8h business day
  const hours = Math.floor((abs % 480) / 60);
  const mins = abs % 60;
  if (days > 0) return `${sign}${days}d ${hours}h`;
  if (hours > 0) return `${sign}${hours}h ${mins}m`;
  return `${sign}${mins}m`;
}
