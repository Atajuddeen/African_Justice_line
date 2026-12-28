# JusticeLine Africa — Local Environment Report

**Inspection Date:** 2026-12-26  
**Operating System:** Microsoft Windows 10 Pro (10.0.19045, 64-bit)  
**Shell:** Windows PowerShell 5.1

---

## 1. System Resources

| Resource | Measured Value | Notes |
|---|---|---|
| Total Physical RAM | **3.42 GB** | Constrained — avoid heavy concurrent VMs |
| Free Physical RAM (at audit) | **0.34 GB** | Requires lightweight local service orchestration |
| Drive `C:` Used / Free | 164.52 GB / **2.53 GB free** | Constrained — keep `node_modules` lean & avoid multi-GB Docker image pulls unless disk is freed |
| Drive `D:` Used / Free | 6.29 GB / **1.19 GB free** | Limited |

> **Resource Advisory:** Because this machine currently has **3.42 GB RAM** and **2.53 GB free space on `C:`**, starting Docker Desktop (which allocates a WSL2 VM and pulls multi-gigabyte container images) may exhaust disk space or memory. We provide **both** a complete `docker-compose.yml` (for Docker Desktop when resources permit) **and** a lightweight native local runner (`embedded-postgres` running the genuine PostgreSQL server binary on `localhost:5432`, plus optional local Redis / clearly-labelled development queue adapter when Redis daemon is unavailable).

---

## 2. Installed Runtimes & Tools

| Tool | Status | Version / Path |
|---|---|---|
| Node.js | Installed | `v26.13.1` (`C:\Program Files\nodejs\node.exe`) |
| npm | Installed | `11.20.0` (`npm.cmd`; note: `npm.ps1` is blocked by PowerShell ExecutionPolicy) |
| Git | Installed | `2.55.0.windows.5` (`C:\Program Files\Git\cmd\git.exe`) |
| Docker Desktop | Installed, **Daemon Stopped** | `Docker 29.6.2` (`npipe:////./pipe/dockerDesktopLinuxEngine` unavailable) |
| PostgreSQL (`psql`) | Not installed globally | Provided via `docker-compose.yml` AND local `embedded-postgres` runner |
| Redis (`redis-server`) | Not installed globally | Provided via `docker-compose.yml` AND local dev queue fallback when Redis is offline |
| Python | Windows Store stub | Not required for core Node/TS stack |
| pnpm / yarn | Not installed | Use `npm.cmd` workspaces |

---

## 3. PowerShell Compatibility Notes

- PowerShell ExecutionPolicy blocks `npm.ps1` and `npx.ps1`. Use `npm.cmd` and `npx.cmd` (or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` if desired).
- PowerShell 5.1 does not support `&&` command chaining; all documented commands and scripts use PowerShell-native syntax (`;` and `$LASTEXITCODE` checks).

---

## 4. Local Port Availability

| Port | Intended Service | Status at Audit |
|---|---|---|
| `3000` | Next.js Web Frontend | **FREE** |
| `4000` | NestJS Backend API + Swagger | **FREE** |
| `5432` | PostgreSQL Database | **FREE** |
| `6379` | Redis | **FREE** |
| `9000` / `9001` | Local S3-Compatible Storage (MinIO) | **FREE** |
| `80` | System / Existing Process (PID 4036) | In use (avoided) |
