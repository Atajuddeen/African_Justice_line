# JusticeLine Africa — Hosting Compatibility Report

**Assessment Status:** Awaiting User's Hosting Specifications (Local Development Phase — No Deployment Performed)

## Checklist to Verify Once You Share Your Hosting Plan

1. **Node.js 20/22 LTS** supported? (Required for NestJS API, Next.js Web, Worker)
2. **PostgreSQL 16 (+ pgvector)** supported? (Required for 56-table schema & search)
3. **Redis 7** supported? (Required for BullMQ queues & session management)
4. **Long-running Background Worker process** supported?
5. **WebSockets (`wss://`) + HTTPS/TLS** supported? (Required for Twilio Voice & secure API)
6. **Private S3-compatible object storage** or encrypted persistent volume available?
7. **Automated daily off-server database backups** supported?
8. **Minimum 4 GB RAM / 2 vCPU / 40 GB SSD** available?

Once you provide your hosting provider/plan details after local acceptance, we will complete this compatibility matrix before any deployment step.
