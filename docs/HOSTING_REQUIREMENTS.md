# JusticeLine Africa — Production Hosting Requirements

To host JusticeLine Africa without compromising architecture or security, your future hosting environment MUST support:

| Requirement | Minimum Specification | Recommended |
|---|---|---|
| Server Type | Linux VPS / Cloud VM / Container Host (Ubuntu 22.04/24.04) | Managed VPS / Cloud Run + Managed DB |
| Runtime | Node.js 20/22 LTS + Docker & Docker Compose | Docker Compose or Kubernetes |
| Database | PostgreSQL 16 (with `pgvector` extension) | Managed PostgreSQL 16 + automated daily backups |
| Queue / Cache | Redis 7 (persistent AOF + password auth) | Managed Redis 7 |
| Object Storage | Private S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze B2, or MinIO) | Private S3/R2 with lifecycle & encryption |
| Networking | Public static IP, DNS, Reverse Proxy (Nginx/Caddy), TLS/HTTPS (Let's Encrypt), WebSockets (`wss://`) | Cloudflare / Nginx TLS 1.3 |
| Compute | 2 vCPU, 4 GB RAM, 40 GB SSD | 4 vCPU, 8 GB RAM, 80 GB SSD |

> **Shared PHP Hosting Warning:** Standard cPanel/PHP-only shared hosting **cannot** run NestJS, Next.js SSR, PostgreSQL + pgvector, Redis, BullMQ workers, or WebSockets. Do NOT rewrite the platform into PHP to fit shared hosting — use a Linux VPS (e.g., Hetzner, DigitalOcean, Linode, AWS Lightsail/EC2, Azure, GCP) or container platform.
