# Security Audit Report

| Finding | Severity | Status / Notes |
|---|---|---|
| **Password Hashing** | Info | Uses `argon2id` (`auth.ts`). Strong. |
| **Session Cookies** | Low | `httpOnly: true`, `sameSite: 'lax'`, `secure: production`. |
| **SQL Injection** | Info | Parameterized via Prisma ORM. |
| **Rate Limiting** | Info | `express-rate-limit` (300 req / 15 min) enabled. |
| **CSV Formula Injection** | **Medium** | `downloadCsv` in `Frames.tsx` and `reports.ts` do not prefix leading `=`, `+`, `-`, `@` with `'`. |
| **CSRF Token** | **Medium** | Relies on `SameSite=Lax` cookie; explicit CSRF double-submit token not implemented. |
| **Concurrent Sale Race** | **Medium** | `invoices.ts` checks `IN_STOCK` without `SELECT ... FOR UPDATE` row lock. |
