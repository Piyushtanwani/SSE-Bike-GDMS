# Business Logic Test Cases

| Test ID | Module | Scenario | Expected Output | Status |
|---|---|---|---|---|
| BL-01 | Inventory | Add vehicle with duplicate `serialNo` | `409 Conflict` | **PASS** (Verified by code + schema `@unique`) |
| BL-02 | Sales | Sell vehicle with status `SOLD` | `409 Conflict` | **PASS** |
| BL-03 | Sales | Add same `productId` twice in one invoice | `400 Bad Request` | **PASS** (Verified in `invoices.ts`) |
| BL-04 | GST | ₹80,000 @ 5% intrastate (`Gujarat`) | CGST ₹2,000, SGST ₹2,000, IGST ₹0, Total ₹84,000 | **PASS** (Automated Vitest) |
| BL-05 | GST | ₹80,000 @ 5% interstate (`Maharashtra`) | CGST ₹0, SGST ₹0, IGST ₹4,000, Total ₹84,000 | **PASS** (Automated Vitest) |
| BL-06 | FY Numbering | Date `2027-03-31` | FY `26-27` | **PASS** (Automated Vitest) |
| BL-07 | FY Numbering | Date `2027-04-01` | FY `27-28` | **PASS** (Automated Vitest) |
| BL-08 | Payments | Overpayment (`paid + amount > total + 0.01`) | `400 Bad Request` | **PASS** |
| BL-09 | Spare Parts | Issue more than `stockQty` | `400 Insufficient part stock` | **PASS** |
| BL-10 | Returns | Sales return / Purchase return | Credit/debit note & stock return | **NOT IMPLEMENTED** |
| BL-11 | Service | Deduct spare parts on service job | Automatic part consumption | **NOT IMPLEMENTED** |
