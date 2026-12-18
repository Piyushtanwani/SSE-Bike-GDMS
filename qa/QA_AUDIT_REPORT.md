# S.S. E-BIKE GDMS Build 3 — QA Audit Report

## 1. Architecture Overview
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + TanStack Query + React Hook Form + Zod + Recharts + Lucide React (`v3/frontend`).
- **Backend:** Node.js + Express + TypeScript + Prisma 6 (`@prisma/adapter-neon` + `@neondatabase/serverless`) + Zod + Argon2id + JWT HTTP-only cookies + Helmet + Rate Limiting (`v3/backend`).
- **Database:** Neon PostgreSQL (`neondb`), 18+ models with `Decimal(12, 2)` monetary fields and enums.

## 2. Module Implementation Inventory
| Module | Status | Notes |
|---|---|---|
| Authentication & Initial Setup | **Implemented** | Argon2id, HTTP-only cookie, `/setup`, `/login`, `/logout`, `/change-password` |
| Employee & Role Management | **Implemented** | Owner-only, no 5-user cap, activate/deactivate |
| Dashboard & Analytics | **Implemented** | 8 KPIs, Recharts bar chart, recent invoices |
| Customer & Supplier Management | **Implemented** | Create, search, update, archive |
| Vehicle Inventory | **Implemented** | Unique `serialNo`, status filter (`IN_STOCK`, `RESERVED`, `SOLD`, `RETURNED`) |
| Purchases & Stock Inward | **Implemented** | Atomic purchase + `Product` creation + `PurchaseItem` |
| Supplier Payments | **Implemented** | Partial/full payments, overpayment guard |
| Sales & GST Billing | **Implemented** | GST/Non-GST, CGST/SGST vs IGST (`Gujarat`), FY numbering, print modal |
| Customer Payments | **Implemented** | Partial/full payments, overpayment guard |
| Service Job Cards | **Implemented** | Create, status updates, technician, estimate |
| Spare Parts Inventory | **Implemented** | Unique SKU, movements (`OPENING`, `INWARD`, `ISSUE`, `SERVICE_CONSUMPTION`), low-stock alert |
| Warranty Management | **Implemented** | Auto-registration on sale + manual claims |
| Expenses & Reports & CSV | **Implemented** | Create, archive, summary, CSV exports |
| Audit Logs | **Implemented** | Owner-only, last 500 entries |
| **Sales Returns & Refunds** | **NOT IMPLEMENTED** | `StockReturn` model exists in schema, no routes/UI |
| **Purchase Returns** | **NOT IMPLEMENTED** | No routes/UI |
| **Service Spare Parts Deduction / Service Billing** | **NOT IMPLEMENTED** | Service jobs do not deduct parts or generate service invoices |
| **Application Settings / Automated Backups** | **NOT IMPLEMENTED** | Business details hardcoded in invoice print view; no backup UI |

## 3. Discovered Business Rules
1. `Product.serialNo` is unique; duplicate serials return `409`.
2. `invoices.ts` rejects duplicate `productId` in the same invoice (`400`) and non-`IN_STOCK` vehicles (`409`).
3. `nextDocumentNo(tx, prefix, date)` uses April–March Indian FY (`YY-YY`) inside `prisma.$transaction`.
4. `purchases.ts` and `invoices.ts` use `Decimal.js` and block `paid + amount > total + 0.01`.
5. `parts.ts` blocks `stockQty - qty < 0` on `ISSUE` / `SERVICE_CONSUMPTION`.
