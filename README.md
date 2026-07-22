# Personal Sales, Budget & Payroll Dashboard

A modern personal business dashboard that centralizes sales performance, budgeting, payroll and reporting. Built with Next.js, TypeScript, Tailwind CSS and Supabase.

## Features

- **Dashboard** — KPI cards (today/week/month sales, commission, hours, win rate, budget remaining), charts (weekly sales, revenue & commission, income vs expenses, spending pie), automatic insights and goal progress.
- **Sales** — fast manual entry with live commission calculation, searchable/sortable/paginated table, edit, delete, duplicate, status filters, CSV export.
- **Budget** — categories with progress bars and overspend warnings, expense entry, recurring flags, CSV export.
- **Payroll** — shift logging with automatic hours, gross, tax, super and net calculation, penalty multipliers, overtime, multiple employers.
- **Reports** — daily/weekly/monthly/quarterly/yearly/custom ranges, sales/budget/payroll summaries, top clients & products, largest expenses, CSV export.
- **Settings** — currency, date format, tax/super/commission defaults, light/dark theme.
- **Auth** — email/password sign in, sign up, forgot password (Supabase Auth). Row Level Security keeps each user's data private.

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Environment

`.env.local` is already configured for the connected Supabase project. To use your own project, copy `.env.example` to `.env.local` and fill in:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

### 3. Run

```bash
npm run dev
```

Open http://localhost:3000

### Demo account

A demo account with three months of sample data is pre-seeded:

- **Email:** demo@example.com
- **Password:** demo1234

Or sign up with your own email (a settings row is created automatically).

## Tests

Core calculation logic (commission, payroll pay/tax/super, budget summaries) is unit tested:

```bash
npm test
```

## Database

Supabase Postgres with Row Level Security on every table. Tables: `sales`, `expenses`, `budget_categories`, `payroll`, `employers`, `goals`, `settings`. The schema lives in `supabase/migrations/`. A trigger auto-creates a `settings` row for each new user.

## Project structure

```
src/
  app/
    (auth)/          login, signup, forgot-password
    (app)/           authenticated app shell + pages
      dashboard/     KPIs, charts, insights
      sales/         sales table + form
      budget/        categories + expenses
      payroll/       shifts + employers
      reports/       period reports + export
      settings/      preferences
  components/        shared UI (cards, modals, forms)
  lib/
    calc.ts          pure calculation functions (unit tested)
    format.ts        currency/date formatting
    csv.ts           CSV export
    supabase/        client helpers
    useData.ts       data-fetch hooks
  middleware.ts      auth guard + session refresh
```

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Supabase (Postgres + Auth) · Recharts · TanStack Table · React Hook Form + Zod · Lucide icons · Vitest

## Notes & future expansion

- Tax withholding uses a simple flat-rate estimate (configurable in Settings) — swap in ATO tax tables in `src/lib/calc.ts` for precise PAYG amounts.
- The schema and folder structure are ready for CRM, invoicing, BAS/GST tracking, multi-user support and mobile later — add tables/pages without restructuring.
