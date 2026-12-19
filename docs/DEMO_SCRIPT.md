# Hackathon Demo Script (2m 45s) — AI Azimara Service Fabric

**Target Scenario**: Meridian Global Logistics onboarding fictional supplier **NordGrid Cloud AG** (`CS-2026-041`), plus PagerDuty dead-letter recovery (`CS-2026-040`).

- **0:00 – 0:25 | Public Surface & Core Problem**
  - Open the AI Azimara landing page. Highlight the tagline (*"From service request to verified resolution"*) and the 4-partner runtime strip: **Nebius Token Factory** (direct `api.tokenfactory.nebius.com/v1/`), **NVIDIA Nemotron 3.5 Super VL**, **Tavily**, and **Composio**.
  - Click **Enter Demo Workspace**.

- **0:25 – 0:50 | Provider Command Center & Service Operations Loom**
  - Point out the live-calculated KPI strip and interactive 2.5D **Service Operations Loom** mapping Clients → Services → Cases → Agents → Integrations.
  - Hover over `CS-2026-041` to illuminate connected nodes, then click it to open the case.

- **0:50 – 1:25 | Verified Service Work Graph & Epistemic Safeguard**
  - Show the 10-step lifecycle rail and React Flow **Verified Service Work Graph** on `CS-2026-041`.
  - Select the amber `AI Interpretation (T3/7)` node.
  - Click **Test AI Self-Verify Guard** → show the domain safeguard blocking the agent from self-promoting to verified fact.
  - Click **Verify as Human Fact** → node promotes to `T4/7 Verified Information`.
  - Click **Run Live Nebius** briefly to show honest recoverable error handling when `NEBIUS_API_KEY` is unconfigured (never fake success), then switch back to Simulated Demo Mode.

- **1:25 – 1:55 | Hash-Locked Approval & Composio Execution**
  - Navigate to **Approval Center**. Show the SHA-256 `inputHash`, expiration date, and authority check.
  - Click **Approve** on the Jira onboarding tracker, then **Execute via Composio (Simulated)** → receipt is generated and verified by the independent Verification Agent.
  - Return to `CS-2026-041` and click **Generate Final Report**.

- **1:55 – 2:20 | Workflow Studio, Dead-Letter Recovery & Audit Chain**
  - Open **Workflow Studio** → insert a node, show live `DAG valid` indicator, click **Publish Version** (`v1.2` → `v1.3`; running cases remain pinned).
  - Open **Integrations** → recover the expired PagerDuty dead-letter receipt on `CS-2026-040` with **Reconnect Sandbox & Resume**.
  - Open **Security & Audit** → click **Verify SHA-256 Hash Chain** → confirm every link is intact.

- **2:20 – 2:45 | Enterprise Customer Portal & Close**
  - Click **Customer Portal** in the sidebar. Show the calm light-porcelain UI scoped strictly to Meridian Global Logistics (no Kestrel cases, no internal notes).
  - Open **Deliverables**, preview the hash-indexed NordGrid dossier, click **Accept Delivery** → case closes cleanly.
