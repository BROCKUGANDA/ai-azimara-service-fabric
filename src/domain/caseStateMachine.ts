import type { CaseStatus, CaseTransitionRecord } from './types';

export const CASE_STATUS_ORDER: CaseStatus[] = [
  'NEW',
  'TRIAGE',
  'INFORMATION_REQUIRED',
  'READY_FOR_PLAN',
  'PLAN_REVIEW',
  'AWAITING_APPROVAL',
  'EXECUTING',
  'VERIFICATION',
  'DELIVERED',
  'AWAITING_CUSTOMER_ACCEPTANCE',
  'CLOSED',
];

export const TERMINAL_CASE_STATUSES: CaseStatus[] = ['CLOSED', 'CANCELLED'];

export const ALLOWED_CASE_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  NEW: ['TRIAGE', 'CANCELLED', 'ESCALATED'],
  TRIAGE: ['INFORMATION_REQUIRED', 'READY_FOR_PLAN', 'BLOCKED', 'ESCALATED', 'CANCELLED'],
  INFORMATION_REQUIRED: ['TRIAGE', 'READY_FOR_PLAN', 'BLOCKED', 'CANCELLED'],
  READY_FOR_PLAN: ['PLAN_REVIEW', 'INFORMATION_REQUIRED', 'BLOCKED', 'ESCALATED'],
  PLAN_REVIEW: ['AWAITING_APPROVAL', 'READY_FOR_PLAN', 'INFORMATION_REQUIRED', 'ESCALATED'],
  AWAITING_APPROVAL: ['EXECUTING', 'PLAN_REVIEW', 'BLOCKED', 'CANCELLED', 'ESCALATED'],
  EXECUTING: ['VERIFICATION', 'FAILED', 'BLOCKED', 'ESCALATED'],
  VERIFICATION: ['DELIVERED', 'EXECUTING', 'FAILED', 'ESCALATED'],
  DELIVERED: ['AWAITING_CUSTOMER_ACCEPTANCE', 'REOPENED'],
  AWAITING_CUSTOMER_ACCEPTANCE: ['CLOSED', 'REOPENED', 'INFORMATION_REQUIRED'],
  CLOSED: ['REOPENED'],
  ESCALATED: ['TRIAGE', 'PLAN_REVIEW', 'AWAITING_APPROVAL', 'EXECUTING', 'BLOCKED', 'CANCELLED'],
  BLOCKED: ['TRIAGE', 'INFORMATION_REQUIRED', 'READY_FOR_PLAN', 'PLAN_REVIEW', 'AWAITING_APPROVAL', 'EXECUTING', 'CANCELLED'],
  FAILED: ['EXECUTING', 'PLAN_REVIEW', 'ESCALATED', 'CANCELLED'],
  CANCELLED: ['REOPENED'],
  REOPENED: ['TRIAGE', 'READY_FOR_PLAN', 'PLAN_REVIEW', 'CANCELLED'],
};

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  NEW: 'New',
  TRIAGE: 'Triage',
  INFORMATION_REQUIRED: 'Info Required',
  READY_FOR_PLAN: 'Ready for Plan',
  PLAN_REVIEW: 'Plan Review',
  AWAITING_APPROVAL: 'Awaiting Approval',
  EXECUTING: 'Executing',
  VERIFICATION: 'Verification',
  DELIVERED: 'Delivered',
  AWAITING_CUSTOMER_ACCEPTANCE: 'Awaiting Acceptance',
  CLOSED: 'Closed',
  ESCALATED: 'Escalated',
  BLOCKED: 'Blocked',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
  REOPENED: 'Reopened',
};

export function canTransitionCase(from: CaseStatus, to: CaseStatus): boolean {
  if (from === to) return false;
  return ALLOWED_CASE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getAllowedNextStatuses(from: CaseStatus): CaseStatus[] {
  return [...(ALLOWED_CASE_TRANSITIONS[from] ?? [])];
}

export interface TransitionInput {
  from: CaseStatus;
  to: CaseStatus;
  actorId: string;
  actorName: string;
  reason: string;
  timestamp?: string;
}

export type TransitionResult =
  | { ok: true; record: CaseTransitionRecord }
  | { ok: false; error: string };

export function validateAndBuildTransition(input: TransitionInput): TransitionResult {
  const trimmedReason = input.reason.trim();
  if (!trimmedReason) {
    return { ok: false, error: 'A transition reason is required for the audit trail.' };
  }
  if (!canTransitionCase(input.from, input.to)) {
    return {
      ok: false,
      error: `Invalid lifecycle transition from ${CASE_STATUS_LABELS[input.from]} to ${CASE_STATUS_LABELS[input.to]}.`,
    };
  }
  return {
    ok: true,
    record: {
      from: input.from,
      to: input.to,
      actorId: input.actorId,
      actorName: input.actorName,
      reason: trimmedReason,
      timestamp: input.timestamp ?? new Date().toISOString(),
    },
  };
}
