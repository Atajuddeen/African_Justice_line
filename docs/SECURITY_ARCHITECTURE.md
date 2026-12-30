# JusticeLine Africa — Security Architecture & Data Classification

## 4-Tier Data Classification System

| Tier | Label | Examples | Access Rule |
|---|---|---|---|
| **1** | `PUBLIC` | Verified legal sources, public verified directory, k-anonymised `/impact` | Public read |
| **2** | `INTERNAL_ADMIN` | Administrative divisions, onboarding checklists, aggregated operational reports | Territory-scoped RBAC |
| **3** | `CONFIDENTIAL_USER` | General citizen cases, encrypted evidence, private messages, consents | Owner + assigned participants + `case_access_logs` |
| **4** | `HIGHLY_SENSITIVE_SAFEGUARDING` | `child_protection_cases`, safeguarding notes, escalation records | Reporter + `SAFEGUARDING_OFFICER` + `GLOBAL_SUPER_ADMIN` ONLY (even Country Admin denied `403`) |

## Core Controls Implemented
- scrypt password hashing, JWT auth, RFC 6238 TOTP MFA, deny-by-default `JwtRbacGuard`, Helmet, CORS allowlist, NestJS Throttler, AES-256-GCM encrypted file vault & AWS SigV4 S3, AES-256-GCM encrypted provider API keys, HMAC expiring download links, immutable audit logs.
