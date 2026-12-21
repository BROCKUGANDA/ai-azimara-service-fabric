export type UserRole =
  | 'provider_owner'
  | 'delivery_director'
  | 'ops_manager'
  | 'analyst'
  | 'ai_supervisor'
  | 'client_admin'
  | 'client_requester'
  | 'auditor';

export type CaseStatus =
  | 'NEW'
  | 'TRIAGE'
  | 'INFORMATION_REQUIRED'
  | 'READY_FOR_PLAN'
  | 'PLAN_REVIEW'
  | 'AWAITING_APPROVAL'
  | 'EXECUTING'
  | 'VERIFICATION'
  | 'DELIVERED'
  | 'AWAITING_CUSTOMER_ACCEPTANCE'
  | 'CLOSED'
  | 'ESCALATED'
  | 'BLOCKED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REOPENED';

export type CasePriority = 'critical' | 'high' | 'medium' | 'low';

export type EpistemicState =
  | 'INFORMATION_RECEIVED'
  | 'INFORMATION_EXTRACTED'
  | 'AI_INTERPRETATION'
  | 'VERIFIED_INFORMATION'
  | 'HUMAN_APPROVED_DECISION'
  | 'EXECUTED_OPERATION'
  | 'INDEPENDENTLY_VERIFIED_OUTCOME';

export type WorkGraphNodeType =
  | 'request'
  | 'agreement'
  | 'document'
  | 'research_source'
  | 'requirement'
  | 'policy'
  | 'ai_finding'
  | 'human_decision'
  | 'task'
  | 'tool_operation'
  | 'execution_receipt'
  | 'verification_check'
  | 'deliverable'
  | 'customer_acceptance';

export type ExecutionMode = 'live' | 'simulated_demo';

export type PricingModel =
  | 'fixed_price'
  | 'monthly_retainer'
  | 'per_request'
  | 'usage_based'
  | 'tiered'
  | 'custom_enterprise';

export type AgentId =
  | 'supervisor'
  | 'intake'
  | 'document_intelligence'
  | 'research'
  | 'policy_analyst'
  | 'planning'
  | 'execution'
  | 'verification'
  | 'communication';

export type ApprovalCategory =
  | 'operational_action'
  | 'external_communication'
  | 'document_release'
  | 'data_modification'
  | 'high_impact_workflow'
  | 'policy_exception'
  | 'commercial_change'
  | 'deliverable_approval';

export type ApprovalStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'changes_requested'
  | 'expired'
  | 'invalidated';

export type WorkflowNodeKind =
  | 'request_trigger'
  | 'document_intake'
  | 'classification'
  | 'ai_analysis'
  | 'research'
  | 'policy_validation'
  | 'human_task'
  | 'approval'
  | 'external_integration'
  | 'conditional_branch'
  | 'parallel_execution'
  | 'delay'
  | 'notification'
  | 'verification'
  | 'report_generation'
  | 'completion';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  isDemo: boolean;
  currency: string;
  timezone: string;
  createdAt: string;
}

export interface WorkspaceMember {
  userId: string;
  displayName: string;
  role: UserRole;
  clientOrgId: string;
  status: 'active' | 'invited' | 'revoked';
  title?: string;
}

export interface ClientContact {
  name: string;
  role: string;
  department: string;
  isPrimary: boolean;
}

export interface ClientPolicy {
  id: string;
  title: string;
  version: string;
  requirements: string[];
  updatedAt: string;
}

export interface ClientOrg {
  id: string;
  name: string;
  industry: string;
  region: string;
  health: 'healthy' | 'attention' | 'at_risk';
  healthNote: string;
  renewalDate: string;
  annualContractValue: number;
  currency: string;
  subscribedServiceIds: string[];
  contacts: ClientContact[];
  policies: ClientPolicy[];
  activeUsersCount: number;
  isIllustrative?: boolean;
}

export interface ServiceOffering {
  id: string;
  name: string;
  category: string;
  description: string;
  outcomes: string[];
  scopeInclusions: string[];
  scopeExclusions: string[];
  requiredInfo: string[];
  requiredDocuments: string[];
  requiredRoles: UserRole[];
  agentIds: AgentId[];
  workflowId: string;
  slaFirstResponseMinutes: number;
  slaResolutionMinutes: number;
  approvalRequired: boolean;
  deliverables: string[];
  pricingModel: PricingModel;
  unitPrice: number;
  currency: string;
  billingPeriod: 'one_time' | 'monthly' | 'quarterly' | 'annual' | 'per_unit';
  discountPercent: number;
  estimatedHours: number;
  published: boolean;
  isTemplate?: boolean;
}

export interface ServiceEngagement {
  id: string;
  clientOrgId: string;
  serviceId: string;
  contractRef: string;
  title: string;
  status: 'active' | 'renewal_upcoming' | 'paused' | 'completed';
  startDate: string;
  endDate: string;
  monthlyValue: number;
  currency: string;
  slaPolicyId: string;
  slaAttainmentPercent: number;
  openCasesCount: number;
  completedCasesCount: number;
}

export interface CaseTransitionRecord {
  from: CaseStatus | null;
  to: CaseStatus;
  actorId: string;
  actorName: string;
  reason: string;
  timestamp: string;
}

export interface CaseTask {
  id: string;
  title: string;
  assigneeName: string;
  assigneeRole: UserRole;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  dueAt: string;
  dependsOnTaskId?: string;
}

export interface CaseMessage {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  visibility: 'internal' | 'customer';
  body: string;
  createdAt: string;
}

export interface PolicyCheckItem {
  id: string;
  requirement: string;
  policyRef: string;
  status: 'satisfied' | 'missing_evidence' | 'needs_specialist_review';
  sourceRef: string;
  note: string;
}

export interface ServiceCase {
  id: string;
  caseNumber: string;
  clientOrgId: string;
  engagementId: string;
  serviceId: string;
  workflowVersion: string;
  title: string;
  category: string;
  description: string;
  requestedOutcome: string;
  businessImpact: 'high' | 'medium' | 'low';
  priority: CasePriority;
  status: CaseStatus;
  intakeChannel: 'customer_portal' | 'internal_console' | 'rest_api' | 'webhook' | 'email';
  requesterName: string;
  assigneeName: string;
  teamName: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  dueAt: string;
  firstResponseDueAt: string;
  firstRespondedAt?: string;
  slaPausedMinutes: number;
  slaPolicyId: string;
  specialistHoursLogged: number;
  estimatedHours: number;
  executionMode: ExecutionMode;
  subjectEntity?: string;
  aiSummary?: string;
  confidenceNote?: string;
  missingInformation: string[];
  policyChecks: PolicyCheckItem[];
  tasks: CaseTask[];
  messages: CaseMessage[];
  transitions: CaseTransitionRecord[];
  customerSatisfaction?: number;
  isIllustrative?: boolean;
}

export interface WorkGraphNode {
  id: string;
  caseId: string;
  clientOrgId: string;
  nodeType: WorkGraphNodeType;
  epistemicState: EpistemicState;
  label: string;
  summary: string;
  owner: string;
  ownerKind: 'human' | 'agent' | 'system' | 'client';
  status: 'active' | 'verified' | 'pending' | 'flagged' | 'completed';
  sourceRef: string;
  confidence?: number;
  timestamp: string;
  verifiedBy?: string;
  verifiedAt?: string;
  position: { x: number; y: number };
  metadata?: Record<string, string | number | boolean>;
}

export interface WorkGraphEdge {
  id: string;
  caseId: string;
  clientOrgId: string;
  source: string;
  target: string;
  relation: string;
}

export interface EvidenceRecord {
  id: string;
  caseId: string;
  clientOrgId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category:
    | 'supplier_profile'
    | 'security_questionnaire'
    | 'iso_certificate'
    | 'soc2_report'
    | 'dpa'
    | 'technical_doc'
    | 'policy'
    | 'screenshot'
    | 'other';
  version: number;
  sha256: string;
  uploadedBy: string;
  uploadedAt: string;
  retentionUntil: string;
  expiresAt?: string;
  classification: 'confidential' | 'restricted' | 'internal' | 'public';
  epistemicState: EpistemicState;
  originalSnippet: string;
  extractedText: string;
  aiInterpretation: string;
  humanVerifiedFinding?: string;
  finalApprovedConclusion?: string;
  pageReferences: string[];
  executionMode: ExecutionMode;
  verifiedBy?: string;
  verifiedAt?: string;
  dataUrlPreview?: string;
}

export interface ResearchCitation {
  title: string;
  url: string;
  snippet: string;
  relevanceScore: number;
  publishedDate?: string;
  retrievedAt: string;
  contradictionFlag?: boolean;
}

export interface ResearchRecord {
  id: string;
  caseId: string;
  clientOrgId: string;
  query: string;
  provider: 'tavily';
  executionMode: ExecutionMode;
  synthesizedSummary: string;
  untrustedBoundaryNote: string;
  citations: ResearchCitation[];
  contradictions: string[];
  createdAt: string;
  createdBy: string;
}

export interface AgentRunRecord {
  id: string;
  caseId: string;
  agentId: AgentId;
  agentName: string;
  modelId: string;
  endpoint: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'retrying' | 'awaiting_approval' | 'dead_letter';
  executionMode: ExecutionMode;
  correlationId: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  retryCount: number;
  summary: string;
  structuredOutput: Record<string, unknown>;
  errorMessage?: string;
  startedAt: string;
  finishedAt?: string;
  workflowVersion: string;
}

export interface ApprovalRecord {
  id: string;
  caseId: string;
  clientOrgId: string;
  category: ApprovalCategory;
  title: string;
  requestedBy: string;
  requestedByKind: 'agent' | 'human';
  targetAction: string;
  targetToolkit?: string;
  targetToolSlug?: string;
  proposedChange: string;
  impactDescription: string;
  supportingEvidenceRefs: string[];
  requiredAuthority: UserRole[];
  inputHash: string;
  /** Exact material payload string whose SHA-256 equals inputHash. */
  serializedActionKey?: string;
  status: ApprovalStatus;
  createdAt: string;
  expiresAt: string;
  decidedBy?: string;
  decidedByRole?: UserRole;
  decidedAt?: string;
  decisionReason?: string;
  delegatedTo?: string;
  executedAt?: string;
  executionReceiptId?: string;
}

export interface WorkflowNodeDef {
  id: string;
  kind: WorkflowNodeKind;
  label: string;
  agentId?: AgentId;
  configSummary: string;
  retryPolicy?: string;
  requiresApproval?: boolean;
  position: { x: number; y: number };
}

export interface WorkflowEdgeDef {
  id: string;
  source: string;
  target: string;
  condition?: string;
  isErrorBranch?: boolean;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  serviceCategory: string;
  version: string;
  status: 'draft' | 'published' | 'archived';
  description: string;
  nodes: WorkflowNodeDef[];
  edges: WorkflowEdgeDef[];
  publishedAt?: string;
  updatedAt: string;
  activeRunsCount: number;
}

export interface ToolExecutionReceipt {
  id: string;
  caseId: string;
  integrationId: string;
  toolSlug: string;
  executionMode: ExecutionMode;
  status: 'succeeded' | 'failed' | 'retrying' | 'dead_letter' | 'verified';
  approvalId?: string;
  correlationId: string;
  requestSummary: string;
  responseSummary: string;
  externalRef?: string;
  verifiedAt?: string;
  retryCount: number;
  createdAt: string;
  errorDetail?: string;
}

export interface IntegrationConnection {
  id: string;
  name: string;
  toolkitSlug: string;
  category:
    | 'communication'
    | 'project_management'
    | 'crm'
    | 'iam'
    | 'documentation'
    | 'development'
    | 'cloud_ops';
  description: string;
  provider: 'composio';
  connectionStatus: 'connected' | 'not_connected' | 'error' | 'expired' | 'sandbox_simulated';
  authMode: 'oauth2' | 'api_key';
  scopes: string[];
  availableTools: { slug: string; name: string; description: string }[];
  rateLimitRemaining: number;
  rateLimitMax: number;
  lastCheckedAt: string;
  healthNote: string;
  executions: ToolExecutionReceipt[];
}

export interface DeliverableReport {
  id: string;
  caseId: string;
  clientOrgId: string;
  title: string;
  version: string;
  status: 'draft' | 'ready' | 'awaiting_acceptance' | 'accepted' | 'changes_requested';
  generatedAt: string;
  generatedBy: string;
  executionMode: ExecutionMode;
  executiveSummary: string;
  workPerformed: string[];
  verifiedFindings: string[];
  outstandingQuestions: string[];
  riskObservations: string[];
  recommendedNextActions: string[];
  documentCount: number;
  citationCount: number;
  approvalCount: number;
  integrityHash: string;
  acceptedBy?: string;
  acceptedAt?: string;
  customerFeedback?: string;
}

export interface AuditEventRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'system';
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  prevHash: string;
  entryHash: string;
  timestamp: string;
}

export interface SlaPolicy {
  id: string;
  name: string;
  timezone: string;
  workDays: number[]; // 1 = Mon ... 5 = Fri
  startHour: number; // 0-23
  endHour: number; // 1-24
  holidays: string[]; // YYYY-MM-DD
  pauseOnStatuses: CaseStatus[];
  firstResponseMinutes: Record<CasePriority, number>;
  resolutionMinutes: Record<CasePriority, number>;
  warningThresholdPercent: number;
}

export interface UnitCostConfig {
  currency: string;
  nebiusInputPer1kTokens: number;
  nebiusOutputPer1kTokens: number;
  tavilyQueryCost: number;
  composioExecutionCost: number;
  specialistHourlyRate: number;
  infraOverheadPerCase: number;
}

export interface KnowledgeDoc {
  id: string;
  title: string;
  category: string;
  updatedAt: string;
  summary: string;
  content: string;
}

export interface PartnerRuntimeStatus {
  nebiusConfigured: boolean;
  nebiusBaseUrl: string;
  nebiusModelId: string;
  tavilyConfigured: boolean;
  composioConfigured: boolean;
  firebaseConfigured: boolean;
}
