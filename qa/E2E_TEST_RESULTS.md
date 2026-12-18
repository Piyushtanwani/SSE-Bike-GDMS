# E2E Workflow Test Results

| Workflow | Status | Notes |
|---|---|---|
| A. Purchase to Sale | **PASS (Code Verified)** | Atomic purchase → `IN_STOCK` → invoice → `SOLD` → auto `Warranty` (`REGISTERED`) |
| B. Partial Payments | **PASS (Code Verified)** | `invoices/:id/payments` & `purchases/:id/payments` update `paidAmount` & `paymentStatus` |
| C. Service with Spare Parts | **PARTIAL / NOT IMPLEMENTED** | Service job cards work; automatic spare-parts deduction & service billing not yet wired |
| D. Warranty Claim | **PASS (Code Verified)** | Auto-registration on sale + manual claim creation/status updates |
| E. Returns (Sales & Purchase) | **NOT IMPLEMENTED** | `StockReturn` table exists; routes/UI not yet implemented |
