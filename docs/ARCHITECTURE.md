# JusticeLine Africa — System Architecture

## 1. Modular Monolith Design

JusticeLine Africa is structured as an npm-workspaces modular monolith to maximize maintainability, strict TypeScript contract sharing, and clean local-to-production portability:

```text
justiceline-africa/
├── apps/
│   ├── api/        # NestJS REST API, Swagger, RBAC/Territory/Case ACL guards
│   ├── web/        # Next.js responsive UI (Public site + Role Workspaces)
│   └── worker/     # BullMQ background jobs & session expiry maintenance
├── packages/
│   ├── config/     # Strict environment validation (zero secret logging)
│   └── contracts/  # Shared roles, permissions, statuses, and auth types
├── database/
│   ├── prisma/     # Complete 56-table PostgreSQL schema
│   └── seeds/      # Development-only role, territory, account & test-data seeder
├── infrastructure/
│   ├── docker/     # Production multi-stage Dockerfiles
│   └── production/ # Production Compose, Nginx TLS reverse proxy, .env template
├── scripts/        # Local PostgreSQL runner, backup, restore, safe dev reset
├── tests/          # Security, RBAC, territory & end-to-end integration suites
└── docs/           # Full governance, security, testing & hosting documentation
```

## 2. Security Layers

1. **Transport & HTTP Hardening**: Helmet headers, explicit CORS allowlist, NestJS Throttler rate limiting, global `ValidationPipe`.
2. **Authentication**: scrypt password hashing (16-byte random salt, 64-byte key, timing-safe compare), signed JWTs, RFC 6238 TOTP MFA for privileged roles.
3. **Authorization (Deny-by-Default)**:
   - Role-Based Access Control (`JwtRbacGuard` + `@RequirePermissions`)
   - Server-Side Territory-Based Access Control (`TerritoryAccessService` subtree check)
   - Case-Level Access Control (`CasesService.assertCaseAccess` + mandatory `case_access_logs`)
4. **Data Separation**: Public verified legal sources are isolated from private client cases and AES-256-GCM encrypted case evidence.
