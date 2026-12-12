# JanSetu

**Connecting People. Enabling Ideas. Transforming Communities.**

JanSetu is a non-commercial civic innovation platform for turning local concerns into structured challenges, practical ideas, transparent human review, and trackable community outcomes. It is an independent platform and does not represent a government agency.

## Included

- Responsive Next.js site with challenge discovery, filters, details, submission, sign-in, role dashboards, profile editing, notifications, transparency, and review queues.
- NestJS REST API with class-validator DTOs, cookie-backed sessions, backend role guards, pagination, filtering, consistent response/error envelopes, and lifecycle transitions.
- Prisma/PostgreSQL models and migrations for accounts/profiles/sessions, categories, challenges, solutions, reviews/evaluations, notifications, activity, and audit logs.
- Fictional Indian civic demo records covering waste, water, infrastructure, education, healthcare, environment, accessibility, and rural development.
- Local API memory and browser-storage fallbacks are explicitly labelled and are not durable. PostgreSQL mode persists records and sessions.
- Fictional pending challenge and solution reviews let reviewers exercise the human evaluation flows locally.

## Local run

Requirements: Node.js 20.19+ and pnpm 10+. PostgreSQL is required for durable data. Docker Compose is included for local PostgreSQL.

```powershell
pnpm install
Copy-Item .env.example apps/api/.env
Copy-Item .env.example apps/web/.env.local
# Set DATABASE_URL in apps/api/.env if your local PostgreSQL credentials differ.
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

The web app runs at [http://localhost:3000](http://localhost:3000); the API runs at [http://localhost:3001/api/v1](http://localhost:3001/api/v1).

The local demo login password is `JanSetuDemo!2026` for each clearly identified fictional account:

| Role | Email |
| --- | --- |
| Citizen | `citizen@demo.jansetu.local` |
| Innovator | `innovator@demo.jansetu.local` |
| Official reviewer | `official@demo.jansetu.local` |
| Administrator | `admin@demo.jansetu.local` |

These demo roles are not verified government identities. Disable local demo authentication with `DEMO_AUTH_ENABLED=false`; demo accounts are always disabled in production.

## Environment configuration

`apps/api/.env` uses `DATABASE_URL`, `DEMO_AUTH_ENABLED`, `PORT`, and `WEB_ORIGIN`. `apps/web/.env.local` uses `NEXT_PUBLIC_API_URL`. The root `.env.example` contains local defaults; do not place secrets in `NEXT_PUBLIC_*` variables.

## Checks and tests

```powershell
pnpm install --frozen-lockfile
pnpm db:generate
pnpm --filter @jansetu/api exec prisma validate
pnpm typecheck
pnpm --filter @jansetu/api test
pnpm build
```

API tests cover password hashing, session lifecycle, fictional demo-account labelling, role guard behavior, and challenge/solution review journeys. See [verification notes](docs/07-testing/verification.md) for manual responsive and accessibility checks.

## Governance

Authorized human reviewers make every official approval, decline, and solution selection. Citizen registration cannot assign official or administrator roles. Backend authorization protects review and administration operations. Public challenge endpoints omit drafts and private review notes. There are no payment, fundraising, commission, or marketplace features.
