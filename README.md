# S.S. E-BIKE GDMS — Build 3

Web-based **General Dealership Management System (GDMS)** for **S.S. E-BIKE** (Ahmedabad, Gujarat), built with **React + TypeScript + Vite + Tailwind CSS** and **Node.js + Express + Prisma + PostgreSQL (Neon)**.

## Tech Stack
- **Frontend (`frontend/`):** React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Recharts, Lucide React
- **Backend (`backend/`):** Node.js, Express, TypeScript, Prisma ORM (`@prisma/adapter-neon`), Zod, Argon2id, JWT HTTP-only cookies, Helmet, Rate Limiting
- **Database:** PostgreSQL (Neon) with `Decimal(12, 2)` monetary fields and atomic transactions
- **QA & Docs (`qa/`):** Audit, Business Logic, RBAC, Security, Bug, and UAT reports

## Project Structure
```text
ssebike_gdms_final/
├── backend/          # Express + TypeScript + Prisma API
├── frontend/         # React + TypeScript + Vite + Tailwind UI
├── qa/               # QA & UAT documentation
├── .gitignore
└── README.md
```

## Local Setup

### 1. Backend
```powershell
cd backend
npm install
# Copy .env.example to .env and set DATABASE_URL, JWT_SECRET, FRONTEND_URL
npx prisma generate
npx prisma db push
npx tsx src/server.ts
```

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. On first launch, complete the **Initial Owner Setup** screen.

## Roles
- **Owner:** Full access, employee accounts, audit logs, and JSON backup export.
- **Manager:** All operational modules (excluding employee management).
- **Sales Employee:** Dashboard, Customers, Suppliers, Vehicle Inventory (read-only, no cost), Sales & Billing, Spare Parts.
- **Service Employee:** Dashboard, Customers, Service Jobs, Warranty Claims, Spare Parts.

## Scripts
- Backend typecheck: `cd backend; npx tsc --noEmit`
- Backend tests: `cd backend; npx tsx --test tests/business-logic.test.ts`
- Frontend build: `cd frontend; npm run build`
