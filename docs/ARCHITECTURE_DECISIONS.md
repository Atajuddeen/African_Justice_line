# JusticeLine Africa — Architecture Decisions

## ADR-001: Modular Monolith in Monorepo
- **Decision:** Use a single npm-workspaces monorepo (`apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/config`, `database/`).
- **Rationale:** Matches the required modular monolith architecture, shares TypeScript contracts strictly across backend/frontend/worker, and avoids premature microservices overhead.

## ADR-002: Backend Framework — NestJS + TypeScript + Swagger
- **Decision:** NestJS 11 with strict TypeScript, class-validator DTOs, global Helmet/CORS/rate-limiting, and OpenAPI/Swagger at `/api/docs`.
- **Rationale:** Built-in modular architecture, dependency injection, guards for RBAC + Territory + Case ACL, and automatic API documentation.

## ADR-003: Frontend Framework — Next.js (App Router) + React + Tailwind CSS
- **Decision:** Next.js with TypeScript, responsive mobile-first design system, and reusable component library covering public pages and all role-based workspaces.
- **Rationale:** Clean separation of public informational pages and authenticated role workspaces, consuming the NestJS REST API via configurable `NEXT_PUBLIC_API_URL`.

## ADR-004: Database — PostgreSQL + Prisma ORM
- **Decision:** PostgreSQL 16 (with `pgvector` support in Docker/production and PostgreSQL full-text search) managed via Prisma ORM with 50+ normalized tables, foreign keys, indexes, and transactional workflows.
- **Rationale:** Strong relational integrity for multi-country administrative hierarchies, legal source versioning, case ACLs, and audit logs.

## ADR-005: Local Database & Redis Strategy on Constrained Windows Hardware
- **Decision:** Provide `docker-compose.yml` (PostgreSQL + pgvector, Redis, MinIO) as the primary container setup, **plus** a lightweight local PostgreSQL runner (`embedded-postgres`) and an explicit Redis connectivity layer (real `ioredis`/`BullMQ` when Redis is running; clearly-labelled `LOCAL_FALLBACK` in-process queue mode only when Redis is unavailable locally).
- **Rationale:** Audit revealed 3.42 GB RAM and 2.53 GB free disk on `C:`, with Docker Desktop daemon stopped. This preserves 100% of the PostgreSQL + Prisma + BullMQ architecture without requiring 2+ GB of Docker VM overhead during local testing.

## ADR-006: External Providers (Groq, Twilio, Object Storage)
- **Decision:** Strict provider interfaces with explicit runtime status (`configured`, `unconfigured`, `test-mode`).
  - **Groq:** Real HTTPS call to Groq API when `GROQ_API_KEY` is configured; when unconfigured, returns structured unconfigured disclosure and allows local verified-source search without fabricating AI completions.
  - **Twilio:** Real Twilio webhook signature verification (`X-Twilio-Signature`) and TwiML/ConversationRelay session orchestration; includes a clearly labelled **Local Call Simulator** endpoint/UI for testing isolated call sessions without pretending a real PSTN call occurred.
  - **Object Storage:** S3-compatible interface (`OBJECT_STORAGE_*`) with local encrypted disk adapter (`storage/local-vault/`) using AES-256-GCM encryption and HMAC-signed expiring download tokens for local development.

## ADR-007: Security & Deny-by-Default Access Control
- **Decision:** Every protected endpoint enforces:
  1. JWT authentication (+ MFA verification status for privileged accounts),
  2. Permission-based RBAC (`@RequirePermissions(...)`),
  3. Server-side Territory-Based Access Control (Country/State/LGA/City subtree check),
  4. Case-Level Access Control (participant/assignee/explicitly authorized role + mandatory audit log entry).
- **Rationale:** Never rely on frontend filtering; case references (`JL-NG-...`) and lawyer IDs (`JL-LAW-...`) are identifiers only, never authentication tokens.
