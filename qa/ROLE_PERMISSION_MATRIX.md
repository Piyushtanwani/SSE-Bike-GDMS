# Role-Based Access Control (RBAC) Matrix

| Endpoint / Module | OWNER | MANAGER | SALES_EMPLOYEE | STORE_EMPLOYEE | SERVICE_EMPLOYEE |
|---|---|---|---|---|---|
| `GET /dashboard/summary` | Allow | Allow | Allow | Allow | Allow |
| `GET /customers` | Allow | Allow | Allow | Allow | Allow |
| `POST /customers` | Allow | Allow | Allow | **403** | Allow |
| `POST /suppliers` | Allow | Allow | **403** | Allow | **403** |
| `POST /products` | Allow | Allow | **403** | Allow | **403** |
| `GET/POST /purchases` | Allow | Allow | **403** | Allow | **403** |
| `POST /purchases/:id/payments` | Allow | Allow | **403** | **403** | **403** |
| `POST /invoices` | Allow | Allow | Allow | **403** | **403** |
| `POST /invoices/:id/payments` | Allow | Allow | **403** | **403** | **403** |
| `GET/POST/PATCH /services` | Allow | Allow | **403** | **403** | Allow |
| `GET/POST/PATCH /warranties` | Allow | Allow | **403** | **403** | Allow |
| `GET/POST /parts` | Allow | Allow | **403** | Allow | Allow |
| `GET/POST /expenses` | Allow | Allow | **403** | **403** | **403** |
| `GET /reports/*` | Allow | Allow | **403** | **403** | **403** |
| `GET/POST/PATCH /users` | Allow | **403** | **403** | **403** | **403** |
| `GET /audit` | Allow | **403** | **403** | **403** | **403** |
