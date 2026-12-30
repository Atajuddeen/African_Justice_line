# JusticeLine Africa — Security & Safeguarding Test Report

**Execution Date:** 2026-12-28  
**Branch:** `upgrade/unicef-venture-fund-readiness`  
**Result:** **32 PASSED, 0 FAILED (Total 32)** (`node tests/security/run-security-tests.mjs`)  
**Builds Verified:** `build:api` (`0`), `build:web` (`0`, 16 routes), `prisma db push` (`0`, 62 tables), `db:seed` (`0`), pre-upgrade backup (`0`, 182,924 bytes).

## Key Negative & Positive Security Tests Verified Live

- Unauthenticated protected endpoint access denied (`401`).
- Cross-country (`NG` admin → `GH`), cross-state (`Katsina` → `Lagos`), cross-LGA (`Katsina LGA` → `Daura LGA`), and privilege-escalation attempts denied (`403`).
- Cross-citizen case access and unassigned lawyer case access denied (`403`).
- **Child Protection Isolation**: Nigeria Country Admin, unrelated Citizen, and unassigned Lawyer are **HARD DENIED (`403`)** from reading any `ChildProtectionCase`, with every denial written to `child_safeguarding_access_logs` and `audit_logs`.
- **Child Protection Auto-Escalation**: `IMMEDIATE_DANGER` reports set `requiresHumanEscalation = true` and `humanEscalatedAt` automatically; Safeguarding Officers can refer ONLY to `VERIFIED` Child-Protection Organisations.
- **Organisation Verification**: New organisations start `PENDING_VERIFICATION` (never auto-verified).
- **Country Onboarding Gate**: Blocks (`400`) marking a country operational when legal sources, directories, child-protection orgs, emergency contacts, languages, or privacy checks are incomplete.
- **Public Impact Privacy**: `/api/v1/impact/public` enforces `<5` k-anonymity suppression on child-protection counters and displays an explicit development test-data warning.
- **Master Admin Isolation**: Country Admin and Citizen denied (`403`) from `/api/v1/settings/*`; Global Super Admin secrets stored AES-256-GCM encrypted and returned masked.
