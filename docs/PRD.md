# Product Requirements Document — AI Azimara Service Fabric

## 1. Purpose
Enable managed service providers, assurance teams, and enterprise delivery organizations to convert inbound client requests into verified, evidence-backed, externally executed outcomes using multi-agent orchestration governed by human authority.

## 2. Personas & 8-Role RBAC
- **Provider Owner** (`provider_owner`): Full workspace, member, catalog, workflow, approval, and audit control.
- **Delivery Director** (`delivery_director`): Portfolio operations, workflow publishing, client onboarding, economics.
- **Service Ops Manager** (`ops_manager`): Day-to-day case triage, transitions, approvals, and workflow drafting.
- **Service Analyst** (`analyst`): Evidence upload/verification, research runs, case execution, internal notes.
- **AI Ops Supervisor** (`ai_supervisor`): Agent supervision, workflow drafting, integration management.
- **Approver / Auditor** (`auditor`): Read-all operational audit, hash-chain verification, provider approvals.
- **Client Administrator** (`client_admin`): Scoped strictly to own `clientOrgId`; submits requests, approves client-level gates, accepts deliverables.
- **Client Requester** (`client_requester`): Scoped strictly to own `clientOrgId`; submits requests, uploads documents, reads customer-visible messages, accepts deliverables.

## 3. Core Functional Modules
1. **Public Experience**: Home, Platform, Services, Security, Pricing (interactive 6-model quote estimator), Sign In / Create Workspace.
2. **Provider Command Console** (17 modules): Command Center (5 perspectives + interactive Service Operations Loom), Case Operations (6 views + 16-state lifecycle + Verified Service Work Graph), Approval Center, Agent Workforce, Workflow Studio (16 node kinds, Kahn DAG validator, versioning), Research Intelligence, Evidence Vault (5-layer extraction diff), Clients, Service Catalog, Engagements, Integrations (Composio + dead-letter recovery), Service Analytics (SLA engine), Service Economics (derived unit-cost model), Knowledge Center, Security & Audit (SHA-256 hash chain + RBAC matrix), Administration, Settings.
3. **Enterprise Customer Portal** (10 views): Overview, Available Services, My Requests, Active Engagements, Evidence & Documents, Approvals, Deliverables (Markdown export, print, Accept / Request Clarification), Reports, Team, Settings.

## 4. Non-Functional & Honesty Requirements
- Zero silent fallback to third-party LLMs; direct Nebius Token Factory inference only.
- Explicit separation between `Live API` and `Simulated demo` execution everywhere.
- No unverified compliance certification claims (no claimed SOC 2 / ISO / HIPAA badge).
- Estimated economics explicitly labeled as operational derivations, not confirmed accounting.
