# Security Specification — AI Azimara Service Fabric (Firestore Rules TDD)

## 1. Core Data Invariants
1. **Master Gate Tenant Isolation**: Every operational record lives under `/workspaces/{workspaceId}/...`. Access requires an active membership document at `/workspaces/{workspaceId}/members/{request.auth.uid}`. Revoking a member immediately revokes access to every subcollection.
2. **Client-to-Client Isolation**: Users with `client_admin` or `client_requester` roles can only read or list records where `resource.data.clientOrgId == member.clientOrgId` (except published catalog `services` which are readable to workspace members). Client A can never read Client B's cases, evidence, approvals, or deliverables.
3. **PII Split Isolation**: Email addresses live strictly under `/users/{userId}/private/{docId}` and are readable only by `userId` or the verified bootstrapped admin.
4. **No Self-Assigned Escalation**: Creating or updating a workspace membership for a non-owner is restricted to `provider_owner` / `delivery_director`. A workspace creator may only create their own initial `provider_owner` membership when the parent workspace `ownerId == request.auth.uid` (verified via `getAfter` on atomic batch or `get`).
5. **Immutable Audit Ledger**: `/workspaces/{workspaceId}/auditEvents/{eventId}` forbids all `update` and `delete` operations. `actorId` must equal `request.auth.uid`.
6. **Terminal Approval Locking**: Once an approval document leaves `pending` (`approved`, `rejected`, `expired`, `invalidated`), only a workspace admin can modify its decision fields; an authorized approver may only attach the `executedAt` / `executionReceiptId` idempotency marker to an already-approved record. Approval material fields (`inputHash`, `caseId`, `clientOrgId`, `expiresAt`) are immutable on every update.
7. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`; `createdAt`, `workspaceId`, and `createdBy` are immutable on update.
8. **Shadow-Field Prevention & Path Hardening**: Every write checks `hasAll` + `hasOnly` (on create) or `affectedKeys().hasOnly` (on update), validates every string length, validates every document ID against `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and requires `request.auth.token.email_verified == true` for writes.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Yield PERMISSION_DENIED)
1. **Unauthenticated read of a workspace case**: `get /workspaces/ws-1/cases/c-1` with `auth = null`.
2. **Cross-tenant case read**: `get /workspaces/ws-2/cases/c-9` as member of `ws-1`.
3. **Cross-client case read**: `get /workspaces/ws-1/cases/c-beta` (`clientOrgId: 'cli-beta'`) as `client_requester` belonging to `cli-alpha`.
4. **Blanket list scraping by non-member**: `list /workspaces/ws-1/cases` as authenticated user without membership doc.
5. **PII spoofing with unverified email**: `get /users/u-victim/private/info` with `token.email == 'otemaach@gmail.com'` and `token.email_verified == false`.
6. **Self-privilege escalation on membership**: `update /workspaces/ws-1/members/u-analyst` changing `role` from `analyst` to `provider_owner`.
7. **Shadow-field injection on case create**: `create /workspaces/ws-1/cases/c-new` including extra key `isApproved: true`.
8. **Identity spoofing on case create**: `create /workspaces/ws-1/cases/c-new` with `createdBy: 'u-other'`.
9. **ID poisoning (oversized/invalid ID)**: `create /workspaces/ws-1/cases/bad..id!$` or 200-char ID.
10. **Audit log tampering**: `update` or `delete /workspaces/ws-1/auditEvents/ev-1` as `provider_owner`.
11. **Terminal approval overwrite**: `update /workspaces/ws-1/approvals/ap-1` where existing `status == 'approved'` by `ops_manager`.
12. **Client-forged timestamp**: `create /workspaces/ws-1/cases/c-new` with `createdAt` not equal to `request.time`.

## 3. Red Team Audit Matrix
| Collection | Identity Spoofing | Shadow Update | Cross-Tenant | Cross-Client | Path Poisoning | Timestamp Forgery |
|---|---|---|---|---|---|---|
| `users/{uid}` | Blocked (`uid == auth.uid`) | Blocked (`hasOnly`) | N/A | N/A | Blocked (`isValidId`) | Blocked (`request.time`) |
| `users/{uid}/private/{docId}` | Blocked (`uid == auth.uid`) | Blocked (`hasOnly`) | Blocked | Blocked | Blocked (`isValidId`) | Blocked (`request.time`) |
| `workspaces/{wsId}` | Blocked (`ownerId == auth.uid`) | Blocked (`hasOnly`) | Blocked (`isMember`) | Blocked | Blocked (`isValidId`) | Blocked (`request.time`) |
| `members/{mId}` | Blocked (`mId == userId`) | Blocked (`hasOnly`) | Blocked | Blocked | Blocked (`isValidId`) | Blocked (`request.time`) |
| `cases/evidence/approvals/deliverables/engagements/graphNodes/graphEdges` | Blocked (`createdBy == auth.uid`) | Blocked (`hasOnly`) | Blocked (`isMember`) | Blocked (`canReadClientScoped`) | Blocked (`isValidId`) | Blocked (`request.time`) |
| `services/clients/research/agentRuns/workflows/integrations` | Blocked (`createdBy == auth.uid`) | Blocked (`hasOnly`) | Blocked (`isMember`) | Blocked (provider-only or scoped) | Blocked (`isValidId`) | Blocked (`request.time`) |
| `auditEvents/{evId}` | Blocked (`actorId == auth.uid`) | Blocked (`hasOnly`) | Blocked (`isProviderStaff`) | Blocked (provider-only) | Blocked (`isValidId`) | Blocked (`request.time`) |
