# System Architecture — AI Azimara Service Fabric

## 1. High-Level Topology

```
+-------------------------------------------------------------------+
|  Browser (React 19 + Vite + Tailwind v4 + React Flow + Recharts)  |
|  - Public Site (Dark Signal Loom)                                 |
|  - Provider Command Console (17 modules, dark/light toggle)       |
|  - Enterprise Customer Portal (Porcelain light, client-scoped)    |
+-----------------------+--------------------------+----------------+
                        | HTTPS / Bearer ID Token  | Firebase Web SDK
                        v                          v
+--------------------------------------+  +-------------------------+
|  Express API Server (server.ts:3000) |  |  Firebase Auth &        |
|  - verifyIdToken (zero IAM needed)   |  |  Cloud Firestore        |
|  - Strict CORS + Rate Limit (120/m)  |  |  (firestore.rules)      |
|  - Multer 10MB upload + SHA-256      |  +-------------------------+
|  - Prompt-injection framing          |
|  - Approval hash & expiry gate       |
+----+--------------+--------------+---+
     |              |              |
     v              v              v
Nebius Token     Tavily API     Composio API
Factory          (Web Search)   (Tool Execution)
Nemotron 3.5 VL
```

## 2. Pure Domain Layer (`src/domain/`)
Framework-free, unit-tested TypeScript modules shared by client and server:
- `caseStateMachine.ts`: 16-state lifecycle and audited transitions.
- `sla.ts`: Timezone, business-hour, holiday, and pause-aware SLA math.
- `governance.ts`: 8-role RBAC permission matrix, tenant checks, approval expiry & hash validation.
- `graphAndPricing.ts`: 7-tier epistemic promotion guard, Kahn cycle-detection DAG validator, 6-model pricing engine, derived case economics.
- `integrity.ts`: Web Crypto SHA-256 hashing, hash-chained audit ledger verifier, `<untrusted_data>` prompt-injection framing, SSRF-safe URL validator.

## 3. REST API Endpoints (`server.ts`)
- `GET /api/v1/health` — Runtime status of server-configured partner secrets (booleans only).
- `GET /api/v1/openapi.json` — OpenAPI 3.1 service specification.
- `POST /api/v1/evidence/hash` — Validates MIME/size, computes SHA-256, extracts text preview, flags injection patterns.
- `POST /api/v1/intelligence/analyze` — Direct Nebius Token Factory (`nvidia/Nemotron-3.5-Super-VL`) multimodal analysis with Zod output validation.
- `POST /api/v1/research/search` — Real Tavily web search with untrusted-data boundary notice.
- `GET /api/v1/integrations/composio/accounts` — Connected account discovery.
- `POST /api/v1/integrations/composio/execute` — Executes tool only after verifying approval status, expiry, and SHA-256 payload hash.
- `POST /api/v1/cases/transition/validate` — Server-side lifecycle check.
- `POST /api/v1/sla/evaluate` — Server-side SLA computation.
- `POST /api/v1/webhooks/intake` — HMAC-SHA256 verified inbound webhook handler.

## 4. Epistemic Trust Tiers
1. `INFORMATION_RECEIVED`
2. `INFORMATION_EXTRACTED`
3. `AI_INTERPRETATION`
4. `VERIFIED_INFORMATION` *(human-only promotion)*
5. `HUMAN_APPROVED_DECISION` *(human-only promotion)*
6. `EXECUTED_OPERATION`
7. `INDEPENDENTLY_VERIFIED_OUTCOME`
