# JanSetu architecture

JanSetu is a pnpm monorepo with three workspace packages:

- `apps/web`: Next.js App Router and React UI. Public challenge reads use the REST API with clearly labelled fictional browser demo data as an offline fallback.
- `apps/api`: NestJS REST API. DTO validation uses class-validator. Cookie sessions are HTTP-only and server-managed; role guards enforce citizen, innovator, official, and administrator permissions at the API boundary.
- `packages/shared`: TypeScript role, category, lifecycle, and UI contracts shared by both apps.

PostgreSQL is accessed through Prisma's PostgreSQL adapter. The schema separates user profiles, sessions, categories, challenges, solutions, challenge reviews, solution evaluations, notifications, challenge activity, and audit logs. SQL migrations evolve the initial schema. `prisma/seed.ts` creates fictional accounts and sample civic records.

API responses use `{ data, meta }` envelopes; errors use `{ error, meta }`. The API prefix is `/api/v1`. Browser requests include credentials and use `NEXT_PUBLIC_API_URL`. `DATABASE_URL` configures the API database; `WEB_ORIGIN` and `PORT` control CORS and API listening.

When PostgreSQL is not available in local non-production mode, a few API flows use clearly labelled in-memory demo data. This mode is ephemeral and does not provide durable sessions or full database parity. Production disables demo authentication and fallback behavior.

Official decisions are always explicit actions from authenticated users with `OFFICIAL` or `ADMIN` roles. There is no AI decision service.
