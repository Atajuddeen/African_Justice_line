# JusticeLine Africa — Database Backup & Restore Procedures

## Create a Backup (Local or Production)

```powershell
# PowerShell (local)
Set-Location "c:\Users\HP\Downloads\www\justiceline-africa"
npm.cmd run db:backup
```

Creates a timestamped SQL dump in `backups/justiceline_backup_<timestamp>.sql` using `pg_dump --no-owner --no-acl`.

## Restore from Backup

```powershell
# PowerShell (local)
Set-Location "c:\Users\HP\Downloads\www\justiceline-africa"
node scripts/restore-db.mjs .\backups\justiceline_backup_<timestamp>.sql
```

## Production Backup Policy

- Daily automated `pg_dump` encrypted with GPG/age and replicated off-server.
- Monthly restore drill into an isolated staging database to verify integrity.
