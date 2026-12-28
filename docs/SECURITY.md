# JusticeLine Africa — Security Architecture

1. **Deny-by-Default Access Control**: Global `JwtRbacGuard` protects every endpoint unless explicitly marked `@Public()`.
2. **Password Security**: `scrypt` with 16-byte random salt, 64-byte derived key, timing-safe verification.
3. **Multi-Factor Authentication (MFA)**: Built-in RFC 6238 TOTP (`/auth/mfa/setup`, `/auth/mfa/enable`) for privileged roles.
4. **Territory & Anti-Escalation Enforcement**: Server-side recursive territory checks + hierarchy-rank check preventing lower admins from granting equal/higher roles.
5. **Case-Level Isolation**: Citizens see only own cases; lawyers see only accepted/assigned cases; every case view/download writes to `case_access_logs`.
6. **Encrypted File Storage**: AES-256-GCM encryption at rest (`FILE_ENCRYPTION_KEY`) + MIME allowlist + 10 MB size cap + 5-minute HMAC-signed expiring download links.
7. **HTTP Hardening**: `helmet`, explicit `CORS_ORIGINS`, NestJS `ThrottlerGuard` (120 req/min), parameterised Prisma queries (SQL injection prevention), strict `ValidationPipe`.
8. **Zero Secret Logging**: `getSafeConfigSummary` reports provider status (`configured` / `unconfigured`) without ever printing keys or passwords.
