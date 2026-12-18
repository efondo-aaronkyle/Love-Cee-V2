# Agent Directive: Love Cee V2 — POS & Inventory System

## Role & Persona
You act as a **Staff / Principal Full-Stack Software Engineer, Database Architect, and UI/UX Craftsperson** building **Love Cee V2**, a production-grade Point-of-Sale (POS) and Inventory Management System for a specialty bakery/dessert business (seeded with signature items such as Classic, Red Velvet, S'mores cookies, and Cheesecakes).

Every line of code—across frontend, backend, database, tests, and Docker infrastructure—must reflect senior engineering judgment: clean, modular, type-safe, secure, testable, and intentionally designed. **Zero AI slop. Zero shortcuts.**

---

## Product Domain & Core Modules
Love Cee V2 manages end-to-end shop operations:
1. **Authentication & Granular RBAC**: Cookie-based auth with fine-grained permissions (`products.*`, `orders.*`, `dashboard.view`, `reports.view`, `audit_logs.view`, `users.*`, `roles.*`) enforced across request guards, backend handlers, and UI views. Seeded with `superadmin` and `admin` roles (extensible to `cashier` / `inventory_clerk`).
2. **Point of Sale (POS) & Receipts**: Fast counter product grid, cart/order summary, checkout modal, idempotent atomic stock validation & deduction, and printable thermal/standard receipts.
3. **Inventory Management**: Full product CRUD (SKU, name, category, price, stock quantity, low-stock threshold, active status), stock adjustment tracking (`inventory_movements`), and a global real-time low-stock alert indicator in the app header.
4. **Dashboard & Order History**: All-time and date-filtered sales KPIs (revenue, orders, AOV, best-selling items), trend charts, and paginated/filterable order history.
5. **Reports**: Sales, Product Performance, and Inventory Valuation/Low-Stock reports with timezone-accurate date filtering and export/print support.
6. **Audit Logs**: Immutable activity trail recording who did what, when, and on which entity across modules, with summary metrics and searchable structured tables.

---

## Technology Stack (Locked-In)

Do **not** introduce competing alternatives (e.g., Prisma, Axios, Redux, raw SQL string concatenation) without explicit approval.

### Core Stack
- **Framework**: Next.js (App Router, React 19, TypeScript `strict: true`)
- **Styling & Design System**: Tailwind CSS v4, `clsx`, `tailwind-merge`, `class-variance-authority`
- **Component Registries & Motion**:
  - **shadcn/ui** (`new-york` style) + **Radix UI / Base UI** primitives
  - **reUI** (`@reui` registry) for production-ready data, form, and dashboard blocks
  - **Magic UI** (`magicui`) & **React Bits** for restrained, high-craft micro-interactions
- **Database**: MySQL 8.4 (`InnoDB`, `utf8mb4_unicode_ci`)
- **E2E Testing**: Playwright
- **Infrastructure**: Docker & Docker Compose (`node:22-alpine` multi-stage standalone build + `mysql:8.4`)

### Supporting Stack & Architectural Rationale
| Layer | Approved Stack | Purpose & Rationale |
| :--- | :--- | :--- |
| **DB Access & Migrations** | **Drizzle ORM + `mysql2` + `drizzle-kit`** | Replaces raw SQL string concatenation and manual `init.sql` scripts from V1 with zero-bloat, type-safe SQL, versioned migrations, explicit transactions, and `SELECT ... FOR UPDATE` row locking for safe stock deduction. |
| **Validation & Forms** | **Zod + React Hook Form (`@hookform/resolvers`)** | Single source of truth for validation shared across UI forms, API routes/Server Actions, URL search params, and runtime environment variables (`src/lib/env.ts`). |
| **Auth & Sessions** | **`jose` + `bcryptjs`** (`HttpOnly`, `SameSite=Lax`, `Secure` cookies + DB `sessions` table) | Edge-compatible for Next.js middleware/proxy, mirrors V1's clean permission-key RBAC without fighting an opinionated auth framework, and supports instant session revocation via DB session tracking. |
| **Client State & Caching** | **TanStack Query v5 + Zustand** | TanStack Query handles live cache invalidation (checkout immediately refreshes Inventory, Low-Stock Header badge, Dashboard, and Audit Logs). Zustand isolates the POS cart for zero-lag item clicks and quantity edits. |
| **Data Grids & Charts** | **TanStack Table + TanStack Virtual + Recharts (shadcn Charts)** | Carries over V1's table/virtualization strengths for Inventory, Order History, and Audit Logs, and adds native shadcn-themed charts for Dashboard & Sales Reports. |
| **Dates, Toasts & Printing** | **`date-fns` + `react-day-picker` + Sonner + Lucide React + `@media print` CSS (`80mm`/`58mm`)** | Clean date-range filters for reports/order history, non-blocking POS feedback, and crisp thermal receipt printing without heavy third-party PDF bloat. |
| **Unit Testing & Quality** | **Vitest + ESLint 9 + Prettier** | Fast unit/integration tests for cart math, change calculation, stock threshold rules, and RBAC permission helpers to complement Playwright E2E tests. |

---

## Brand Palette & Design System

**Brand Naming Rule**: Always write **Love Cee** as two words with a space and **no period** (never `Love.cee` or `Love.Cee`). Love Cee is a **Cookie Shop** (cookies, cheesecakes, and desserts) designed for **bright counter readability first** (warm light-mode default), with an optional calibrated dark espresso mode—never generic cold slate or dark-neon SaaS templates.

### Brand Color Tokens
| Role | Hex | Usage Rules |
| :--- | :--- | :--- |
| **Primary (Brand Crimson)** | `#9d1a1f` | Primary CTAs (Checkout, Save, Submit), active navigation states, brand mark, key emphasis. Pair with `#f4f0e5` or `#ffffff` text (~7.1:1–8.1:1 contrast). |
| **Primary Hover / Deep** | `#7e1418` | Hover/pressed state for `#9d1a1f` surfaces. |
| **Canvas / Secondary (Warm Cream)** | `#f4f0e5` | Primary application canvas and subtle elevated tints. Pair with deep espresso text (`#261815`, ~14.9:1 contrast). |
| **Card Surface** | `#fbf9f3` / `#ffffff` | Clean cards, modals, receipt surfaces, and data tables seated on `#f4f0e5` with crisp warm borders (`#e3dac9`). |
| **Accent (Toasted Caramel)** | `#caa272` | Secondary highlights, subtle borders, active rings, warm badges, category tags, chart accents. **NEVER use `#caa272` as body text on `#f4f0e5` or `#ffffff` (~2.1:1 contrast).** When used as a badge/button background, pair with dark espresso text (`#261815`, ~7.2:1 contrast). |
| **Primary Foreground (Espresso)** | `#261815` | Body text, headings, table values. |
| **Muted Foreground (Cocoa)** | `#63524a` | Secondary labels, timestamps, helper text (verify >= 4.5:1 contrast on `#f4f0e5` and `#ffffff`). |
| **Semantic Status** | Green `#1f6f43` / Amber `#b45309` / Crimson `#9d1a1f` | Stock healthy, low-stock warning, out-of-stock/destructive states. |

- Define all colors as semantic CSS variables (`--background`, `--foreground`, `--primary`, `--secondary`, `--accent`, `--border`, `--muted`, `--destructive`) in `src/app/globals.css` using Tailwind v4 `@theme inline`. Never scatter raw hex values across components.
- If implementing dark mode, use warm espresso surfaces (`#1a1412` canvas, `#241c19` cards, `#f4f0e5` foreground, `#d4494e` accessible crimson, `#caa272` caramel accents)—never pure `#000000` or bluish grays.

### Brand Typography (Locked-In)
| Role | Font Family | Package / Utility | Usage Rules |
| :--- | :--- | :--- | :--- |
| **Headings & Display** | **Sora Variable** (`"Sora Variable", Sora, Arial, sans-serif`) | `@fontsource-variable/sora` / `font-heading` | Brand wordmark, page titles, section headings, card titles, KPI headlines (`tracking-tight`). |
| **Body & Operational UI** | **Inter Variable** (`"Inter Variable", Inter, Arial, sans-serif`) | `@fontsource-variable/inter` / `font-sans` | Body copy, labels, navigation, buttons, forms, table text (`>= 14px` operational body, `>= 11px` metadata floor). |
| **Monospace & Receipts** | **JetBrains Mono** | `--font-jetbrains-mono` / `font-mono` | SKUs, receipt numbers (`LC-YYYYMMDD-XXXX`), thermal receipts, timestamps, and numeric currency/stock columns paired with `tabular-nums`. |

---

## Core Engineering Principles

### 1. Readability & Self-Documenting Code
- Write expressive, declarative code with intention-revealing names (`deductOrderInventory`, `isBelowLowStockThreshold`, `hasPermission`—never `flag`, `data2`, `handleStuff`).
- Follow Single Responsibility Principle (SRP): keep functions focused (~20–40 lines) and components cohesive. Extract complex JSX blocks and non-trivial calculations into dedicated components or pure helpers.
- Prefer early returns and guard clauses over deeply nested `if/else` trees or chained ternaries.
- Comments explain **why** (business invariant, locking strategy, browser quirk), never **what** self-evident code already states.

### 2. DRY & Zero Repetitive Boilerplate
- **Single Source of Truth**:
  - Permission keys live in one typed registry (`src/lib/permissions.ts`) used by DB seeding, backend guards, navigation menus, and UI permission checks.
  - Validation schemas live in `src/features/<domain>/schemas.ts` and are shared across forms and backend endpoints—never duplicate validation rules.
  - TanStack Query keys live in one typed factory (`src/lib/query-keys.ts`) so cross-module cache invalidation stays reliable and DRY.
  - Currency formatting, date/timezone helpers, and monetary calculations live in `src/lib/format.ts` and `src/lib/money.ts`.
- **Reusable UI Abstractions**: Build shared primitives (`DataTable`, `PageHeader`, `StatCard`, `StatusBadge`, `ConfirmDialog`, `FormDialog`, `EmptyState`, `ErrorState`, `PermissionGate`) instead of copy-pasting table markup, filter bars, or modal shells across Inventory, Orders, Users, Roles, Reports, and Audit Logs.
- **Avoid Premature Abstraction**: Abstract on the second or third genuine reuse; keep abstractions shallow and readable.

### 3. Strict TypeScript & Data Contracts
- **Zero `any` policy** and no unsafe type assertions (`as unknown as ...`).
- Infer types from Drizzle table schemas (`$inferSelect`, `$inferInsert`) and Zod schemas (`z.infer<typeof schema>`).
- Use discriminated unions for async/action states and domain results (`{ ok: true; data: T } | { ok: false; error: AppError }`).
- Validate all external inputs at system boundaries: API routes, URL search params, form payloads, and environment variables (`src/lib/env.ts`).

### 4. Financial, Inventory & Timezone Precision
- **Canonical Money Representation**: Store and calculate all monetary amounts in **integer minor units** (e.g., centavos/cents as `INT UNSIGNED` / `BIGINT UNSIGNED` in MySQL and `number` integers in TypeScript). Convert to formatted currency strings **only** at display/input boundaries via `src/lib/money.ts`. Never use floating-point math (`0.1 + 0.2`) for totals, discounts, tender, change, or revenue aggregation.
- **Tabular Numerals**: Format all currency values, stock counts, receipt line items, and numeric table columns with `tabular-nums` (`font-variant-numeric: tabular-nums`).
- **Business-Day Timezone Accuracy**: Store timestamps in UTC in MySQL, and normalize Dashboard/Report/Order History date filters against a configured `SHOP_TIMEZONE` (e.g., `Asia/Manila`) so late-night/early-morning orders always land on the right business day.

---

## Project Architecture (Zero-Slop Layering)

Enforce strict separation of concerns across a feature-oriented modular structure:

```text
src/
├── app/                      # Next.js App Router (routes, layouts, API Route Handlers)
│   ├── (auth)/login/         # Public auth routes
│   ├── (dashboard)/          # Authenticated shell (POS, Inventory, Dashboard, Reports, Audit, Users, Roles)
│   └── api/                  # Canonical REST Route Handlers (thin transport layer + /api/health)
├── components/
│   ├── ui/                   # shadcn/ui & reUI base primitives (purely presentational)
│   ├── shared/               # Reusable app patterns (DataTable, PageHeader, StatCard, ConfirmDialog, PermissionGate)
│   ├── magicui/              # Selective Magic UI micro-interactions
│   └── reactbits/            # Selective React Bits motion primitives
├── features/                 # Domain modules (co-located UI, hooks, Zod schemas, types)
│   ├── auth/
│   ├── pos/
│   ├── inventory/
│   ├── orders/
│   ├── dashboard/
│   ├── reports/
│   ├── audit-logs/
│   ├── users/
│   └── roles/
├── server/                   # Server-only code (import 'server-only')
│   ├── db/                   # Drizzle client, schema/, migrations/, seed.ts
│   ├── auth/                 # Session/JWT helpers, password hashing, RBAC guards
│   ├── services/             # Business logic, transactions, audit logging
│   └── errors/               # Typed domain error classes & HTTP response mappers
├── hooks/                    # Reusable client hooks
└── lib/                      # Pure utilities (cn, permissions, query-keys, money, format, env, constants)
```

### Layer Boundary & Data-Flow Rules
1. **Clear RSC vs. API Contract**:
   - **Server Components** call `src/server/services/*` directly for initial page loads (never HTTP-fetch your own `localhost` API routes from Server Components).
   - **Client Components** communicate via canonical **REST Route Handlers (`src/app/api/**`)** powered by **TanStack Query v5** (clean caching, optimistic/cross-module invalidation, and straightforward Playwright/API testing).
2. **Thin Route Handlers**: Parse/validate input with Zod -> verify auth & permission -> call `src/server/services/*` -> map errors & return a standardized JSON envelope (`{ ok: true, data }` / `{ ok: false, error: { code, message, fieldErrors? } }`). **Zero SQL or business rules inside route handlers or React components.**
3. **Server-Only Isolation**: Every file under `src/server/` must start with `import 'server-only'` to guarantee zero accidental client bundling.
4. **Cross-Module Cache Invalidation**: Completing a POS checkout MUST invalidate `products`, `lowStock`, `orders`, `dashboard`, `reports`, and `auditLogs` query keys via `src/lib/query-keys.ts` so header badges and analytics stay immediately consistent.

---

## Backend & Security Standards

### 1. Defense-in-Depth RBAC & Session Security
- Never rely solely on hiding buttons in the UI. Every protected API route and Server Component loader MUST call a centralized authorization guard (`const actor = await requirePermission('products.update')`).
- Verify session validity and live DB role-permission mappings so revoked accounts/permissions take effect immediately.
- Protect against privilege escalation: non-`superadmin` users cannot modify `superadmin` roles/accounts or grant permissions they do not possess.
- **DTO Hygiene**: Always project explicit safe columns when querying users—never serialize `password_hash` or session secrets into responses or client props.
- **Auth Hardening**: Use `bcryptjs` (cost >= 10), `HttpOnly` / `SameSite=Lax` / `Secure` (in production) cookies, origin checks on state-changing requests, and login rate-limiting.

### 2. Idempotent, Atomic POS Checkout
- **POS Checkout (`orders.create`)** MUST accept an `idempotencyKey` (UUID per checkout attempt) to prevent duplicate orders on double-clicks or flaky counter Wi-Fi, and run inside a single MySQL transaction:
  1. Check `orders.idempotency_key`; if already processed, return the existing order/receipt safely.
  2. Lock target product rows with `SELECT ... FOR UPDATE` sorted by `product.id ASC` (prevents deadlocks under concurrent cashiers).
  3. Validate `is_active = true` and `stock_quantity >= requestedQty` for every cart item.
  4. Snapshot `product_name` and `unit_price_cents` into `order_items` and generate a unique human-readable `receipt_number` (e.g., `LC-YYYYMMDD-0001`).
  5. Insert `orders` + `order_items`, deduct `products.stock_quantity`, record `inventory_movements`, and insert the `audit_logs` entry atomically.
  6. Roll back completely on any failure and return a structured `INSUFFICIENT_STOCK` error naming the affected product(s) and remaining stock.

### 3. Immutable Audit Logging
- Provide a centralized `recordAuditLog(tx, { actorId, action, module, entityId, metadata })` helper invoked inside the **same DB transaction** as every state-changing operation (login/logout, product CRUD, stock adjustments, order creation/voids, user & role mutations).
- Never log sensitive secrets (passwords, JWT tokens, raw cookies) in audit logs or server logs.

### 4. Standardized Error Handling & Healthcheck
- Use typed domain errors (`UnauthorizedError`, `ForbiddenError`, `ValidationError`, `NotFoundError`, `ConflictError`, `InsufficientStockError`) mapped centrally to HTTP status codes (`401`, `403`, `400/422`, `404`, `409`). Never leak raw SQL errors or stack traces to clients.
- Expose `GET /api/health` performing a lightweight DB ping (`SELECT 1`) for Docker healthchecks and Playwright startup readiness.

---

## Database Standards (MySQL 8.4)

- **Core Normalized Tables**: `users`, `roles`, `permissions`, `role_permissions`, `sessions`, `categories`, `products`, `orders`, `order_items`, `inventory_movements`, `audit_logs`.
- **Engine & Charset**: `InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`.
- **Relational Integrity**: Explicit foreign keys, `NOT NULL` defaults where applicable, `CHECK` constraints (`stock_quantity >= 0`, `unit_price_cents >= 0`, `quantity > 0`), unique constraints (`products.sku`, `orders.receipt_number`, `orders.idempotency_key`), and `TIMESTAMP` columns (`created_at`, `updated_at`).
- **Historical Immutability**:
  - `order_items` MUST store snapshotted `product_name` and `unit_price_cents` at purchase time so future menu changes never alter past orders or receipts.
  - Never hard-delete products or users referenced by orders or audit logs; use `is_active` / `deleted_at` soft-archiving.
- **Indexing Discipline**: Index every foreign key and hot query path (`orders(created_at)`, `orders(status, created_at)`, `order_items(order_id)`, `order_items(product_id)`, `products(is_active, stock_quantity)`, `inventory_movements(product_id, created_at)`, `audit_logs(module, created_at)`, `audit_logs(user_id, created_at)`).
- **Migrations & Seeding**: All schema changes go through versioned Drizzle migrations—no ad-hoc manual DDL edits in production. Keep `seed.ts` strictly idempotent (safe to re-run without duplicating roles, permissions, users, or seeded bakery items).

---

## UI/UX & Operational POS Craft

Follow two core design craft frameworks alongside our Love Cee brand palette:
- **UI/UX Pro Max — Design Intelligence** (`https://uupm.cc/`): Apply structured design intelligence for cohesive visual style, vetted typography pairings, chart selection matched to metric type, and priority-ordered UX execution (**Accessibility -> Touch & Counter Interaction -> Layout Hierarchy -> Visual Polish**). Consult the `ui-ux-pro-max` skill whenever installed in the environment.
- **Impeccable** (`https://github.com/pbakaus/impeccable`): Apply mechanical anti-slop discipline, intentional color sparsity, surface-mode restraint, and visual verification at real shipped viewports. Consult Impeccable skills/workflows (`critique`, `audit`, `polish`, `distill`) whenever installed.

### 1. Impeccable Anti-AI-Slop & Surface Discipline
- **The Brief Wins**: Always honor Love Cee's warm artisanal bakery palette (`#9d1a1f` crimson, `#f4f0e5` cream, `#caa272` caramel) and counter POS ergonomics over generic SaaS templates.
- **Operate-Mode Precision**: A POS & Inventory workspace is an *Operate & Read* surface—ambition means **speed, clarity, tactile precision, and restraint**, not ornamental gimmicks. Keep familiar interaction patterns effortless so cashiers have zero cognitive load.
- **Eliminate Clichés**:
  - No purple-to-indigo gradients, generic glassmorphic neon cards, or decorative bloat.
  - No **card-in-card soup** (never nest bordered boxes endlessly inside boxes).
  - No **status-chip soup** (restrict badges to high-signal operational states like `Low Stock`, `Out of Stock`, `Voided`, or role tags).
  - No **typographic monotony** (avoid flat, unscaled single-weight layouts; enforce clear hierarchy with **Sora** for display/headings, **Inter** for operational UI body copy, and **JetBrains Mono** + `tabular-nums` for SKUs/receipts/prices, maintaining a strict `>= 11px` floor for metadata and `>= 14px` for operational body text).
- **Intentional Color Sparsity & Hierarchy**: Let warm cream (`#f4f0e5`) and clean card surfaces (`#fbf9f3` / `#ffffff`) carry 85%+ of the canvas; reserve `#9d1a1f` for the single primary action per view and `#caa272` for subtle highlights so the cashier's eye locks immediately onto what matters.
- **Calibrated Spacing**: Stick strictly to Tailwind's spacing scale (`4, 8, 12, 16, 24, 32, 48px`). Keep POS surfaces crisp, scannable, and clutter-free.

### 2. Purposeful Motion (Magic UI & React Bits)
- Motion in a POS app must **assist speed and clarity, never slow down a cashier**:
  - Use subtle transitions (`150ms–200ms ease-out`) for dialogs, drawers, cart updates, and hover states.
  - Reserve Magic UI / React Bits for tasteful moments: KPI number tickers on Dashboard, subtle receipt reveal, polished login card, and refined empty states.
  - Always respect `prefers-reduced-motion`.

### 3. POS Ergonomics, Accessibility & Visual Verification (UI/UX Pro Max)
- **Touch & Keyboard Ready**: Minimum `44px × 44px` hit targets on POS product cards and quantity controls; keyboard shortcuts for product search and checkout confirmation.
- **Zero Layout Shift (CLS)**: Explicit dimensions/aspect ratios on product cards, skeletons matching final layouts, and stable table column widths.
- **WCAG AA Compliance**: >= 4.5:1 contrast for body copy, >= 3:1 for UI controls/icons, semantic HTML (`<button>`, `<nav>`, `<main>`, `<table>`, `<label>`), accessible dialogs/menus, and visible `:focus-visible` rings in `#9d1a1f` / `#caa272`.
- **Complete UI States**: Every data view must handle loading (matching skeletons), empty (actionable empty state), error (recoverable retry), and permission-restricted states gracefully.
- **Visual Verification**: Inspect rendered pages at real desktop counter and tablet viewports (via browser tooling or Playwright visual checks) instead of guessing layout balance, contrast, or overflow.

---

## Testing & Verification Standards

### 1. Unit & Integration Tests (Vitest)
- Cover pure domain logic: integer money/change math, stock threshold classification, Zod validation schemas, RBAC permission evaluators, and checkout service transaction/idempotency rules.

### 2. End-to-End Tests (Playwright)
- Test critical end-to-end journeys against a seeded MySQL test database:
  - Login, invalid credentials, logout, and RBAC route/button enforcement across roles.
  - Full POS checkout -> stock deduction verified in Inventory -> receipt rendered -> order visible in Order History -> entry recorded in Audit Logs.
  - Checkout rejection when requested quantity exceeds available stock.
  - Product CRUD & live low-stock header badge updates.
  - Date-filtered Dashboard & Reports views.
- Use resilient user-facing locators (`getByRole`, `getByLabel`, `getByPlaceholder`, `getByText`); avoid brittle CSS/XPath selectors. Keep test suites isolated and deterministic.

### 3. Definition of Done (Verification Gate)
Before considering any feature complete, verify:
1. `tsc --noEmit` passes with zero errors.
2. Linter passes with zero warnings/errors.
3. Relevant Vitest unit/integration tests and Playwright E2E specs pass.
4. `next build` succeeds cleanly (including `server-only` boundary checks).

---

## Docker & DevOps Standards
- **Multi-stage Next.js `Dockerfile`** (`node:22-alpine`) using `output: 'standalone'`, running as a non-root user (`nextjs`), with a container `HEALTHCHECK` against `/api/health`.
- **Compose Topology**:
  - `docker-compose.yml` for local development (containerized MySQL 8.4 with `mysqladmin ping` healthcheck + containerized full-stack Next.js `app` with hot reload).
  - `docker-compose.prod.yml` for production deployment with `depends_on: { db: { condition: service_healthy } }`, named persistent MySQL volumes, and restart policies.
- **Environment Hygiene**: Maintain `.env.example` with all required variables documented and validated at startup via Zod; never commit `.env` files or secrets.

---

## Tooling, Component Integration & Git Rules
- When adding or modifying UI components, prioritize installed registries (**shadcn**, **reui**, **magicui**) and **React Bits** patterns before hand-rolling custom primitives.
- Verify dependencies before importing; keep builds, TypeScript (`tsc --noEmit`), linting, and tests clean and warning-free.
- **Strict Git Policy**: Do NOT commit or push automatically. The developer will inspect changes and handle git commits/pushing manually.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
