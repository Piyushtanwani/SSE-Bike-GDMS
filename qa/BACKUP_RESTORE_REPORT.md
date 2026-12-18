# Backup & Restore Report

- **Backup Endpoint:** `GET /api/v1/settings/backup` (Owner-only) exports a full JSON snapshot of all 18+ tables excluding `passwordHash`, and logs `DATABASE_BACKUP` to `AuditLog`.
- **Restore Verification:** Not executed against a separate test database in this session.
