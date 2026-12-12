# Price Monitor — API (NestJS + PostgreSQL)

Backend for **Price Monitor**, the competitor price monitoring platform created by Smart Stack Developers.
It follows sections 10–14 of the product specification. Its endpoints match the frontend service layer (`frontend/src/lib/api.ts`).

| | |
|---|---|
| Runtime | Node 20+ (tested on Node 24), NestJS 10 |
| Database | PostgreSQL 16 via Prisma 5 |
| Queues | Redis 7 + BullMQ (separate worker process) |
| Auth | JWT access token (15 min) + rotating refresh token (7 days, httpOnly cookie, reuse detection), argon2id, TOTP 2FA for staff |
| Docs | Swagger UI at `http://localhost:4000/api/docs` (non-production) |

## Quick start

```bash
cd backend
cp .env.example .env          # then set the three secrets (32+ characters each)
docker compose up -d          # PostgreSQL + Redis
npm install
npm run db:migrate            # creates the schema
SEED_ADMIN_EMAIL=admin@yourcompany.com npm run db:seed        # plans, site rules, Super Admin
SEED_DEMO=true npm run db:seed                                # optional demo workspace
npm run dev                   # API on :4000
npm run dev:worker            # queue workers (price checks, alerts, emails, reports)
```

The compose project is named `price-monitor`. It uses ports **5436** (PostgreSQL) and **6380** (Redis), so it does not clash with other local projects on 5432/6379. `.env.example` already points to them.

To check what the scraper reads from a real page without touching the database, run `npx ts-node --transpile-only scripts/try-url.ts <product-url>`.

On Windows PowerShell, set the variable first: `$env:SEED_ADMIN_EMAIL='admin@yourcompany.com'; npm run db:seed`.

If you set no `SEED_ADMIN_PASSWORD`, the seed prints a generated password. Staff must set up 2FA (an authenticator app) at their first login.

For a single process in development, set `RUN_WORKERS_IN_API=true`. The API then also runs the workers.

### Generate secrets

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Optional services

| Variable | Without it |
|---|---|
| `RESEND_API_KEY` | Emails (verification, reset, alerts, reports) are printed to the API/worker log. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Plan changes apply directly (development mode). With Stripe, they go through Checkout. Webhooks at `POST /api/v1/webhooks/stripe` keep subscriptions and invoices in sync. Each plan needs `stripePriceMonthlyId`/`stripePriceYearlyId`, which you set in Admin → Plans. |

## Architecture

```
src/
  main.ts                 API: helmet, CORS, cookies, /api/v1 prefix, validation, Swagger
  worker.ts               worker process (BullMQ consumers + schedulers)
  app.module.ts           global guards (throttle → auth/roles/org/subscription), interceptors, filter
  config/env.ts           zod-validated environment
  common/                 errors, guards, decorators, money & price parsing, SSRF checks, CSV/XLSX helpers
  modules/
    auth/                 register, login, 2FA, refresh rotation, verify email, reset password, invites
    account/              profile, sessions, organization, members, API keys
    catalog/              products (+import/export/history), competitors, competitor URLs, dashboard, comparison, analytics
    monitoring/           safe fetcher, robots.txt, extraction pipeline, check runner, scheduler
    alerts/               alert rules & overrides, evaluation, notification fan-out
    notifications/        in-app feed, email delivery, daily digests
    reports/              CSV/XLSX reports, schedules, 30-day retention
    billing/              plans, subscription, Stripe checkout/portal/webhooks, plan limits
    public/               health, platform status, public plans, contact form, newsletter
    admin/                staff panel: overview, users, organizations, subscriptions, coupons, plans,
                          payments, monitoring, jobs, failed URLs, site rules (versioned), logs, tickets, settings
  worker/                 queue consumers: price-check, alert-evaluate, notifications, reports, maintenance
prisma/schema.prisma      all tables from spec §13 (+ site rule versions, API keys, tokens, newsletter)
```

### Request pipeline

1. **Throttler**: 120 requests per minute per IP by default. Login allows 5 per minute; contact allows 5 per hour.
2. **AccessGuard**, which checks in this order:
   1. A JWT or `pw_live_…` API key.
   2. Platform role (`/admin/*`).
   3. Workspace membership. The `X-Organization-Id` header picks the workspace; without it, the first workspace is used.
   4. Workspace role (`OWNER` > `MANAGER` > `VIEWER`).
   5. Subscription access (trial, active, or within the grace period).
   6. Maintenance mode.
3. **ValidationPipe**: class-validator DTOs; unknown fields are stripped.
4. **Interceptors**:
   - Every response is shaped `{ data, meta? }`.
   - Every successful write is recorded in `activity_logs`, with secrets redacted.
5. **Errors** are always `{ statusCode, code, message, details? }`. Example codes: `PLAN_LIMIT_REACHED`, `DUPLICATE_SKU`, `URL_NOT_ALLOWED`, `SUBSCRIPTION_REQUIRED`.

Money is stored as `numeric(12,2)`. The API returns it as JSON numbers so the existing frontend can use it directly.

### Price checks

- **Scheduler**: every minute, the maintenance `tick` claims due URLs with `FOR UPDATE SKIP LOCKED` and enqueues `price-check` jobs. The job id is `cp:<id>:<minute>`, so a URL is never queued twice. The next check time includes ±5% jitter.
- **Politeness**:
  - At most N requests per minute per domain (site rule, or 10 by default), enforced through Redis.
  - robots.txt is respected.
  - Requests send a clear User-Agent.
- **Safety (SSRF)**:
  - Only http/https on the standard ports.
  - Hosts must resolve to public IPs only; this is checked again on every redirect, up to 5 redirects.
  - 20 s timeout and a 5 MB body cap.
- **Extraction**, first hit wins:
  1. The site rule's CSS selectors.
  2. JSON-LD `Product`/`Offer`.
  3. Meta tags (`product:price:amount`, `og:price:amount`, `itemprop=price`).

  Prices are parsed with locale awareness (`1.299,00` and `1,299.00` both read as 1299).
- **Validation**:
  - A change of more than 70% is marked suspect, and the URL is re-checked after 10 minutes. The new price is accepted only if the second check matches.
- **Storage**:
  - Every check is written to `price_checks`.
  - `price_history` gets a row only when the price or stock changes, plus one snapshot per day.
- **Failures**:
  - Transient errors are retried 3 times with exponential backoff.
  - After `failureThreshold` failures in a row, the URL becomes `FAILING` and the workspace gets a `MONITORING_FAILURE` alert.
- **Nightly clean-up** (03:00 UTC) deletes:
  - Expired reports.
  - Raw checks older than 90 days.
  - History older than each plan's retention period.
  - Expired tokens.

Sites that render prices only with JavaScript (`requiresJs`) need a headless browser step, which is not included. Those URLs report `PRICE_NOT_FOUND` with a hint. The extension point is `MonitoringService.fetchAndExtract`.

## Main endpoints (`/api/v1`)

| Area | Endpoints |
|---|---|
| Auth | `POST auth/register · login · 2fa/setup · 2fa/verify · refresh · logout · verify-email · resend-verification · forgot-password · reset-password · accept-invite`, `GET auth/me` |
| Account | `PATCH users/me`, `PATCH users/me/password · preferences`, `GET/DELETE users/me/sessions[/:id]`, `GET/PATCH organizations/current`, `GET/POST/PATCH/DELETE organizations/current/members[/:id]`, `GET/POST/DELETE api-keys[/:id]` |
| Products | `GET products` (paged, `search`, `category`, `position`, `sort`), `GET products/categories · usage · export?format=csv\|xlsx`, `GET/PATCH/DELETE products/:id`, `GET products/:id/history?days=` · `competitors`, `POST products · products/import · products/bulk · products/delete · products/:id/competitors` |
| Competitors | `GET/POST competitors`, `GET/PATCH/DELETE competitors/:id`, `GET competitors/:id/products` |
| Competitor URLs | `POST competitor-products/validate`, `PATCH/DELETE competitor-products/:id`, `POST competitor-products/:id/check-now`, `GET competitor-products/:id/checks` |
| Insights | `GET dashboard/summary · trends?days= · recent-changes?limit=`, `GET comparison`, `GET analytics/overview?days=` |
| Alerts | `GET alerts` (paged), `GET alerts/unread-count`, `PATCH alerts/:id/read`, `POST alerts/read-all`, `GET/PUT alerts/settings` |
| Notifications | `GET notifications`, `GET notifications/unread-count`, `PATCH notifications/:id/read`, `POST notifications/read-all` |
| Reports | `GET/POST reports`, `POST reports/:id/regenerate`, `GET reports/:id/download`, `DELETE reports/:id`, `GET/PUT reports/schedules`, `DELETE reports/schedules/:id` |
| Billing | `GET billing/plans · subscription · payments`, `POST billing/change-plan · cancel · resume · portal · payments/:id/retry`, `POST webhooks/stripe` |
| Public | `GET health · platform/status · plans`, `POST contact · newsletter` |
| Admin | `GET admin/overview`, `admin/users[/:id]` (+ `status`, `actions`, `DELETE`), `POST admin/staff`, `admin/organizations[/:id]` (+ `pause-monitoring`/`resume-monitoring`), `admin/subscriptions` (+ `coupon`, `cancel`, `PATCH`), `GET admin/coupons`, `admin/plans` (`PUT`, `PATCH order`, `PATCH :id/archive`), `admin/payments` (+ `refund`), `GET admin/monitoring · jobs · failed-urls` (+ `actions`), `admin/sites` (`PUT`, `versions`, `test`, `DELETE`), `GET admin/logs`, `admin/tickets[/:id]` (+ `messages`, `PATCH`), `GET/PUT admin/settings` |

Support Admins can read everything in the admin panel and handle tickets, users, organizations, jobs and site rules. Money actions, plans, staff creation, user deletion and platform settings are limited to Super Admins.

## Scripts

| Script | |
|---|---|
| `npm run dev` / `dev:worker` | watch mode |
| `npm run build` then `npm start` / `npm run start:worker` | production |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | unit tests (price parsing, extraction) |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:reset` | Prisma |
