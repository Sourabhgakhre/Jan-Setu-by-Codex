# Demo authentication and privacy

Local demo accounts are fictional seeded records for product demonstration only. They do not establish a verified identity or real-world official authority. Registration is restricted to Citizen and Innovator roles. Official and Administrator roles are assigned through authorized administration.

Authentication uses a server-managed session cookie with HttpOnly, SameSite=Lax, path scoping, and Secure in production. The API stores a hash of the bearer token in the Session table and checks expiry on requests. Passwords use scrypt hashes. Role guards operate on the authenticated server-side user, not caller-supplied role headers.

Private drafts and internal reviewer notes are excluded from public endpoints. Profile data is user-scoped; administrator endpoints require the ADMIN role. Review/evaluation decisions, status changes, submissions, and role changes generate audit records when PostgreSQL is available.

Local development can use in-memory fallback data when PostgreSQL is unavailable; it is explicitly non-durable. `DEMO_AUTH_ENABLED=false` disables this fallback, and production mode never exposes demo accounts.
