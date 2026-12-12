# Mainalo Refuge — Portable Render Source

This independent source project preserves the Mainalo application’s booking, accommodation, food, routes, gallery, My Space/friends, classic Admin, notifications, bilingual PWA, and mobile interface. It is deliberately separate from the existing Manus deployment and contains no live data or credentials.

## Local setup

Install Node 20+ and PostgreSQL 15+. Rename `ENVIRONMENT.example.txt` to `.env` locally, add only local development values, then run:

```bash
pnpm install
pnpm db:migrate
pnpm db:bootstrap
pnpm dev
```

`pnpm db:bootstrap` creates the first independent Admin from `ADMIN_INITIAL_USERNAME` and `ADMIN_INITIAL_PASSWORD`. Change those credentials immediately through Admin settings after the first sign-in.

## External configuration later

| Capability | Required variables | Notes |
|---|---|---|
| PostgreSQL | `DATABASE_URL` | Render PostgreSQL connection string. |
| Sessions | `SESSION_SECRET`, `APP_URL` | Generate a long random secret and set the production public URL. |
| Uploads | `S3_*` | Supports Cloudflare R2, AWS S3, or another S3-compatible API. Permanent media never uses Render disk. |
| Email | `SMTP_*`, `EMAIL_FROM_*` | Optional. Booking verification and operational email require a configured SMTP service. |
| Push | `VAPID_*` | Optional. Generate new VAPID keys for the deployment. |
| Daily summaries | `SCHEDULE_SECRET` | Configure a Render Cron Job to POST `/api/scheduled/daily-summary` with `Authorization: Bearer <secret>`. |

## Sandbox import status — 2026-12-01

This archive includes the recovered portable source, multi-shelter overlay, and the first static correction pass. It has not yet passed TypeScript, unit tests, build, database migrations, or runtime acceptance tests. The GitHub workflow is the first execution gate. Do not deploy publicly until authentication and tenant isolation are validated. Public user sign-in uses a dedicated Google OAuth client with PKCE and verified identity tokens. Configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET and register APP_BASE_URL/api/auth/google/callback; live sign-in must be verified before public release. No existing account is silently linked by email. The separate classic administrator bootstrap exists but must be tested. SMTP, object storage, and push require separate configuration; never use production data in this sandbox.

The Render blueprint is now explicitly Free, separate from other services, with automatic deploy disabled. Free PostgreSQL expires after 30 days; SMTP ports and interactive shell access are unavailable on Free. The sandbox start command applies migrations and bootstraps the administrator before starting, because the free tier cannot run a one-off shell task. Keep all secrets in Render, not GitHub. Do not apply this blueprint yet.

## Render deployment (after validation)

1. Create a GitHub repository and push this directory.
2. Create the Render PostgreSQL database and web service using `render.yaml`, or connect the repository manually.
3. Add values from `ENVIRONMENT.example.txt` in Render’s environment settings. Do not commit secrets.
4. The sandbox start command runs `pnpm db:migrate` and `pnpm db:bootstrap` before starting. Confirm their success in logs.
5. Configure S3-compatible storage before uploading images.
6. Configure SMTP before enabling booking email verification and operational email.
7. Create a Render Cron Job for the daily summary endpoint after setting `SCHEDULE_SECRET`.

## Verification checklist

Run `pnpm check`, `pnpm test`, and `pnpm build`. Visit `/api/health`, verify gallery uploads resolve through S3, install the PWA from the visible Install Mainalo action, test an email-verified booking with SMTP configured, and verify My Space, friend invitations, Admin access, food, routes, and bilingual display.

## Multi-shelter operation

This portable project supports multiple isolated shelters in one PostgreSQL database. The existing Mainalo data is backfilled to the `mainalo-refuge` shelter by migration `0001_silky_sunfire.sql`. Shelter-owned data—including bookings, capacity, food orders, menus, routes, galleries, operational recipients, notification deliveries, schedules, recipes, ingredients, and procurement schedules—is filtered by the resolved shelter context. Users and friendships remain global.

Use the platform selector at `/` and shelter-specific routes such as `/shelters/mainalo-refuge`, `/shelters/mainalo-refuge/admin`, and `/shelters/another-refuge`. API requests automatically carry the active shelter slug through the `x-shelter-slug` header. `DEFAULT_SHELTER_SLUG` can select a fallback; when omitted, the database shelter marked `isDefault=true` is used.

Platform administrators can create, select, edit, activate, or set the default shelter from the existing Admin workspace. Shelter administrators are represented in `shelterAdminMembers`; global platform administrators retain cross-shelter access.

For scheduled reports, call `POST /api/scheduled/daily-summary?shelter=<shelter-slug>` with `Authorization: Bearer <SCHEDULE_SECRET>`. Configure one Render Cron or equivalent scheduled caller per shelter so each report executes and resolves recipients only within the target shelter.
