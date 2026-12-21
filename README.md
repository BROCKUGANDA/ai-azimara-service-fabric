# AI Azimara Service Fabric

> *From service request to verified resolution. Intelligence that delivers. Services that prove it.*

**AI Azimara Service Fabric** is an end-to-end enterprise AI service delivery, intelligence, and execution control plane built for the **Nebius AI Builder Hackathon** (Dec 18, 2026 – Mar 11, 2027). It links every client intake packet, multimodal extraction, web citation, policy check, human approval, external tool receipt, and final dossier inside a **Verified Service Work Graph** with seven enforced epistemic trust tiers.

## Three Core Differentiators

1. **Verified Service Work Graph** — Interactive React Flow provenance DAG enforcing 7 epistemic trust tiers (`T1 Information Received` through `T7 Independently Verified Outcome`). AI agents are blocked at the domain layer from self-promoting interpretations (`T3`) into verified business facts (`T4`) or human-approved decisions (`T5`).
2. **Proof-Carrying AI Execution** — Uploaded files receive server-side SHA-256 digests and prompt-injection framing (`<untrusted_data>`). Consequential tool approvals lock to material-input SHA-256 hashes and expiration timestamps. Every mutation appends to a SHA-256 hash-chained audit ledger with live integrity verification.
3. **Dual-Surface Delivery & Service Provider Economy** — Providers operate in a dark-first 17-module **Command Console** (*The Signal Loom*) with an editable, DAG-validated, versioned **Workflow Studio**, customizable **Service Catalog** (8 blueprints, 6 pricing models), business-hour **SLA Engine**, and live-recalculating **Service Economics**. Clients operate in a calm, separate light-porcelain **Enterprise Customer Portal** strictly scoped to their organization.

## Partner Stack (Direct Server-Side Roles)

All API keys stay strictly in server-side `process.env` and are never exposed to the browser. Missing credentials return explicit recoverable HTTP `503` responses—no silent fabrication of live API results and no third-party LLM fallback.

| Partner | Runtime Role | Endpoint / Model | Secret |
| --- | --- | --- | --- |
| **Nebius Token Factory** | Direct OpenAI-compatible inference (no proxy/aggregator) | `https://api.tokenfactory.nebius.com/v1/` | `NEBIUS_API_KEY` |
| **NVIDIA Nemotron 3.5 Super VL** | Multimodal document extraction, structured JSON & policy mapping | `nvidia/Nemotron-3.5-Super-VL` | `NEBIUS_API_KEY` |
| **Tavily** | Real-time web research with relevance scores & timestamps | `POST https://api.tavily.com/search` | `TAVILY_API_KEY` |
| **Composio** | Connected-account discovery & approval-gated tool execution | `https://backend.composio.dev` | `COMPOSIO_API_KEY` |

## Persistence & Self-Hosting

- **Hosted runtime (Firebase Auth + Firestore)**: Provisioned and secured via default-deny `firestore.rules` (split-collection PII, workspace membership, client-organization isolation, append-only `auditEvents`, terminal approval locking).
- **Self-hosted relational reference**: Includes a complete PostgreSQL schema (`db/schema.sql`) with tenant/client RLS policies and `docker-compose.yml` (Postgres 16, Redis 7, MinIO, app container) for teams deploying outside Firebase. Copy `.env.example` to `.env` before running `docker compose up --build`.

## Demo Mode & Flagship Scenario

Click **Enter Demo Workspace** from the public homepage (or open `/?autostart=1`) to explore the clearly labelled **Illustrative Demo Mode** without configuring keys:

- **Meridian Global Logistics × NordGrid Cloud AG (`CS-2026-041`)**: Full 10-step enterprise supplier onboarding lifecycle—intake, Nemotron extraction, Tavily research, policy mapping, execution plan, human approval, simulated Composio Jira creation, independent verification, dossier generation, and customer portal acceptance.
- **Kestrel Grid Systems (`CS-2026-040`)**: Failed PagerDuty integration recovery from the dead-letter queue inside **Integrations**.

## Environment Variables

See `.env.example` for all supported variables:

- `NEBIUS_API_KEY`, `NEBIUS_BASE_URL`, `NEBIUS_MODEL_ID`
- `TAVILY_API_KEY`
- `COMPOSIO_API_KEY`, `COMPOSIO_BASE_URL`
- `WEBHOOK_SIGNING_SECRET`
- `APP_URL`, `DATABASE_URL` (optional self-hosted Postgres)

## Scripts

```bash
bun install --frozen-lockfile   # npm install fails on dependency resolution; the lockfile is bun
npm run test        # Run domain unit tests + Firestore rules assertions (node:test via tsx)
npm run lint        # TypeScript strict typecheck (tsc --noEmit)
npm run lint:rules  # Lint firestore.rules with @firebase/eslint-plugin-security-rules
npm run build       # Production Vite build
npm run dev         # Express + Vite middleware dev server on port 3000 (use PORT=3100 if 3000 is taken)
npm run start       # Start server (tsx; set NODE_ENV=production after building)
```

## Documentation

- `docs/PRD.md` — Product requirements, personas, and acceptance criteria
- `docs/ARCHITECTURE.md` — System topology, epistemic model, and API contracts
- `docs/DEMO_SCRIPT.md` — Timed 2m45s walkthrough script for hackathon judges
- `docs/security_spec.md` — Threat model, invariants, and Firestore rule verification matrix

## License

MIT License — see `LICENSE`.
