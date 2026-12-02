# Price Monitor (by Smart Stack Developers) — Frontend

React 18 + TypeScript + Tailwind CSS frontend for the Competitor Price Monitoring SaaS.
It covers the public website, auth/onboarding, the customer dashboard and the super admin dashboard.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
```

## Demo logins (mock data, no backend needed)

Any email + a password of 6+ characters works. The login page also has one-click demo buttons.

| Email contains | You get |
|---|---|
| `admin`   | Super admin → `/admin` |
| `support` | Support admin (no Plans / Platform config) |
| `viewer`  | Customer, read-only workspace role |
| `manager` | Customer, manager role (no billing / team) |
| anything else | Customer, workspace owner |

## Structure

```
src/
  components/ui/       Button, Form, Display, Overlay, DataTable (design system)
  components/layout/   Shell, AppLayout, AdminLayout, PublicLayout, AuthLayout, guards
  components/charts.tsx  Recharts wrappers
  pages/public/        Home, About, Features, How it works, Pricing, FAQ, Contact, Legal, errors
  pages/auth/          Login, Register, Forgot/Reset password, Verify email, Onboarding
  pages/app/           Dashboard, Products, Competitors, Comparison, Price history, Alerts,
                       Reports, Analytics, Billing, Settings
  pages/admin/         Overview, Users, Organizations, Subscriptions, Plans, Payments,
                       Monitoring, Jobs, Failed URLs / Supported sites, Activity logs, Support, Settings
  lib/api.ts           Service layer — mirrors the REST endpoints from the spec
  mock/seed.ts         Deterministic demo data
```

## Connecting the real backend

Every screen talks only to the functions in `src/lib/api.ts`. Replace each function body with a
`fetch`/axios call to the NestJS API (same names and return shapes) and remove `src/mock`.
