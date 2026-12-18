# Bug Report (Updated)

| ID | Severity | Module | Description | Status | Fix & Files Changed |
|---|---|---|---|---|---|
| BUG-01 | **High** | Sales (`invoices.ts`) | Duplicate `productId` in same invoice could pass `IN_STOCK` check twice | **Fixed** | Added `seenProductIds` guard in `v3/backend/src/routes/invoices.ts` |
| BUG-02 | **Medium** | Dashboard (`dashboard.ts`) | `prisma.part.fields.minStock` + `.catch(() => 0)` silently masked DB errors | **Fixed** | Replaced with `prisma.$queryRaw` in `v3/backend/src/routes/dashboard.ts` |
| BUG-03 | **Medium** | CSV Export (`Frames.tsx`, `reports.ts`) | No CSV formula-injection sanitization for `=`, `+`, `-`, `@` | **Fixed** | Added `sanitizeCsvCell` in `reports.ts` & `Frames.tsx` |
| BUG-04 | **Low** | Sales (`invoices.ts`) | Concurrent requests could race on `IN_STOCK` | **Fixed** | Atomic `tx.product.updateMany({ where: { id, status: IN_STOCK } })` with `count !== 1` check |
