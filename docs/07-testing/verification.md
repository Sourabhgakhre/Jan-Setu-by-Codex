# Verification and tests

Run from the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm db:generate
pnpm typecheck
pnpm --filter @jansetu/api test
pnpm build
```

For database-backed verification, configure `DATABASE_URL`, start PostgreSQL, and run `pnpm db:migrate` and `pnpm db:seed`. The API tests cover password hashing, demo session issue/logout behavior, and fictional demo-account labelling. Database migration execution and full browser journey tests need PostgreSQL and a browser environment.

Manual browser review should cover the landing page, login and registration, challenge search/filter/detail, challenge and solution submission, all role dashboards, human review, notification/profile controls, and transparency. Check at desktop (1280px), tablet (768px), and mobile (390px) widths. Verify keyboard focus, form labels, menu state, readable contrast, and no horizontal overflow.

A passing build is not a substitute for live PostgreSQL-backed journey checks. Record environmental blockers alongside results.
