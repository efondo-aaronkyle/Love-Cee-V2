# Love Cee — POS & Inventory System (V2)

A full-stack Point-of-Sale (POS), Inventory, Scheduling, and Profit Tracking web application built for **Love Cee**, a specialty cookie and dessert shop.

**Live App:** [love-cee.vercel.app](https://love-cee.vercel.app)

---

## About the Project

**Love Cee V2** streamlines day-to-day cookie shop operations across counter sales, deliveries, pop-up booths, and financial reporting in one warm, bright-counter-friendly workspace.

### Core Features

- **Point of Sale & Customizable Cookie Box Builder**
  - Fast product search, category filtering, and a customizable **Build Cookie Box** flow (Box of 6 Mixed, Box of 6 Custom, Box of 4, Box of 2) with exact integer centavo pricing.
  - Idempotent, atomic checkout (`SELECT ... FOR UPDATE` row locking) that validates stock, deducts individual flavor quantities, records `inventory_movements`, and renders printable **80mm / 58mm** thermal receipts.
- **Inventory & Dynamic Category Manager**
  - Complete product CRUD (SKU, category, price, stock count, low-stock threshold, active/archive status) with stock adjustment history.
  - Dynamic **Manage Categories** dialog to add, rename, set 2-letter SKU prefixes, toggle POS visibility, and auto-sync the SKU guide.
- **Schedules, Delivery Order Sync & Notification Center**
  - Calendar and agenda for **Deliveries**, **Booths / Pop-Ups**, **Bake Prep**, and **Reminders**, paired with a live `Asia/Manila` clock and a unified header Notification Center (`Upcoming`, `Stock`, `Today`).
  - Optional **Items to Deliver** attachment on Delivery schedules — marking a delivery **Done** atomically deducts stock, creates a finalized order with a receipt, and updates Dashboard & Reports immediately.
- **Sales Dashboard, Expenses & Net Profit**
  - Date-filtered KPIs (Total Sales, Completed Orders, Average Order, Items Sold), daily sales trend chart, best-selling items, and paginated Order History with order voiding (automatic stock restoration).
  - **Expenses & Profit** tracker for ingredients, packaging, booth rent, delivery/rider fees, and utilities — calculating live **Net Profit** (`Sales − Expenses`) and **Profit Margin %** alongside CSV-exportable **Reports**.
- **Security, Granular RBAC & Audit Logs**
  - `HttpOnly` JWT + database-backed sessions with instant revocation, CSRF origin checks, login rate-limiting, and 23 fine-grained permissions across system and custom roles.
  - Self-service **Account & Security** (`/account`) with **Change Password**, **Google / Microsoft Authenticator (TOTP)** + one-time backup codes, and **WebAuthn Passkeys** (Face ID, Touch ID, Windows Hello).
  - Immutable **Audit Logs** recording sign-ins, sales, stock adjustments, schedule actions, and admin changes.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Language** | Next.js 16 (App Router, React 19, Turbopack), TypeScript (`strict: true`) |
| **Styling & UI** | Tailwind CSS v4, shadcn/ui, Base UI, reUI, Magic UI, React Bits, Lucide React, Sora / Inter / JetBrains Mono |
| **Client State & Data** | TanStack Query v5, Zustand, TanStack Table, TanStack Virtual, Recharts, React Hook Form, Zod |
| **Database & ORM** | MySQL 8.4 / TiDB Cloud Serverless, Drizzle ORM, `mysql2`, `drizzle-kit` |
| **Auth & Security** | `jose` (HS256 JWT), `bcryptjs`, RFC 6238 TOTP (AES-256-GCM encrypted at rest), `@simplewebauthn/server` & `@simplewebauthn/browser` (Passkeys), `qrcode` |
| **Testing & Quality** | Vitest, Testing Library, Playwright (E2E), ESLint, Prettier |
| **Deployment & Infra** | Docker & Docker Compose (`node:22-alpine` + `mysql:8.4`), Vercel, TiDB Cloud |

---

## How to Run Locally

### Prerequisites
- [Node.js 22+](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### 1. Clone the Repository
```bash
git clone https://github.com/efondo-aaronkyle/Love-Cee-V2.git
cd Love-Cee-V2
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your local secrets and initial Super Admin account:

```bash
cp .env.example .env.local
```

Generate a secure `JWT_SECRET` (at least 32 characters):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Make sure `SEED_SUPERADMIN_FULL_NAME`, `SEED_SUPERADMIN_USERNAME`, `SEED_SUPERADMIN_EMAIL`, and `SEED_SUPERADMIN_PASSWORD` are set in `.env.local` before seeding.

### 3. Install Dependencies
```bash
npm install
```

### 4. Start MySQL & the App with Docker Compose
```bash
docker compose up -d
```

This starts:
- **`love-cee-v2-db`** — MySQL 8.4 on `localhost:3307`
- **`love-cee-v2-app`** — Next.js dev server on `http://localhost:3000`

*(Alternatively, to run Next.js directly on your host machine instead of inside Docker, start only the database with `docker compose up -d db` and run `npm run dev`.)*

### 5. Run Database Migrations & Seed
```bash
npm run db:migrate
npm run db:seed
```

### 6. Open the App
Visit **[http://localhost:3000](http://localhost:3000)** and sign in with the Super Admin credentials you configured in `.env.local`.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create an optimized production build |
| `npm run typecheck` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the codebase |
| `npm run test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright E2E tests (`PLAYWRIGHT_BASE_URL=http://localhost:3000`) |
| `npm run db:generate` | Generate a new Drizzle SQL migration from schema changes |
| `npm run db:migrate` | Apply pending Drizzle migrations to `DATABASE_URL` |
| `npm run db:seed` | Idempotently seed roles, permissions, Super Admin, and starter catalog |
| `npm run db:studio` | Open Drizzle Studio to inspect the database |

---

## Developer

Built and maintained by **Aaron Kyle Efondo**.

- **Portfolio:** [kyleefondo.dev](https://kyleefondo.dev)
- **GitHub:** [@efondo-aaronkyle](https://github.com/efondo-aaronkyle)
- **Email:** [akyleefondo@gmail.com](mailto:akyleefondo@gmail.com)
