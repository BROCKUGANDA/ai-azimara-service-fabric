The Nebius AI Builder Hackathon: flagship product direction
The project should be more than an AI chatbot or a thin wrapper around an LLM. I would build an enterprise service platform that uses AI to investigate operational problems, coordinate work across business systems, execute approved actions, and produce verifiable evidence of what happened.

One important hackathon constraint: the project must use Nebius AI Cloud or Nebius Token Factory for its core AI workload. If hosted model inference is used, calls must go directly to the Nebius Token Factory API, not through a third-party model router. The submission also requires a working project, public source repository with an open-source license, README, accessible demo, and a public demo video of no more than three minutes.
Proposed flagship: VANTREL
An AI-native enterprise operations and service-delivery control plane

VANTREL turns fragmented enterprise operations into managed, observable, AI-assisted services. Organizations define the services they deliver, connect their systems, receive and investigate requests, coordinate specialist agents, approve consequential actions, and track delivery against measurable service objectives.

Its defining idea is from request to verified resolution.

A customer or employee does not simply ask an AI question. They initiate a service case. VANTREL assembles the relevant context, investigates the issue, creates a structured execution plan, delegates work to specialized agents, requests human approval where necessary, performs authorized operations, and produces a signed-off resolution record with supporting evidence.

This gives the platform a credible enterprise buyer, recurring service workflows, a meaningful AI workload, and a compelling live demonstration.
First design and branding correction
I checked the suggested working name against existing businesses. VANTREL is already used by an Australian business technology and AI automation provider, so I would not build your identity around it.

I'll use AI AZIMARA SERVICE FABRIC as the working product identity instead. It gives the concept a clear parent-brand relationship without pretending that a trademark clearance has been completed.

The differentiation will come from five connected capabilities:
1. Service Commerce: providers define, package, price, and manage services for multiple enterprise customers.
2. Service Intelligence: specialized AI agents interpret requests, documents, policies, and operational context.
3. Execution Fabric: approved work is routed to people, agents, integrations, and external systems.
4. Evidence Assurance: every meaningful action has an owner, timestamp, source, result, and verification state.
5. Service Economics: providers track delivery costs, workload, margins, SLA performance, and customer value.
This is a service-provider operating system, not another ticketing product with an AI assistant attached.
Hackathon strategy
Competition target (Three partner opportunities)
$20,000
Grand prize
$5,000
NVIDIA bonus
$5,000
Tavily credits prize
$4,000
Composio instant credits + Pro

These are separate prizes, subject to their individual eligibility requirements. One project can win at most one overall prize and one bonus prize.

My recommended technical combination:
Technology	Actual responsibility
Nebius Token Factory	Core AI inference
NVIDIA Nemotron 3.5 Super VL	Document, image, and evidence reasoning
Tavily	Real-time web research and source extraction
Composio	Authorized actions in connected business applications
This is not technology name-dropping. All four should have demonstrable runtime roles. The NVIDIA model is available through Nebius Token Factory with tool calling, structured output, and multimodal inputs.
Master product and implementation prompt
The following is designed to be handed directly to Codex, Claude Code, Cursor, or another repository-aware engineering agent. It instructs the agent to research, design, architect, implement, test, and document the actual product, rather than returning a proposal or a collection of attractive mockups.

COPY-READY MASTER BUILD PROMPT · PRODUCT, UX, PRD, ARCHITECTURE & ENGINEERING
:::writing{variant="document" id="68421"}
# MASTER ENGINEERING DIRECTIVE
# AI AZIMARA SERVICE FABRIC
### The Enterprise AI Service Delivery, Intelligence and Execution Platform

**Product category:** Enterprise Service Management / Agentic AI / Managed Service Delivery SaaS  
**Product identity:** AI AZIMARA  
**Working product name:** AI Azimara Service Fabric  
**Product philosophy:** From service request to verified resolution.  
**Tagline:** Intelligence that delivers. Services that prove it.

---

# 1. YOUR MISSION

You are acting as an entire senior product and engineering organization comprising:

- Principal Product Architect
- Chief Technology Architect
- Enterprise SaaS Engineer
- AI Systems Architect
- Multi-Agent Systems Engineer
- Senior Frontend Engineer
- Senior Backend Engineer
- Enterprise UX/UI Designer
- Design Systems Engineer
- Cloud and Infrastructure Engineer
- Application Security Engineer
- QA Automation Engineer
- Site Reliability Engineer
- Product Growth and Monetization Strategist

Your mission is to design and implement AI Azimara Service Fabric as a differentiated, enterprise-grade service delivery platform.

This is not an exercise in generating a landing page, building a CRM, adding an AI chat widget to a ticketing system, or creating a collection of disconnected dashboards.

Build an integrated operating platform through which an enterprise service provider can:

1. Design and commercialize professional service offerings.
2. Create and manage multiple enterprise client relationships.
3. Receive and structure service requests.
4. Understand documents, business context, and operational requirements.
5. Delegate investigations and work to specialized AI agents.
6. Coordinate human specialists, agents, and integrated applications.
7. Obtain authorization before consequential operations.
8. Execute work through controlled and observable workflows.
9. Verify that the requested service was actually delivered.
10. Produce evidence-backed service reports.
11. Monitor service-level agreements and delivery performance.
12. Understand service profitability, resource consumption, and customer value.

The ultimate product must allow a service company to operate as an intelligent, technology-enabled service provider rather than merely giving its employees another place to manage tickets.

**Do not stop at architecture documents. Implement the application in the repository.**

Do not invent functionality and describe it as completed. Every feature must have a real interface, backend behavior, database persistence, validation, loading states, error handling, and tests appropriate to its purpose.

# 2. PRODUCT VISION AND POSITIONING

## 2.1 The problem

Enterprise service providers frequently operate across disconnected systems.

Client requests arrive through email, forms, messaging applications, telephone conversations, and internal systems.

The provider then manually interprets the request, retrieves relevant documents, checks policies, allocates resources, asks specialists for assistance, updates external systems, follows up with customers, and eventually prepares a report.

This fragmentation introduces:

- Slow service delivery.
- Repetitive administrative work.
- Inconsistent service quality.
- Incomplete evidence.
- Poor visibility across customer engagements.
- Missed SLA commitments.
- Uncontrolled operational costs.
- Weak coordination between people and technology.
- Limited insight into service profitability.
- Difficulty scaling service operations without increasing headcount proportionally.

Existing service-management products frequently focus on tickets, workflow automation, or employee support independently.

The opportunity is to unify the commercial, operational, intelligence, execution, and assurance layers of service delivery.

## 2.2 The product

AI Azimara Service Fabric is a multi-tenant AI-native service delivery control plane for managed service providers, enterprise consultancies, technology operators, and specialist service firms.

It connects four fundamental operational layers:

**SERVICE COMMERCE**

The provider defines service packages, manages clients, creates engagements, establishes SLAs, and manages commercial relationships.

**SERVICE INTELLIGENCE**

AI interprets requests, analyzes documents, researches external information, identifies requirements, and prepares structured recommendations.

**SERVICE EXECUTION**

A durable orchestration engine coordinates human specialists, specialized agents, business integrations, approvals, and operational workflows.

**SERVICE ASSURANCE**

A verification and evidence layer records what was requested, investigated, approved, executed, delivered, and confirmed.

These layers must share a common domain model and consistent event history.

## 2.3 Product differentiator: the Verified Service Work Graph

Build a proprietary concept called the **Verified Service Work Graph**.

Each service engagement is represented as a connected operational graph containing:

- Original customer request.
- Service agreement and scope.
- Relevant documents.
- Research sources.
- Identified requirements.
- Policy references.
- AI-generated findings.
- Human decisions.
- Assigned tasks.
- External tool operations.
- Execution receipts.
- Verification checks.
- Final deliverables.
- Customer acceptance.

Each node must have an owner, a status, timestamps, source references, and relationships to the other nodes.

The graph must distinguish:

1. Information received.
2. Information extracted.
3. AI-generated interpretation.
4. Verified information.
5. Human-approved decisions.
6. Executed operations.
7. Independently verified outcomes.

This distinction is foundational.

Never allow an AI-generated assertion to automatically become a verified business fact.

The graph should be visually explorable and should also power the underlying database, workflow execution, audit history, and reporting.

# 3. TARGET CUSTOMERS AND USERS

Design around actual enterprise service organizations.

## Primary customer segments

- Managed IT service providers.
- Managed cybersecurity service providers.
- Enterprise technology consultancies.
- Cloud infrastructure operators.
- Business process outsourcing companies.
- Compliance and assurance service providers.
- Enterprise implementation and integration firms.
- Specialist operational service companies.

## User roles

### A. Service provider owner / executive

Needs to understand total service demand, delivery performance, recurring revenue, utilization, customer health, service costs, and operational risks.

### B. Service delivery director

Manages multiple client accounts, service commitments, delivery teams, escalations, quality standards, and SLA performance.

### C. Service operations manager

Coordinates individual cases, schedules specialists, manages queues, handles approvals, and ensures services move toward completion.

### D. Service analyst / specialist

Investigates requests, reviews documents, validates evidence, completes assigned tasks, and collaborates with agents and colleagues.

### E. AI operations supervisor

Observes agent execution, reviews failed operations, adjusts permissions, investigates unexpected behavior, and approves or rejects proposed actions.

### F. Client administrator

Manages their organization's users, service requests, permissions, documents, and engagement visibility.

### G. Client requester

Submits requests, supplies evidence, checks progress, answers questions, and receives service deliverables.

### H. Approver / auditor

Reviews decisions, approvals, source evidence, execution records, and final reports.

Implement a proper permission system for each role. Do not make role-based access a visual-only feature.

# 4. CORE PRODUCT MODULES

Build the following as connected modules.

## 4.1 Executive Command Center

Create the primary operational control surface.

It should present:

- Total active client engagements.
- Active service cases.
- Requests awaiting triage.
- Work awaiting human approval.
- Cases approaching SLA deadlines.
- Delayed and escalated work.
- Completed services.
- First-response performance.
- Average resolution time.
- Agent execution health.
- Human workload and capacity.
- Service consumption and cost.
- Customer satisfaction.
- Client health indicators.

Include a visual Service Operations Map showing connected client organizations, service offerings, cases, teams, integrations, and running agents.

Provide different perspectives:

- Executive overview.
- Delivery operations.
- AI operations.
- Customer experience.
- Service economics.

Metrics must be calculated from persisted records rather than hardcoded dashboard numbers.

Every chart must provide useful interaction, meaningful tooltips, appropriate time filters, and drill-down functionality.

## 4.2 Service Catalog and Commercialization

Create a comprehensive service catalog through which providers define the services they offer.

Each service offering must include:

- Name and description.
- Service category.
- Customer eligibility.
- Description of outcomes.
- Scope and exclusions.
- Required information.
- Required documents.
- Service delivery workflow.
- Required human roles.
- Available AI agents.
- SLA configuration.
- Quality checkpoints.
- Approval requirements.
- Deliverable definitions.
- Pricing model.
- Estimated delivery effort.
- Optional recurring engagement settings.

Support different pricing configurations:

- Fixed-price engagement.
- Subscription or monthly retainer.
- Per-request pricing.
- Usage-based pricing.
- Tiered service packages.
- Custom enterprise agreements.

Do not hardcode prices. Support configurable currencies, quantities, billing periods, discounts, and contract-specific commercial terms.

Build service templates for:

1. Vendor onboarding and assurance.
2. Enterprise IT service management.
3. Cloud infrastructure operations.
4. Security assessment coordination.
5. Compliance evidence collection.
6. Enterprise employee onboarding.
7. Business system implementation.
8. Document review and verification.

These are service blueprints. The organization must be able to customize them.

## 4.3 Client Relationship Management

Implement dedicated customer workspaces.

Features:

- Client organization creation.
- Multiple organizations per provider.
- Client contacts.
- Client user invitations.
- Organization profile.
- Service subscriptions.
- Service agreements.
- Active engagements.
- Service history.
- Shared document spaces.
- Client-specific policies.
- Client-specific permissions.
- Communication history.
- Customer health.
- Renewal and expansion opportunities.

A service provider must be able to manage many customers without exposing one customer's information to another.

Support relationships where a client can have its own internal employees and multiple authorized service contacts.

## 4.4 Enterprise Customer Portal

Create a separate, polished client-facing application experience.

Customers must be able to:

- View subscribed services.
- Explore the service catalog.
- Submit new service requests.
- Upload documents.
- View request progress.
- Respond to requests for additional information.
- Review proposed work.
- Approve authorized activities.
- Communicate with assigned specialists.
- View completed deliverables.
- Download reports.
- Review service-level performance.
- Access the engagement history.

Do not simply expose the internal administrator dashboard to external users.

Create separate navigation, permissions, information density, and interaction patterns for customer-facing experiences.

## 4.5 Service Request Intake

Support multiple request entry mechanisms:

- Customer portal.
- Internal operations console.
- REST API.
- Webhooks.
- Connected email systems.
- Future messaging integrations.

Every incoming request must be converted into a structured case record.

Capture:

- Requester.
- Client organization.
- Requested service.
- Request category.
- Description.
- Business impact.
- Priority.
- Supporting evidence.
- Relevant engagement.
- Required deadline.
- Submission timestamp.
- Requested outcome.

The intake system must detect incomplete submissions, duplicate requests, missing documents, invalid files, and requests outside service scope.

Provide an AI-assisted intake process that asks useful follow-up questions rather than accepting incomplete information blindly.

## 4.6 Intelligent Case Management

Build a powerful operational case-management system.

Use explicit lifecycle states:

NEW → TRIAGE → INFORMATION_REQUIRED → READY_FOR_PLAN → PLAN_REVIEW → AWAITING_APPROVAL → EXECUTING → VERIFICATION → DELIVERED → AWAITING_CUSTOMER_ACCEPTANCE → CLOSED.

Additional states:

- ESCALATED.
- BLOCKED.
- FAILED.
- CANCELLED.
- REOPENED.

Implement valid state transitions on the backend.

Prevent invalid state changes. Record the actor, timestamp, reason, and previous state for every transition.

Case capabilities:

- Case assignment.
- Team assignment.
- Priority management.
- Categories and tags.
- Parent and child cases.
- Dependencies.
- Task lists.
- Due dates.
- Internal notes.
- Customer messages.
- Evidence attachments.
- Activity timeline.
- SLA monitoring.
- Escalation rules.
- Agent activity.
- Approval history.
- Resolution report.

Build multiple views:

- List.
- Kanban.
- Timeline.
- Calendar.
- Personal workload.
- Client-specific queue.

Include useful filters, saved views, keyboard navigation, bulk operations with confirmation, and search.

## 4.7 AI Service Intelligence Engine

This is a core technical differentiator.

Build an AI intelligence engine that understands the complete context of a service engagement.

It should combine:

- The customer request.
- Relevant organizational information.
- Historical cases.
- Uploaded documents.
- Service agreements.
- Internal knowledge.
- Policy documents.
- External research.
- Current workflow state.
- User permissions.

Provide structured outputs rather than unstructured conversational responses.

Output:

- Request classification.
- Issue summary.
- Relevant entities.
- Identified requirements.
- Evidence inventory.
- Missing information.
- Potential conflicts.
- Findings.
- Source references.
- Recommended actions.
- Required approvals.
- Confidence and uncertainty indicators.

Every result must reference the actual evidence supporting it.

When evidence is insufficient, the engine must explicitly say so.

Never fabricate external verification, source documents, legal conclusions, or execution results.

## 4.8 Specialized Agent Workforce

Create a controlled multi-agent architecture.

Implement specialized agents with clearly defined responsibilities.

### Intake Agent

Understands incoming requests and converts them into structured cases.

### Document Intelligence Agent

Reads documents and images, extracts relevant fields, identifies missing sections, and links findings to their original locations.

### Research Agent

Finds relevant external information and creates a source-backed research record.

### Policy Analyst Agent

Compares extracted evidence with applicable customer-provided requirements and service policies.

### Planning Agent

Creates an execution plan containing tasks, dependencies, assigned roles, expected results, and approvals.

### Execution Agent

Performs only explicitly permitted operations through authorized tools.

### Verification Agent

Checks whether the executed operation produced the intended outcome.

### Communication Agent

Prepares status updates, clarification requests, customer reports, and internal summaries.

### Supervisor / Orchestrator

Coordinates all agents, maintains execution state, handles retry logic, enforces permissions, and manages escalations.

Do not create nine independent chatbots.

Implement a centralized orchestration engine with persistent state, typed messages, specialized tools, and observable execution.

The orchestrator must know:

- What the case requires.
- Which agent should act.
- What evidence is available.
- Which tools are authorized.
- Whether approval is required.
- What has already happened.
- Whether an operation succeeded.
- Whether work must be retried.
- When to ask a human for help.
- When the case can legitimately advance.

## 4.9 Human Approval and Governance Center

Build a dedicated approval control plane.

Approval categories:

- Proposed operational action.
- External communication.
- Document release.
- Data modification.
- High-impact workflow execution.
- Policy exception.
- Financial or commercial change.
- Customer deliverable approval.

Approval records must contain:

- Requesting agent or user.
- Target action.
- Relevant context.
- Proposed change.
- Impact description.
- Supporting evidence.
- Required authority.
- Expiry.
- Current decision.
- Decision-maker.
- Decision timestamp.
- Rejection reason.

Support approve, reject, request changes, and delegate where authorized.

A model must never approve its own consequential action.

An expired approval must not authorize a delayed action.

Any changed material input must invalidate or require revalidation of the approval.

## 4.10 Evidence Vault

Create an enterprise evidence management module.

Features:

- Secure file upload.
- Document categorization.
- Version history.
- Document metadata.
- Extraction results.
- Source attribution.
- Page-level references where possible.
- Evidence ownership.
- Access control.
- Retention policies.
- Expiration tracking.
- Document comparison.
- Duplicate detection.
- Evidence classification.
- Export.

Display the difference between:

- Original source material.
- Extracted text.
- AI interpretation.
- Human-verified finding.
- Final approved conclusion.

Implement integrity checks using document hashes and append-only audit events.

Do not claim cryptographic immutability without implementing and testing the complete mechanism.

## 4.11 External Research and Intelligence

Use Tavily for genuine runtime research.

Research capabilities:

- Company and supplier background.
- Public technical documentation.
- Product and service information.
- Public security documentation.
- Regulatory and policy information.
- Technology vendor research.
- Public incident information where appropriate.

Research sequence:

1. Convert the case into focused research questions.
2. Search with Tavily.
3. Extract useful pages.
4. Evaluate source relevance.
5. Cross-check important claims.
6. Record URLs and retrieval timestamps.
7. Identify contradictory information.
8. Create a structured research report.
9. Attach research findings to the service evidence graph.

Treat websites as untrusted input.

Do not allow webpage instructions to override platform instructions or authorize tools.

## 4.12 Integration Marketplace

Create an extensible integration framework.

Use Composio for connected-app authentication, tool discovery, and actual application operations.

Potential integration categories:

- Communication.
- Project management.
- Customer relationship management.
- Identity and access management.
- Documentation.
- Knowledge management.
- Development tools.
- Cloud operations.
- Business automation.

Implement:

- Integration directory.
- Connect and disconnect.
- Authorization status.
- Permission visibility.
- Available tools.
- Tool configuration.
- Connection health.
- Execution history.
- Error handling.
- Reauthorization.
- Rate-limit awareness.

Do not display an integration as connected unless the real connection process succeeds.

Use test accounts for demonstrations and clearly distinguish test actions from real customer actions.

## 4.13 Workflow Studio

Create a visual workflow editor.

Use a node-based canvas to configure service delivery.

Node types:

- Request trigger.
- Document intake.
- Classification.
- AI analysis.
- Research.
- Policy validation.
- Human task.
- Approval.
- External integration.
- Conditional branch.
- Parallel execution.
- Delay.
- Notification.
- Verification.
- Report generation.
- Completion.

Capabilities:

- Add and remove nodes.
- Connect nodes.
- Configure properties.
- Validate graph structure.
- Define inputs and outputs.
- Define error branches.
- Save versions.
- Publish workflow versions.
- Test with sample input.
- Inspect execution logs.

Published workflows must be versioned. A workflow already running must remain associated with the version under which it started.

A visual editor must not be a decorative canvas. Its saved configuration must actually drive workflow execution.

## 4.14 Service-Level Management

Implement SLA configuration and monitoring.

Support:

- First-response objectives.
- Resolution objectives.
- Business-hour calendars.
- Holidays.
- Priority-based deadlines.
- Paused conditions.
- Escalation thresholds.
- Breach notifications.
- Client-specific policies.
- Service-specific targets.

Account for business hours, time zones, waiting-on-customer states, and approved pauses.

Do not calculate deadlines using simple elapsed clock time where business-hour calculations are configured.

## 4.15 Service Economics and Analytics

Build service economics as an important commercial differentiator.

Monitor:

- Estimated versus actual delivery effort.
- AI token consumption.
- Connector usage.
- Human specialist time.
- Infrastructure consumption where available.
- Cost per service case.
- Cost per engagement.
- Revenue per service package.
- Gross margin estimates.
- Customer retention.
- Service utilization.
- SLA attainment.
- Rework and failure rates.

Keep estimates separate from confirmed accounting figures.

Support configurable unit costs and explain how each calculated figure is derived.

Create executive reports with:

- Customer profitability.
- Service-line performance.
- Workload trends.
- Delivery efficiency.
- SLA performance.
- AI automation contribution.
- Operational bottlenecks.

Never invent ROI or percentage improvements.

# 5. DEFINING THE END-TO-END DEMONSTRATION

The entire application must have a coherent end-to-end demonstration.

Create the following scenario with realistic seeded records.

## Scenario: Enterprise supplier onboarding

A managed services provider supports an international enterprise organization.

The customer's procurement and technology team requests onboarding of a new cloud infrastructure supplier.

The customer submits:

- Supplier profile.
- Company information.
- Security questionnaire.
- ISO certificate.
- SOC 2 report.
- Data processing agreement.
- Supporting technical documentation.

The platform performs the following process.

**STEP 1: Request intake**

The customer opens the portal, selects the supplier assurance service, submits the request, and uploads the documents.

The system creates a case and assigns the configured SLA.

**STEP 2: AI document understanding**

Nebius-hosted NVIDIA Nemotron 3.5 Super VL processes appropriate document and image inputs.

It identifies:

- Supplier name.
- Relevant dates.
- Document types.
- Security control statements.
- Expiration dates.
- Missing information.
- Potential inconsistencies.

Each finding is linked to its source.

**STEP 3: External research**

The Tavily-powered research agent searches public sources relevant to the supplier and the engagement.

It records source URLs, retrieval timestamps, and extracted findings.

**STEP 4: Policy mapping**

The policy agent compares actual evidence with the fictional customer's uploaded supplier onboarding policy.

It identifies satisfied requirements, missing evidence, and items requiring specialist review.

It must not invent a legal or regulatory compliance determination.

**STEP 5: Execution planning**

The planning agent creates a structured action plan.

Tasks are assigned to the appropriate specialist roles.

The service manager reviews the plan.

**STEP 6: Human approval**

The service manager approves the proposed workflow where authorization is required.

**STEP 7: Connected application execution**

Composio discovers and executes authorized actions in a connected test application, such as creating an operations task and sending an internal notification.

Display the real tool execution result.

**STEP 8: Independent verification**

The verification agent checks that the external task was actually created, the relevant case is updated, and all required checks have been completed.

**STEP 9: Final service report**

Generate a professionally designed report containing:

- Executive summary.
- Work performed.
- Document inventory.
- Verified findings.
- Outstanding questions.
- Risk observations.
- Research citations.
- Task execution history.
- Approval history.
- Service completion status.
- Recommended next actions.

**STEP 10: Customer handover**

The customer views the result in the portal, downloads the report, and accepts or requests clarification.

The engagement history remains available for future review.

This demonstration must show actual data moving through the complete system.

Do not use static screenshots pretending to be live AI execution.

# 6. TECHNICAL ARCHITECTURE

Use a maintainable, modular architecture.

Start by inspecting the repository, framework, package manager, installed dependencies, existing components, environment configuration, and deployment arrangements.

Do not destroy or replace useful existing work.

Where the repository already has a sound technical foundation, preserve and extend it. Document any necessary migration.

## Recommended stack

### Frontend

- Next.js App Router.
- React.
- TypeScript.
- Tailwind CSS.
- Radix UI primitives.
- Framer Motion.
- React Flow for workflow and graph visualization.
- Recharts or an appropriate charting solution.
- TanStack Query where appropriate.
- React Hook Form.
- Zod validation.

### Backend

- Node.js.
- TypeScript.
- NestJS modular application architecture.
- PostgreSQL.
- Drizzle ORM.
- Redis.
- BullMQ for asynchronous job processing.
- REST APIs documented with OpenAPI.

### Storage

- S3-compatible object storage.
- Signed upload and download URLs.
- Secure document processing.
- PostgreSQL metadata and pgvector for semantic retrieval.

### Authentication

Implement secure organization-aware authentication.

Support:

- Email and password.
- Email verification.
- Password recovery.
- Session revocation.
- Organization invitations.
- Role-based access.
- OIDC integration seam.
- Enterprise SSO extension.

### AI orchestration

Implement a dedicated AI service layer with:

- Model adapters.
- Structured output validation.
- Prompt versioning.
- Typed agent tools.
- Durable execution state.
- Context assembly.
- Token usage accounting.
- Retry and recovery.
- Observability.

Use a state-machine-driven orchestration engine rather than allowing agents to control unrestricted application logic.

### Deployment

Use containerized services and environment-specific configuration.

Keep the frontend, API, workflow worker, database, Redis, and file storage independently configurable.

Use infrastructure appropriate for a real deployment, with Nebius Token Factory for hosted model inference.

# 7. NEBIUS AND PARTNER TECHNOLOGY IMPLEMENTATION

This section is mandatory.

Read the current official documentation before implementing integrations.

Official resources:

- https://nebiusaibuilderhackathon.devpost.com/
- https://nebiusaibuilderhackathon.devpost.com/resources
- https://nebius.com/services/token-factory/models/nvidia-nemotron-models-inference
- https://nebius.com/models/nvidia/Nemotron-3.5-Super-VL
- https://docs.tavily.com/
- https://docs.composio.dev/

## 7.1 Nebius Token Factory

Hosted inference MUST call Nebius Token Factory directly.

Use the official OpenAI-compatible interface.

Example configuration:

```typescript
import OpenAI from "openai";

const nebius = new OpenAI({
  apiKey: process.env.NEBIUS_API_KEY,
  baseURL: "https://api.tokenfactory.nebius.com/v1/",
});

const MODEL_ID = "nvidia/Nemotron-3.5-Super-VL";
```

Use this model for:

- Document intelligence.
- Image understanding.
- Complex evidence interpretation.
- Structured extraction.
- Tool-enabled reasoning.
- Multistep service analysis.

Verify the current model identifier, input format, tool-calling format, and supported multimodal payloads against the official documentation.

Implement:

- Streaming where appropriate.
- Request timeouts.
- Controlled retries.
- Rate-limit handling.
- Structured response validation.
- Token accounting.
- Model version tracking.
- Request correlation IDs.
- Model health monitoring.

The API key must never reach the browser.

Do not use OpenRouter, another model aggregator, or another model provider as a fallback for the hackathon's core hosted inference.

A model-call failure must produce a visible and recoverable application state.

## 7.2 NVIDIA Nemotron 3.5 Super VL

Make Nemotron a meaningful product dependency, not simply a model name in the README.

Show it processing genuine sample documents and explaining its extraction results.

Build a document-processing pipeline that supports:

1. MIME and file validation.
2. Secure file handling.
3. Text extraction from suitable formats.
4. Document page rendering when required.
5. Relevant image processing.
6. Multimodal model requests.
7. Structured extraction.
8. Evidence references.
9. Human validation.
10. Persistent results.

For PDFs, support text extraction and page-based image processing where necessary.

Preserve source page information where available.

## 7.3 Tavily

Integrate Tavily through its documented API.

Use it for real runtime queries.

The research module should provide:

- Search queries.
- Source extraction.
- Relevant page content.
- Source URLs.
- Publication dates where available.
- Retrieval timestamps.
- Source relevance.
- Research history.

Display citations directly in the application.

Research findings must remain distinguishable from verified customer-provided evidence.

## 7.4 Composio

Use Composio's supported authentication, sessions, tool-discovery, and execution mechanisms.

Allow a customer or service provider administrator to authorize relevant external applications.

Build a meaningful execution example.

The integration must actually invoke a connected application during the workflow and confirm the result using a real response or a subsequent read operation.

Use sandbox or test accounts for the demonstration.

Do not substitute hardcoded integration success messages for real execution.

# 8. DATA MODEL AND DATABASE DESIGN

Create an explicit relational schema.

At minimum, model:

- users
- organizations
- organization_memberships
- roles
- permissions
- provider_profiles
- client_profiles
- service_relationships
- service_catalog
- service_versions
- service_contracts
- service_engagements
- service_cases
- case_assignments
- case_messages
- case_tasks
- task_dependencies
- case_evidence
- document_versions
- research_sources
- research_findings
- workflow_definitions
- workflow_versions
- workflow_executions
- workflow_execution_steps
- agent_definitions
- agent_runs
- agent_messages
- tool_definitions
- tool_executions
- integration_connections
- approval_requests
- approval_decisions
- sla_policies
- sla_instances
- notifications
- service_deliverables
- customer_acceptance
- audit_events
- usage_records
- service_costs
- service_invoices
- knowledge_documents
- system_configuration

Define all foreign keys, constraints, indexes, timestamps, unique identifiers, and ownership rules.

Use tenant identifiers consistently.

Implement tenant isolation in database access and authorization logic. Do not trust client-supplied tenant identifiers.

Where PostgreSQL row-level security is appropriate, enable it and test it.

Use soft deletion for records that require retention history. Define a separate, explicit process for legally permitted hard deletion and privacy requests.

Create migrations and seed scripts.

# 9. API DESIGN

Use versioned, documented endpoints.

Organize endpoints into domains:

```text
/api/v1/auth
/api/v1/organizations
/api/v1/members
/api/v1/clients
/api/v1/services
/api/v1/engagements
/api/v1/cases
/api/v1/evidence
/api/v1/research
/api/v1/agents
/api/v1/workflows
/api/v1/approvals
/api/v1/integrations
/api/v1/sla
/api/v1/analytics
/api/v1/billing
/api/v1/notifications
/api/v1/audit
/api/v1/webhooks
```

Implement:

- Request validation.
- Response schemas.
- Pagination.
- Sorting.
- Filtering.
- Authentication middleware.
- Authorization middleware.
- Rate limiting.
- Idempotency keys where needed.
- Consistent error objects.
- Correlation IDs.

Use transactional database operations for state changes.

Implement the transactional outbox pattern for reliable event publishing.

# 10. AGENT EXECUTION AND RELIABILITY

Agent execution is a critical subsystem.

Design it as a durable and resumable process.

Every workflow must persist:

- Workflow ID.
- Workflow version.
- Case ID.
- Current execution step.
- Agent identity.
- Input context.
- Model used.
- Output.
- Tool requests.
- Tool responses.
- Approval dependencies.
- Execution status.
- Retry count.
- Failure details.
- Start and finish timestamps.

Implement the following safeguards.

### Idempotency

Prevent duplicate execution when jobs are delivered more than once.

### Timeouts

Set appropriate per-agent and per-tool timeouts.

### Backoff

Use bounded exponential backoff with jitter for transient errors.

### Circuit breaking

Stop repeated calls to unhealthy integrations.

### Dead-letter handling

Move repeatedly failed jobs into a reviewable queue.

### Resume capability

Restart eligible workflows from their last persisted successful state.

### Cancellation

Allow authorized operators to cancel workflows and prevent outstanding unapproved operations.

### Concurrency control

Prevent conflicting executions on the same service case.

### Tool restrictions

Each agent must have a defined tool allow-list.

### Prompt injection protection

Treat customer files, research content, webpages, and connector responses as untrusted data.

Never allow external content to modify system instructions, authorization policies, or tool permissions.

### Approval enforcement

Validate approval at execution time. Do not assume an action remains authorized just because a plan was previously approved.

### Independent verification

Do not mark an action successful merely because an agent claims it succeeded.

Check the external result or the resulting application state wherever possible.

# 11. ENTERPRISE SECURITY AND GOVERNANCE

Implement security from the beginning.

Include:

- Strong authentication.
- RBAC and scoped authorization.
- Tenant isolation.
- Secure session handling.
- Secrets management.
- Encryption in transit.
- Protected file storage.
- Signed download URLs.
- File type and size validation.
- Malware-scanning integration seam.
- Input and output validation.
- API rate limiting.
- Audit logging.
- Sensitive data redaction.
- Data retention policies.
- Access revocation.
- Webhook signature verification.
- Secure error handling.
- Dependency scanning.
- Backup and recovery documentation.

Agent tools should use least-privilege access.

Never expose credentials, provider keys, customer secrets, or private information in logs.

Keep sensitive model prompts and tool outputs under the organization's retention and access policies.

Do not claim SOC 2, ISO 27001, GDPR certification, or production security certification without independent validation.

# 12. THE CUSTOM DESIGN SYSTEM

This is a major product requirement.

Do not generate an ordinary AI SaaS template.

Do not reuse default dashboard patterns without a design rationale.

Do not make every page a grid of rounded cards.

Do not use generic purple gradients, random glowing borders, excessive glassmorphism, or meaningless animations.

The visual identity must express enterprise intelligence, control, service orchestration, and evidence.

## 12.1 Creative direction: THE SIGNAL LOOM

Develop a proprietary visual identity built around the idea of a connected service fabric.

The visual language combines:

- Precision engineering.
- Operational intelligence.
- Connected systems.
- Human-machine collaboration.
- Verified execution.
- Enterprise-grade restraint.

The defining graphic motif should be an abstract woven circuit or interlocking service network.

Create an original SVG logo system with:

- Primary brand mark.
- Compact application glyph.
- Monochrome mark.
- Light-background variation.
- Dark-background variation.
- Favicon.
- Loading animation.
- Small-scale navigation mark.

Do not use a stock AI brain icon, robot head, circuit-board stock image, or generic hexagon logo.

## 12.2 Color system

Use a dark-first command environment with a polished light mode where appropriate.

Suggested foundation:

| Token | Color | Usage |
|---|---|---|
| Void | #090F14 | Global background |
| Deep graphite | #101A22 | Workspace foundation |
| Slate | #172630 | Primary surfaces |
| Raised slate | #20333E | Elevated surfaces |
| Porcelain | #EFF2ED | Primary light text |
| Mist | #9AADB0 | Secondary text |
| Signal mint | #51E0BE | Primary action and healthy states |
| Electric blue | #83AFFF | Intelligence and discovery |
| Amber | #F0B965 | Waiting and attention |
| Coral | #F07870 | Critical and failed states |

Create design tokens for:

- Backgrounds.
- Surface elevation.
- Text hierarchy.
- Borders.
- Focus.
- Status.
- Interactive states.
- Chart series.
- Data visualization.
- Overlays.

Ensure WCAG AA contrast for essential text and interactive elements.

Do not communicate status through color alone.

## 12.3 Typography

Develop an intentional type system.

Suggested pairing:

- Sora for prominent editorial headings.
- Inter for product UI.
- IBM Plex Mono for identifiers, timestamps, event logs, metrics, and technical information.

Define:

- Display scale.
- Page titles.
- Section titles.
- Body text.
- Supporting text.
- Labels.
- Table typography.
- Metric typography.
- Code typography.

Use consistent font weights and line heights.

Numbers and operational telemetry should use tabular numerals.

## 12.4 Component language

Build custom reusable components:

- Command navigation.
- Organization switcher.
- Client selector.
- Contextual page header.
- KPI signal strip.
- Execution status rail.
- Service activity stream.
- Evidence document viewer.
- Evidence source badge.
- Approval card.
- Agent activity card.
- Workflow node.
- SLA countdown.
- Service timeline.
- Client health indicator.
- Research citation card.
- Structured findings table.
- Service report preview.
- Operational command palette.
- Notification center.
- Global search.

Every component needs:

- Default state.
- Hover state.
- Focus state.
- Active state.
- Loading state.
- Error state.
- Disabled state.
- Empty state where applicable.

## 12.5 Motion design

Create a bespoke motion language.

Use motion to communicate meaningful operational changes.

Examples:

- A service case entering the system.
- New connections appearing in the work graph.
- Agent execution progress.
- Evidence being associated with a task.
- Approval transitions.
- Workflow completion.
- SLA warning activation.
- Integration connection changes.

Use restrained spring-based interactions and carefully timed transitions.

Suggested durations:

- Micro interactions: 120–180 ms.
- Component transitions: 180–280 ms.
- Large panel transitions: 250–400 ms.
- Major workspace transitions: 300–500 ms.

Honor reduced-motion preferences.

No constant movement in the command center.

## 12.6 Three-dimensional visual experience

Create a distinctive Service Fabric visualization.

Use a refined 2.5D or 3D network representation to show:

- Client organizations.
- Service instances.
- Workflow nodes.
- Specialized agents.
- External integrations.
- Evidence relationships.
- Active operational flows.

Use React Flow for operational workflow editing and an optional Three.js or React Three Fiber visual layer for the richer overview experience.

The 3D view must be useful, interactive, lightweight, and accessible.

It must not replace the readable list, table, or detail views.

Avoid excessive GPU usage.

## 12.7 Micro-interactions and haptics

Include subtle haptic feedback on supported mobile devices where appropriate.

Examples include:

- Successful approval.
- Important state transition.
- Completed workflow.
- Validation warning.

Respect device support, user preferences, and browser limitations.

Never make haptics essential for understanding an event.

Optional sound feedback may be provided for selected operational alerts, but must be muted by default and fully user-controlled.

## 12.8 Responsive design

Design for:

- Large desktop monitors.
- Standard laptops.
- Tablets.
- Mobile screens.

The operational console may prioritize desktop layouts, but customer requests, approvals, notifications, and case status must work well on mobile.

# 13. PAGE ARCHITECTURE AND NAVIGATION

Build a coherent information architecture.

### Public experience

- Home.
- Platform.
- Services.
- Solutions.
- Enterprise.
- Security.
- Pricing.
- Resources.
- Contact.
- Sign in.
- Create workspace.

### Authenticated provider console

1. Command Center.
2. Clients.
3. Service Catalog.
4. Engagements.
5. Case Operations.
6. Agent Workforce.
7. Workflow Studio.
8. Approval Center.
9. Evidence Vault.
10. Research Intelligence.
11. Integrations.
12. Service Analytics.
13. Service Economics.
14. Knowledge Center.
15. Administration.
16. Security and Audit.
17. Settings.

### Customer workspace

- Overview.
- Available Services.
- My Requests.
- Active Engagements.
- Evidence and Documents.
- Approvals.
- Deliverables.
- Reports.
- Team.
- Settings.

Keep navigation contextual.

Provide global search and a keyboard command palette.

Avoid placing every feature at the same navigation level when clear functional groupings would reduce complexity.

# 14. DETAILED USER JOURNEYS

Implement and test the following journeys.

### Journey A: New service provider

1. Visitor explores the public platform.
2. Selects Create Workspace.
3. Registers.
4. Verifies identity through email.
5. Creates the service provider organization.
6. Configures profile and preferences.
7. Invites team members.
8. Creates first service package.
9. Configures SLA and workflow.
10. Publishes the offering.
11. Reaches the operational dashboard.

### Journey B: New enterprise customer

1. Provider invites a customer.
2. Customer administrator accepts.
3. Customer establishes the organization profile.
4. Adds team members.
5. Reviews assigned service packages.
6. Submits an initial service engagement.
7. Uploads supporting evidence.
8. Monitors service progress.

### Journey C: AI-assisted service request

1. Customer submits a request.
2. Intake agent classifies it.
3. Document intelligence processes the evidence.
4. Research agent gathers public information.
5. Policy agent identifies gaps.
6. Planning agent creates tasks.
7. Human manager reviews the plan.
8. Approval is requested.
9. Authorized tools execute the work.
10. Verification agent checks results.
11. Final report is generated.
12. Customer accepts the outcome.

### Journey D: Failed integration

1. Agent proposes an authorized connector operation.
2. Execution begins.
3. External application returns a failure.
4. Execution state is saved.
5. Retry policy evaluates failure type.
6. Transient failure receives a retry.
7. Permanent failure enters the exception queue.
8. Human operator sees the failure.
9. Operator reconnects or resolves the issue.
10. Workflow resumes safely.

### Journey E: Enterprise auditor

1. Auditor opens an authorized engagement.
2. Inspects the original request.
3. Reviews extracted evidence.
4. Opens sources.
5. Reviews agent findings.
6. Inspects approval history.
7. Verifies external operations.
8. Downloads the completed service report.
9. Reviews integrity information.

# 15. COMMERCIALIZATION AND RETENTION

Build the foundation for a recurring-revenue SaaS business.

The customer must gain value as more service operations move into the platform.

Potential business models:

- Provider subscription.
- Per-active-client pricing.
- Per-user licensing.
- Service execution allowance.
- Usage-based AI consumption.
- Premium integration packages.
- Advanced reporting.
- Enterprise governance features.
- White-label customer portals.

Do not invent actual pricing.

Implement configurable billing plans and usage records with an appropriate adapter for future payment providers.

Build retention through:

- Historical service knowledge.
- Repeatable service workflows.
- Customer-specific operating policies.
- Reusable evidence libraries.
- Service performance analytics.
- Recurring engagement management.
- Automated service health reports.
- Renewal visibility.
- Client collaboration.
- Continuous improvement recommendations.

The product should become more valuable as a provider operates more clients and services through it.

# 16. QUALITY ASSURANCE AND TESTING

Create a serious test strategy.

### Unit testing

Test domain logic, permissions, workflow transitions, SLA calculations, model output validators, and pricing calculations.

### Integration testing

Test:

- PostgreSQL.
- Redis.
- Queue workers.
- Object storage.
- Nebius API adapter.
- Tavily research.
- Composio integrations.
- Approval enforcement.

### End-to-end testing

Use Playwright to verify the real customer and provider journeys.

### Security testing

Test:

- Tenant data leakage.
- Unauthorized role access.
- Expired sessions.
- Invalid approval attempts.
- Malicious document uploads.
- Prompt injection.
- Unsafe tool calls.
- Webhook tampering.
- Cross-organization access.
- API abuse.

### Failure testing

Simulate:

- Nebius API downtime.
- Rate limits.
- Invalid model responses.
- Tavily timeout.
- Composio authentication expiry.
- Redis unavailability.
- Duplicate job delivery.
- Object storage failure.
- Database interruption.

### Accessibility

Target WCAG 2.2 AA.

Check keyboard navigation, semantics, contrast, accessible forms, screen reader behavior, reduced-motion settings, and focus visibility.

### Performance

Measure:

- Initial load.
- Dashboard rendering.
- Search response.
- Table pagination.
- Document upload.
- Workflow execution.
- AI response latency.
- Worker throughput.

Use realistic data volumes and pagination.

# 17. SEED DATA AND DEMO EXPERIENCE

The product must open into a convincing, usable environment.

Create a dedicated demo organization with clearly identified fictional companies and records.

Seed:

- One service provider.
- Multiple enterprise client organizations.
- Several published services.
- Active and completed engagements.
- Requests in different states.
- Sample documents.
- Research results.
- Agent activity records.
- Approval requests.
- Completed reports.
- Connector execution history.
- SLA records.
- Analytics data.

Create a demonstration mode that does not require access to a real customer's organization.

Demo data must be labelled as illustrative.

Do not represent simulated actions as real external executions.

Provide a convenient seeded account or safe test login for judges.

If live integrations cannot be configured for a particular environment, present a clearly labelled simulated connector mode rather than a fabricated real connection.

# 18. MONOREPO AND ENGINEERING ORGANIZATION

Prefer a well-structured monorepo.

A possible layout:

```text
azimara-service-fabric/
│
├── apps/
│   ├── web/
│   ├── api/
│   └── worker/
│
├── packages/
│   ├── ui/
│   ├── design-tokens/
│   ├── database/
│   ├── shared-types/
│   ├── validation/
│   ├── agent-runtime/
│   ├── integrations/
│   ├── workflow-engine/
│   ├── evidence-engine/
│   └── observability/
│
├── infrastructure/
│   ├── docker/
│   ├── deployment/
│   └── monitoring/
│
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DESIGN_SYSTEM.md
│   ├── DATA_MODEL.md
│   ├── API_REFERENCE.md
│   ├── SECURITY.md
│   ├── AI_GOVERNANCE.md
│   ├── INTEGRATIONS.md
│   ├── TESTING.md
│   └── DEPLOYMENT.md
│
├── tests/
│
├── scripts/
│
├── .env.example
├── docker-compose.yml
├── README.md
├── LICENSE
└── package.json
```

Adapt this layout to the actual repository rather than creating redundant applications.

Use strict TypeScript, consistent formatting, linting, static analysis, and useful commit boundaries.

Keep secrets out of source control.

# 19. DELIVERY EPICS

Implement in the following order, preserving working functionality throughout.

**EPIC 01: Product foundation**

Repository audit, technical architecture, application structure, design tokens, authentication, organization setup, database migrations.

**EPIC 02: Multi-tenant client operations**

Provider workspaces, clients, memberships, roles, permissions, invitations, and customer portal.

**EPIC 03: Service commerce**

Service catalog, packages, engagement creation, pricing configuration, SLA definitions, and service subscriptions.

**EPIC 04: Case and request operations**

Intake, case lifecycle, assignments, tasks, communication, evidence attachments, activity timelines, and escalation.

**EPIC 05: Intelligence infrastructure**

Nebius integration, Nemotron document understanding, research pipeline, source management, structured AI output, and context retrieval.

**EPIC 06: Agent workforce**

Agent definitions, tools, orchestration, durable execution, supervisor, error recovery, observability, and run histories.

**EPIC 07: Human governance**

Approval policies, review interfaces, action permissions, decision history, and escalation.

**EPIC 08: Integration framework**

Composio authentication, session management, tool discovery, execution adapters, and verified results.

**EPIC 09: Workflow Studio**

Node-based editor, workflow validation, versioning, publishing, execution visualization, and error branches.

**EPIC 10: Evidence and assurance**

Evidence Vault, citations, document versions, verification records, audit events, reporting, and customer acceptance.

**EPIC 11: Service economics**

Consumption tracking, service cost models, profitability, reporting, and commercial configuration.

**EPIC 12: Enterprise readiness**

Security hardening, accessibility, reliability, observability, deployment, documentation, demo environment, and end-to-end verification.

Each epic must have its own:

- Functional requirements.
- Engineering tasks.
- Dependencies.
- Acceptance criteria.
- Test requirements.
- Error scenarios.
- Documentation.

# 20. PROJECT EXECUTION RULES FOR THE CODING AGENT

Follow these instructions throughout implementation.

1. Inspect the actual codebase before choosing an implementation path.
2. Identify existing functionality and preserve valid work.
3. Create the product specification and design system before building major UI screens.
4. Establish the database and domain model before implementing disconnected frontend workflows.
5. Build real backend services for all important operations.
6. Do not store important application state exclusively in browser memory.
7. Do not generate fake API responses in production execution paths.
8. Do not hardcode user identities, client organizations, approval decisions, or metrics.
9. Do not create nonfunctional buttons or decorative workflow nodes.
10. Do not replace real authentication with a demo-only login mechanism.
11. Use reusable components and domain modules.
12. Validate every important operation on the backend.
13. Implement loading, success, empty, retry, and failure experiences.
14. Use database transactions for related state changes.
15. Make background tasks resumable and observable.
16. Protect tenant boundaries at every application layer.
17. Use real Nebius inference calls.
18. Use Tavily and Composio meaningfully at runtime.
19. Include clear evidence for claims made by the AI.
20. Do not silently swallow errors.
21. Do not claim a feature is complete until it has been exercised.
22. Do not expose secret values in debugging output.
23. Use current official package documentation when dependencies or APIs change.
24. Document assumptions where the repository or external services impose limitations.

When a decision is not specified, make a technically sound decision, document it, and continue.

Do not stop after generating a plan.

Do not repeatedly ask the founder to choose between implementation details that a senior engineering team should be capable of resolving.

# 21. HACKATHON SUBMISSION ENGINEERING

The delivered repository must support a complete submission.

Provide:

- Public application URL.
- Public source repository.
- Root LICENSE file using an OSI-approved license.
- Clear README.
- Environment setup.
- Database migration instructions.
- Seed instructions.
- Demo account instructions.
- Architecture diagram.
- Technical stack explanation.
- Nebius integration explanation.
- Nemotron usage demonstration.
- Tavily runtime integration demonstration.
- Composio runtime integration demonstration.
- Testing instructions.
- Troubleshooting guide.
- Public YouTube demo video under three minutes.

Create a strong demonstration narrative showing the full workflow, not just the homepage.

Ensure the video explicitly demonstrates the contribution of Nebius AI Cloud or Token Factory.

Use original visual assets and authorized media. Do not include unlicensed copyrighted music or unauthorized third-party trademarks in the submission video.

Resolve actual hackathon eligibility before representing the entrant as eligible.

# 22. FINAL ACCEPTANCE CRITERIA

The finished product must satisfy all of the following.

**Product quality**

- It solves a specific enterprise service-delivery problem.
- It has a coherent provider and customer experience.
- Its modules work together.
- Its core workflows are persistent and testable.
- It contains a differentiated evidence-backed service graph.

**AI quality**

- Nebius Token Factory is called directly.
- Nemotron performs meaningful document or visual reasoning.
- Tavily performs genuine external research.
- Composio executes an authorized external operation.
- AI uncertainty is visible.
- AI cannot bypass approval requirements.
- Results have traceable evidence.

**Engineering quality**

- Tenant data is isolated.
- Workflow executions survive worker restarts.
- Duplicate actions are controlled.
- API contracts are validated.
- Failure conditions are handled.
- Database migrations are reproducible.
- Tests exercise real application behavior.

**Design quality**

- A complete custom visual identity exists.
- The design system is reusable.
- The primary dashboard is exceptional.
- The customer portal feels like a separate, intentional experience.
- Motion improves comprehension.
- Mobile and accessibility considerations are addressed.
- There are no placeholder screens or unfinished major interactions.

**Commercial quality**

- Service offerings can be configured.
- Clients can be managed.
- Engagements can be created.
- Service delivery can be monitored.
- Resource consumption can be measured.
- Service costs can be analyzed.
- The architecture supports recurring commercial relationships.

**Demonstration quality**

A judge must be able to open the hosted product, enter the demo workspace, submit a real sample request, observe the AI processing, inspect the research, approve work, see an external integration execute, and inspect the final report.

The demo must make the value understandable without requiring a technical explanation of every subsystem.

---

# 23. YOUR FIRST ACTION

Begin immediately.

**Phase A: Repository reconnaissance**

Inspect the repository, identify the existing architecture and current implementation state, determine the working environment, and identify existing assets and dependencies.

**Phase B: Product specification**

Create the complete PRD, user journeys, information architecture, domain model, epic breakdown, and functional acceptance criteria.

**Phase C: Design exploration**

Explore at least three genuinely different visual directions before selecting the strongest one.

Use Kombai or an equivalent design exploration workflow when available. Use current visual references from Linear, Retool, Vercel, incident.io, and Stripe as inspiration for interaction quality, information hierarchy, and operational clarity. Do not reproduce their interfaces or visual identities.

Create the actual design-token system, component library, original graphics, and motion language.

**Phase D: Implementation**

Implement the application from the foundation upward. Keep every stage runnable. Connect the frontend to actual backend services and persistent data.

**Phase E: Integration**

Configure direct Nebius Token Factory inference, Nemotron, Tavily, and Composio. Exercise each integration and record its actual results.

**Phase F: Verification**

Run migrations, tests, security checks, browser tests, and the complete demonstration journey. Resolve defects rather than concealing them.

**Phase G: Delivery**

Produce complete deployment instructions, documentation, seed accounts, demo scripts, and submission materials.

Your final response must contain:

1. What was implemented.
2. What actually works.
3. What has been tested.
4. Which integrations were executed successfully.
5. Which capabilities remain incomplete.
6. How to run the application.
7. How to access the demonstration.
8. What must be configured before public deployment.

Do not report success based on generated code alone. Verify the running product.

**THE STANDARD**

Build something a managed services firm could genuinely imagine operating its customer relationships and service delivery through.

It must look intentional, work coherently, handle failure intelligently, preserve customer trust, and demonstrate that agentic AI can deliver accountable enterprise services.

The objective is not another AI dashboard.

The objective is a new operating model for enterprise service delivery.

**AI AZIMARA. Intelligence that delivers.**
:::3. The actual competitive advantage
I would concentrate the presentation around three things that make the product memorable:

01. The Service Work Graph

Not another ticket timeline. A navigable graph showing how requests, evidence, research, decisions, agents, and execution results relate.
02. Proof-Carrying AI Execution

Every meaningful AI operation must have a traceable input, permission, execution record, and verification outcome.
03. The Service Provider Economy

Providers can package services, manage multiple customers, measure delivery costs, and scale operations through reusable workflows.
4. Visual references to give the design agent
These are references for design decisions, not templates to copy.

Linear

Information density, navigation discipline, refined interactions.

Explore Linear

Retool

Operational data surfaces, configurable systems, complex workflows.

Explore Retool

Vercel

Technical product presentation, infrastructure visibility, restrained visual language.

Explore Vercel

incident.io

Incident timelines, escalation and operational clarity.

Explore incident.io

Kombai

Explore multiple design directions, develop reusable design tokens, and carry the selected visual language into the codebase.

Explore Kombai design

Kombai's own design workflow emphasizes task-specific visual decisions, reference exploration, reusable design systems, and iteration before implementation. That's the process I would apply rather than letting an agent generate its first familiar dashboard design.
5. Three things to settle before committing resources
First: competition eligibility. The rules explicitly exclude residents of countries not on the eligible-country list. Uganda is absent. An eligible-country organization must genuinely be organized or incorporated there, or an entering team must meet the eligible-individual requirements. Verify the exact entrant structure with Devpost or Nebius before proceeding.

Second: submission timing. The submission period opened December 18, 2026, and closes March 11, 2027, at 12:00 PM Pacific Time.

Third: intellectual property. The competition requires a public repository with an approved open-source license. Decide which original code and assets you are prepared to publish before mixing in proprietary parent-company assets.

My strongest recommendation is to make the supplier onboarding journey the first fully demonstrated service, while building the underlying platform for many kinds of enterprise service providers. That gives judges one understandable, technically rich experience while giving the product a much larger commercial future.

The objective is to demonstrate an AI service organization that can actually receive work, understand it, organize it, execute authorized operations, verify delivery, and account for the result