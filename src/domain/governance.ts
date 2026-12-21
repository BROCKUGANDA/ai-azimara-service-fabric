import type { ApprovalRecord, UserRole } from './types';

export type Permission =
  | 'workspace.manage'
  | 'clients.read_all'
  | 'clients.write'
  | 'catalog.read'
  | 'catalog.write'
  | 'cases.read_all'
  | 'cases.read_own_client'
  | 'cases.create'
  | 'cases.transition'
  | 'agents.run'
  | 'agents.supervise'
  | 'workflows.edit'
  | 'workflows.publish'
  | 'approvals.decide_provider'
  | 'approvals.decide_client'
  | 'evidence.upload'
  | 'evidence.verify'
  | 'research.run'
  | 'integrations.manage'
  | 'economics.read'
  | 'audit.read'
  | 'deliverables.accept';

export const ROLE_LABELS: Record<UserRole, string> = {
  provider_owner: 'Provider Owner',
  delivery_director: 'Delivery Director',
  ops_manager: 'Service Ops Manager',
  analyst: 'Service Analyst',
  ai_supervisor: 'AI Ops Supervisor',
  client_admin: 'Client Administrator',
  client_requester: 'Client Requester',
  auditor: 'Approver / Auditor',
};

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  provider_owner: [
    'workspace.manage',
    'clients.read_all',
    'clients.write',
    'catalog.read',
    'catalog.write',
    'cases.read_all',
    'cases.create',
    'cases.transition',
    'agents.run',
    'agents.supervise',
    'workflows.edit',
    'workflows.publish',
    'approvals.decide_provider',
    'evidence.upload',
    'evidence.verify',
    'research.run',
    'integrations.manage',
    'economics.read',
    'audit.read',
  ],
  delivery_director: [
    'clients.read_all',
    'clients.write',
    'catalog.read',
    'catalog.write',
    'cases.read_all',
    'cases.create',
    'cases.transition',
    'agents.run',
    'agents.supervise',
    'workflows.edit',
    'workflows.publish',
    'approvals.decide_provider',
    'evidence.upload',
    'evidence.verify',
    'research.run',
    'integrations.manage',
    'economics.read',
    'audit.read',
  ],
  ops_manager: [
    'clients.read_all',
    'catalog.read',
    'cases.read_all',
    'cases.create',
    'cases.transition',
    'agents.run',
    'workflows.edit',
    'approvals.decide_provider',
    'evidence.upload',
    'evidence.verify',
    'research.run',
    'audit.read',
  ],
  analyst: [
    'clients.read_all',
    'catalog.read',
    'cases.read_all',
    'cases.transition',
    'agents.run',
    'evidence.upload',
    'evidence.verify',
    'research.run',
  ],
  ai_supervisor: [
    'clients.read_all',
    'catalog.read',
    'cases.read_all',
    'agents.run',
    'agents.supervise',
    'workflows.edit',
    'approvals.decide_provider',
    'integrations.manage',
    'audit.read',
  ],
  client_admin: [
    'catalog.read',
    'cases.read_own_client',
    'cases.create',
    'approvals.decide_client',
    'evidence.upload',
    'deliverables.accept',
  ],
  client_requester: [
    'catalog.read',
    'cases.read_own_client',
    'cases.create',
    'evidence.upload',
    'deliverables.accept',
  ],
  auditor: [
    'clients.read_all',
    'catalog.read',
    'cases.read_all',
    'approvals.decide_provider',
    'economics.read',
    'audit.read',
  ],
};

export function isProviderRole(role: UserRole): boolean {
  return role !== 'client_admin' && role !== 'client_requester';
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessClientRecord(
  actorRole: UserRole,
  actorClientOrgId: string,
  recordClientOrgId: string,
): boolean {
  if (isProviderRole(actorRole)) return true;
  if (!actorClientOrgId || !recordClientOrgId) return false;
  return actorClientOrgId === recordClientOrgId;
}

export interface ApprovalDecisionCheck {
  approval: ApprovalRecord;
  actorKind: 'human' | 'agent';
  actorName: string;
  actorRole: UserRole;
  actorClientOrgId?: string;
  currentInputHash?: string;
  nowIso?: string;
}

function parseTimestampMs(iso: string | undefined): number {
  if (!iso || typeof iso !== 'string') return Number.NaN;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : Number.NaN;
}

export function validateApprovalDecision(
  check: ApprovalDecisionCheck,
): { ok: true } | { ok: false; error: string } {
  const { approval, actorKind, actorRole, actorClientOrgId, currentInputHash } = check;
  const now = parseTimestampMs(check.nowIso ?? new Date().toISOString());
  if (!Number.isFinite(now)) {
    return { ok: false, error: 'Invalid evaluation timestamp supplied for approval validation.' };
  }

  // Critical governance rule: A model/agent may NEVER approve its own consequential action
  if (actorKind === 'agent') {
    return { ok: false, error: 'Automated agents are forbidden from approving consequential actions.' };
  }

  if (approval.status !== 'pending') {
    return { ok: false, error: `Approval is already finalized (${approval.status}).` };
  }

  const expiresMs = parseTimestampMs(approval.expiresAt);
  if (!Number.isFinite(expiresMs)) {
    return { ok: false, error: 'Approval record has an invalid expiration timestamp and cannot be approved.' };
  }
  if (now > expiresMs) {
    return { ok: false, error: 'This approval request has expired and can no longer authorize execution.' };
  }

  if (currentInputHash && currentInputHash !== approval.inputHash) {
    return {
      ok: false,
      error: 'Material input changed since this approval was requested. Revalidation is required.',
    };
  }

  if (!Array.isArray(approval.requiredAuthority) || !approval.requiredAuthority.includes(actorRole)) {
    return {
      ok: false,
      error: `Role "${ROLE_LABELS[actorRole] ?? actorRole}" does not hold required authority (${(approval.requiredAuthority ?? []).map((r) => ROLE_LABELS[r] ?? r).join(', ')}).`,
    };
  }

  if (!isProviderRole(actorRole) && actorClientOrgId !== approval.clientOrgId) {
    return { ok: false, error: 'Cross-organization approval denied.' };
  }

  return { ok: true };
}

export function isApprovalValidForExecution(
  approval: ApprovalRecord | undefined,
  currentInputHash: string,
  nowIso?: string,
): { valid: true } | { valid: false; reason: string } {
  if (!approval) return { valid: false, reason: 'No approval record linked to this operation.' };
  if (approval.status !== 'approved') {
    return { valid: false, reason: `Approval is not approved (current status: ${approval.status}).` };
  }
  const now = parseTimestampMs(nowIso ?? new Date().toISOString());
  const expiresMs = parseTimestampMs(approval.expiresAt);
  if (!Number.isFinite(now) || !Number.isFinite(expiresMs)) {
    return { valid: false, reason: 'Approval expiration timestamp is invalid; request fresh authorization.' };
  }
  if (now > expiresMs) {
    return { valid: false, reason: 'Approval has expired; request a fresh authorization before execution.' };
  }
  if (!currentInputHash || approval.inputHash !== currentInputHash) {
    return { valid: false, reason: 'Material payload hash changed after approval; execution blocked.' };
  }
  if (approval.executedAt || approval.executionReceiptId) {
    return { valid: false, reason: 'Approval has already been consumed by a prior execution receipt.' };
  }
  return { valid: true };
}
