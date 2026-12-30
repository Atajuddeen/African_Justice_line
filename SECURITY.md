# Security Policy — JusticeLine Africa

## Reporting a Vulnerability

Please **do NOT** open public GitHub issues for security vulnerabilities, child-protection data leaks, or access-control bypasses.

Report privately to the project security maintainers with:
- Affected endpoint or module
- Steps to reproduce (using test accounts only — never real user or child data)
- Impact assessment

## Core Security Guarantees

- Deny-by-default RBAC, Territory ACL, Case ACL, and Child Safeguarding ACL.
- AES-256-GCM encryption at rest for uploaded case evidence and stored provider API keys.
- scrypt password hashing + RFC 6238 TOTP MFA for privileged roles.
- Zero plaintext secrets in logs, public responses, or version control.
