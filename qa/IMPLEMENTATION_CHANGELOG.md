# Implementation Changelog — S.S. E-BIKE GDMS Build 3

## Phase 1: Bug Fixes & Security Hardening
- **Dashboard Low-Stock (`v3/backend/src/routes/dashboard.ts`):** Replaced `prisma.part.fields.minStock` + `.catch(() => 0)` with `prisma.$queryRaw`.
- **CSV Formula Injection (`v3/backend/src/routes/reports.ts`, `v3/frontend/src/components/ui/Frames.tsx`):** Added `sanitizeCsvCell()` across all CSV exports.
- **Concurrent Vehicle Sales (`v3/backend/src/routes/invoices.ts`):** Added atomic `updateMany` (`status: IN_STOCK` → `SOLD`) + `seenProductIds` duplicate-line guard.
- **CSRF Protection (`v3/backend/src/server.ts`):** Added Origin/Referer validation middleware on state-changing HTTP methods.

## Phase 2: Missing Business Logic
- **Sales & Purchase Returns (`v3/backend/src/routes/returns.ts`):** Added `/api/v1/returns/sales` and `/api/v1/returns/purchases` with duplicate-return prevention and atomic `Product.status = RETURNED`.
- **Service Parts Consumption & Billing (`v3/backend/src/routes/services.ts`):** Added `/:id/parts` (atomic stock decrement + `PartMovement`) and `/:id/bill` (`Decimal.js` calculation + duplicate-billing guard).
- **Business Settings & Backup (`v3/backend/src/routes/settings.ts`):** Added `/api/v1/settings/business` and Owner-only `/api/v1/settings/backup` JSON snapshot export.
