# JusticeLine Africa — Backup and Recovery Guide

- **Backup**: `npm.cmd run db:backup` (uses `pg_dump --no-owner --no-acl` when on PATH, or full logical PostgreSQL JSON snapshot in `backups/`).
- **Restore**: `node scripts/restore-db.mjs <backup-file>`.
- **Pre-Upgrade Verified Backup**: `backups/justiceline_snapshot_2026-12-28T02-04-05-431Z.json` (182,924 bytes).
- **Rollback**: Stop API & Worker, restore pre-migration backup, revert Git branch (`git checkout master`), and verify `/api/v1/health`.
