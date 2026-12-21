# Backups, Restore & Rollback Runbook

## Database Schema Changes
All migrations are additive and backwards-compatible (nullable columns or safe defaults). Existing production records are preserved.

### Backup (Neon PostgreSQL)
1. Enable **Point-in-Time Restore (PITR)** / Neon Branching in the Neon Console before any release.
2. Take a manual logical snapshot:
   ```bash
   pg_dump "$DATABASE_URL" --format=custom --no-owner -f "tara-backup-$(date +%Y%m%d).dump"
   ```

### Restore Drill
1. Create a temporary Neon branch (never overwrite production directly).
2. Restore the dump:
   ```bash
   pg_restore --clean --if-exists --no-owner -d "$RESTORE_DATABASE_URL" tara-backup-YYYYMMDD.dump
   ```
3. Verify table counts (`User`, `Project`, `Unit`, `Lead`, `SiteVisit`, `Sale`) and run `/api/health`.

### Application Rollback (Render)
1. Open Render Dashboard → `tara-api-irrw` / `tara-web-44c7` → **Events**.
2. Click **Rollback** on the previous green deploy.
3. Verify `GET https://tara-api-irrw.onrender.com/api/health` returns `{"status":"ok","db":"connected"}`.
