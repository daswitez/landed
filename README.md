# Landed

Furnished mid- and long-term rentals in Lisbon and Porto for people moving from abroad. Every home is visited by an agent, prices are shown all-in, and the whole process — search, video visit, documents, lease — happens online, in English, Portuguese or Spanish.

> Portfolio project. All homes, people and companies in the demo are fictional.

**Try it:** open `/es/sign-in` → **Probar la demo** and sign in as a tenant, an agent or an admin (no sign-up). Demo accounts can't delete anything or send real emails, and the demo resets every night.

## What it does

**For people looking for a home**
- Search by neighbourhood or by commute time to a workplace or university (map + list, filters, currency estimates with daily ECB rates).
- Home pages with a full-screen photo viewer, real costs, documents needed and the agent who visited it.
- **Book a video visit in one step**: free 30-minute slots of the agent, shown in the visitor's time zone, with a calendar invite (.ics) and reminders.
- **AI assistant** (DeepSeek) that understands the page, recommends real homes, offers free slots and books the visit. Rate-limited per IP, token-capped, and restricted to real-estate topics.
- Account: saved homes, search alerts, documents upload, requests and visits (cancel / ask for another time), and the current lease with its papers.

**For the team (panel)**
- Inbox with list and by-status board, "for today" (unanswered > 24 h, follow-ups due), next steps, and replies from templates in the person's language.
- Agenda with weekly working hours, no double booking (database exclusion constraint), reschedule with updated invites.
- Homes workflow (draft → review → published → rented / archived), photos, owners, rentals wizard with document uploads (also for tenants without an account), metrics, email log, team and commission.

## Stack

- **Next.js 16** (App Router, Cache Components / PPR, Turbopack), React, TypeScript, Tailwind CSS v4.
- **Supabase**: Postgres with Row Level Security everywhere, Auth, private and public Storage buckets.
- Email over **SMTP** (e.g. Gmail), **Brevo** or **Resend** (optional), **DeepSeek** for the assistant, **TravelTime** for transit times (optional).
- **Playwright** + **axe** end-to-end tests (flows, API guards, WCAG 2.1 AA, no sideways scroll on phones).
- Vercel (hosting + cron jobs).

## Design decisions worth a look

- **The browser never talks to Supabase directly.** All reads and writes go through `/api/*`; keys never reach the client, sessions are httpOnly cookies, and every write checks the origin (CSRF).
- **RLS is the source of truth.** The API adds clearer errors, but agents can only edit their own homes, tenants only see their own data, documents live in a private bucket with per-user folders and short-lived signed links.
- **Shared rate limits** in Postgres (hashed keys, no raw IPs), so limits hold across serverless instances.
- **Public demo safety**: demo staff see real people's details masked, can't open real documents, and every email they trigger is simulated.
- **Time zones**: agents work in Lisbon time; every person sees and receives times in their own zone (`Intl`, no libraries).
- **Accessible, native UI**: `<dialog>`, `<details>`, radios in `<fieldset>`, scroll-snap carousels; tested with axe and at 375 px.

## Run it locally

```bash
pnpm install
cp .env.example .env.local      # fill in Supabase (required) and the optional keys
# Supabase SQL editor: run every file in supabase/migrations in order, then supabase/seed_listings.sql
pnpm seed:demo                  # demo accounts + sample data (adds DEMO_PASSWORD if missing)
pnpm dev --port 3100
```

Checks: `pnpm lint`, `npx tsc --noEmit`, `pnpm build`, `pnpm test:e2e` (uses your installed Chrome).

## Deploy (Vercel)

1. Import the repository in Vercel and add the variables from `.env.example` (`SITE_URL` = your production URL).
2. Supabase → Authentication → URL configuration: set the Site URL to the production URL and add `https://<domain>/api/auth/callback` and `https://<domain>/api/auth/confirm` as redirect URLs.
3. Cron jobs are in `vercel.json`: demo reset at 03:00 and visit reminders at 08:00 (UTC). Both require `CRON_SECRET`.
4. Email: without `SMTP_*`, `BREVO_API_KEY` or `RESEND_API_KEY` emails are logged as "simulated". SMTP works with a Gmail app password (`smtp.gmail.com`, port 465). Brevo works without a domain (verify one sender address and use it as `EMAIL_FROM`); Resend needs a verified domain. For sign-up and password emails, set the same provider as custom SMTP in Supabase → Authentication → Emails.

## Project map

```
src/app/[lang]/        pages (es, en, pt): home, apartments, neighborhoods, account, panel…
src/app/api/           every server action: auth, leads, visits, slots, rentals, documents, assistant, cron
src/lib/server/        Supabase clients, email + templates, slots, visits, demo seed, rate limits
src/components/        UI by area (homes, apartment, account, panel, assistant)
supabase/migrations/   schema, RLS policies and functions, in order
e2e/                   Playwright tests
```
