# Database Concurrency Report

- **Vehicle Sale Locking (`v3/backend/src/routes/invoices.ts`):** Uses atomic `tx.product.updateMany({ where: { id, status: ProductStatus.IN_STOCK }, data: { status: ProductStatus.SOLD } })` with `count !== 1` rejection + `seenProductIds` duplicate-line guard.
- **Spare Parts Consumption (`v3/backend/src/routes/services.ts`):** Uses atomic `tx.part.updateMany({ where: { id, stockQty: { gte: qty } }, data: { stockQty: { decrement: qty } } })` with `count !== 1` rejection.
- **Live Concurrent Execution:** Not executed against an isolated test DB in this session.
