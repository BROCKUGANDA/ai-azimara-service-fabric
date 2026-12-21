-- AI Azimara Service Fabric — PostgreSQL 16 Reference Schema (Self-Hosted Deployment)
-- Note: The hosted AI Studio deployment uses Firebase Auth + Cloud Firestore (see firestore.rules).
-- Apply Row-Level Security (RLS) by binding `app.tenant_id` and `app.client_org_id` per transaction.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Core Identity & Tenancy (43 normalized tables)
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL DEFAULT 'USD',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  is_provider_role BOOLEAN NOT NULL
);

CREATE TABLE permissions (
  code TEXT PRIMARY KEY,
  description TEXT NOT NULL
);

CREATE TABLE role_permissions (
  role_code TEXT REFERENCES roles(code) ON DELETE CASCADE,
  permission_code TEXT REFERENCES permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);

CREATE TABLE client_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  industry TEXT NOT NULL,
  region TEXT NOT NULL,
  health TEXT NOT NULL DEFAULT 'healthy',
  renewal_date DATE,
  annual_contract_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE tenant_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_code TEXT NOT NULL REFERENCES roles(code),
  client_org_id UUID REFERENCES client_organizations(id),
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE team_members (
  team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (team_id, user_id)
);

CREATE TABLE client_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_org_id UUID NOT NULL REFERENCES client_organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  department TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE client_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_org_id UUID NOT NULL REFERENCES client_organizations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  version TEXT NOT NULL,
  requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Service Catalog, Pricing & Engagements
CREATE TABLE service_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL
);

CREATE TABLE workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  service_category TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE workflow_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  definition JSONB NOT NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workflow_id, version)
);

CREATE TABLE service_offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  category_id UUID REFERENCES service_categories(id),
  workflow_id UUID REFERENCES workflows(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  pricing_model TEXT NOT NULL,
  unit_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  published BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE service_pricing_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES service_offerings(id) ON DELETE CASCADE,
  min_units INT NOT NULL,
  max_units INT,
  multiplier NUMERIC(6,4) NOT NULL DEFAULT 1.0
);

CREATE TABLE sla_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  work_days INT[] NOT NULL DEFAULT '{1,2,3,4,5}',
  start_hour INT NOT NULL DEFAULT 8,
  end_hour INT NOT NULL DEFAULT 18,
  pause_statuses TEXT[] NOT NULL DEFAULT '{INFORMATION_REQUIRED,AWAITING_CUSTOMER_ACCEPTANCE}',
  targets JSONB NOT NULL
);

CREATE TABLE sla_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sla_policy_id UUID NOT NULL REFERENCES sla_policies(id) ON DELETE CASCADE,
  holiday_date DATE NOT NULL,
  label TEXT
);

CREATE TABLE engagements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_org_id UUID NOT NULL REFERENCES client_organizations(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES service_offerings(id),
  sla_policy_id UUID REFERENCES sla_policies(id),
  contract_ref TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  monthly_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL
);

-- 3. Case Lifecycle & Verified Service Work Graph
CREATE TABLE service_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_org_id UUID NOT NULL REFERENCES client_organizations(id) ON DELETE CASCADE,
  engagement_id UUID REFERENCES engagements(id),
  service_id UUID REFERENCES service_offerings(id),
  workflow_version_id UUID REFERENCES workflow_versions(id),
  case_number TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'NEW',
  priority TEXT NOT NULL DEFAULT 'medium',
  execution_mode TEXT NOT NULL DEFAULT 'simulated_demo',
  due_at TIMESTAMPTZ,
  sla_paused_minutes INT NOT NULL DEFAULT 0,
  specialist_hours_logged NUMERIC(8,2) NOT NULL DEFAULT 0,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (tenant_id, case_number)
);

CREATE TABLE case_transitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id UUID REFERENCES users(id),
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE case_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  assignee_id UUID REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending',
  depends_on_task_id UUID REFERENCES case_tasks(id),
  due_at TIMESTAMPTZ
);

CREATE TABLE case_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id),
  visibility TEXT NOT NULL CHECK (visibility IN ('internal', 'customer')),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE case_policy_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  requirement TEXT NOT NULL,
  policy_ref TEXT,
  status TEXT NOT NULL,
  source_ref TEXT,
  note TEXT
);

CREATE TABLE work_graph_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_org_id UUID NOT NULL REFERENCES client_organizations(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  node_type TEXT NOT NULL,
  epistemic_state TEXT NOT NULL,
  label TEXT NOT NULL,
  summary TEXT,
  owner_kind TEXT NOT NULL,
  source_ref TEXT,
  verified_by UUID REFERENCES users(id),
  verified_at TIMESTAMPTZ,
  position JSONB NOT NULL DEFAULT '{"x":0,"y":0}'::jsonb
);

CREATE TABLE work_graph_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  source_node_id UUID NOT NULL REFERENCES work_graph_nodes(id) ON DELETE CASCADE,
  target_node_id UUID NOT NULL REFERENCES work_graph_nodes(id) ON DELETE CASCADE,
  relation TEXT NOT NULL
);

-- 4. Evidence, Research & AI Agents
CREATE TABLE evidence_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_org_id UUID NOT NULL REFERENCES client_organizations(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  storage_key TEXT,
  epistemic_state TEXT NOT NULL DEFAULT 'INFORMATION_RECEIVED',
  classification TEXT NOT NULL DEFAULT 'confidential',
  retention_until DATE,
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE evidence_extractions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  evidence_id UUID NOT NULL REFERENCES evidence_artifacts(id) ON DELETE CASCADE,
  version INT NOT NULL DEFAULT 1,
  extracted_text TEXT,
  ai_interpretation TEXT,
  human_verified_finding TEXT,
  final_approved_conclusion TEXT,
  verified_by UUID REFERENCES users(id),
  verified_at TIMESTAMPTZ
);

CREATE TABLE evidence_injection_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_id UUID NOT NULL REFERENCES evidence_artifacts(id) ON DELETE CASCADE,
  matched_pattern TEXT NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE research_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'tavily',
  execution_mode TEXT NOT NULL,
  query_text TEXT NOT NULL,
  synthesized_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE research_citations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  research_query_id UUID NOT NULL REFERENCES research_queries(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  snippet TEXT,
  relevance_score NUMERIC(5,4),
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE agent_definitions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  model_id TEXT NOT NULL,
  tool_allow_list TEXT[] NOT NULL,
  max_retries INT NOT NULL DEFAULT 2,
  timeout_seconds INT NOT NULL DEFAULT 60
);

CREATE TABLE agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  agent_id TEXT NOT NULL REFERENCES agent_definitions(id),
  model_id TEXT NOT NULL,
  status TEXT NOT NULL,
  execution_mode TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  prompt_tokens INT NOT NULL DEFAULT 0,
  completion_tokens INT NOT NULL DEFAULT 0,
  latency_ms INT NOT NULL DEFAULT 0,
  structured_output JSONB,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

-- 5. Approvals, Integrations, Deliverables & Audit
CREATE TABLE approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_org_id UUID NOT NULL REFERENCES client_organizations(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  target_tool_slug TEXT,
  proposed_change TEXT NOT NULL,
  input_hash CHAR(64) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  expires_at TIMESTAMPTZ NOT NULL,
  decided_by UUID REFERENCES users(id),
  decided_at TIMESTAMPTZ,
  decision_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE integration_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'composio',
  toolkit_slug TEXT NOT NULL,
  connection_status TEXT NOT NULL DEFAULT 'not_connected',
  external_account_id TEXT,
  last_checked_at TIMESTAMPTZ
);

CREATE TABLE tool_execution_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  integration_id UUID REFERENCES integration_connections(id),
  approval_id UUID REFERENCES approvals(id),
  tool_slug TEXT NOT NULL,
  execution_mode TEXT NOT NULL,
  status TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  external_ref TEXT,
  response_summary TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE dead_letter_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  receipt_id UUID REFERENCES tool_execution_receipts(id),
  payload JSONB NOT NULL,
  error_detail TEXT NOT NULL,
  retry_count INT NOT NULL DEFAULT 0,
  resolved_at TIMESTAMPTZ
);

CREATE TABLE deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_org_id UUID NOT NULL REFERENCES client_organizations(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '1.0',
  status TEXT NOT NULL DEFAULT 'awaiting_acceptance',
  content JSONB NOT NULL,
  integrity_hash CHAR(64) NOT NULL,
  accepted_by UUID REFERENCES users(id),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE unit_cost_configs (
  tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  currency TEXT NOT NULL DEFAULT 'USD',
  nebius_input_per_1k NUMERIC(10,6) NOT NULL,
  nebius_output_per_1k NUMERIC(10,6) NOT NULL,
  tavily_query_cost NUMERIC(10,4) NOT NULL,
  composio_exec_cost NUMERIC(10,4) NOT NULL,
  specialist_hourly_rate NUMERIC(10,2) NOT NULL,
  infra_overhead_per_case NUMERIC(10,2) NOT NULL
);

CREATE TABLE knowledge_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  content TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE webhook_endpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_url TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  actor_id UUID,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  prev_hash CHAR(64) NOT NULL,
  entry_hash CHAR(64) NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_cases_tenant_client ON service_cases(tenant_id, client_org_id);
CREATE INDEX idx_cases_status ON service_cases(tenant_id, status);
CREATE INDEX idx_evidence_case ON evidence_artifacts(case_id);
CREATE INDEX idx_approvals_case_status ON approvals(case_id, status);
CREATE INDEX idx_audit_tenant_time ON audit_events(tenant_id, created_at);

-- Enable RLS on tenant-scoped operational tables (example policy pattern)
ALTER TABLE service_cases ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_cases ON service_cases
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- Harden every tenant-scoped table: bind app.tenant_id (and optionally app.client_org_id)
-- per transaction. Unset context denies all rows (fail closed).
DO $$
DECLARE
  t record;
  has_client_scope boolean;
BEGIN
  FOR t IN
    SELECT c.table_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public' AND c.column_name = 'tenant_id'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.table_name);
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = t.table_name AND c.column_name = 'client_org_id'
    ) INTO has_client_scope;
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON %I', t.table_name, t.table_name);
    IF has_client_scope THEN
      EXECUTE format(
        'CREATE POLICY tenant_isolation_%I ON %I USING (
           tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid
           AND (nullif(current_setting(''app.client_org_id'', true), '''') IS NULL
                OR client_org_id::text = current_setting(''app.client_org_id'', true))
         ) WITH CHECK (
           tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid
           AND (nullif(current_setting(''app.client_org_id'', true), '''') IS NULL
                OR client_org_id::text = current_setting(''app.client_org_id'', true))
         )',
        t.table_name, t.table_name
      );
    ELSE
      EXECUTE format(
        'CREATE POLICY tenant_isolation_%I ON %I USING (
           tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid
         ) WITH CHECK (
           tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid
         )',
        t.table_name, t.table_name
      );
    END IF;
  END LOOP;
END $$;
