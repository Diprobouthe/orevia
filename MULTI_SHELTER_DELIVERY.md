# Portable Multi-Shelter Delivery

This patch converts the **Render-ready portable Mainalo application** into a multi-shelter platform. It does not modify the Manus-native project or include sandbox PostgreSQL data, credentials, logs, dependencies, or build artifacts.

## Apply Order

Apply the supplied source files to the same portable-source baseline, then run the migrations in numerical order. The relevant migration sequence is:

| Migration | Purpose |
|---|---|
| `0001_silky_sunfire.sql` | Creates `shelters`, backfills existing Mainalo records, and adds shelter ownership fields and indexes. |
| `0002_violet_hobgoblin.sql` | Corrects the portable PostgreSQL user last-sign-in column needed by the classic Admin bootstrap flow. |
| `0003_huge_hiroim.sql` | Adds shelter-scoped ingredients, recipes, recipe ingredients, and procurement report schedules. |

Run `pnpm db:migrate` after setting `DATABASE_URL`. Use `pnpm db:bootstrap` to create the initial classic Admin when needed.

## Environment

`APP_BASE_URL` is the public deployment origin. `DEFAULT_SHELTER_SLUG` is optional; when blank, the shelter whose `isDefault` field is true is used. Keep all values in `ENVIRONMENT.example.txt` as placeholders until deploying.

## Validation

The patch includes the following isolated PostgreSQL sandbox checks:

```bash
pnpm sandbox:seed-multishelter
pnpm sandbox:verify-multishelter
pnpm sandbox:verify-shelter-context
pnpm build
```

The scheduler endpoint is shelter-scoped:

```text
POST /api/scheduled/daily-summary?shelter=<shelter-slug>
Authorization: Bearer <SCHEDULE_SECRET>
```

Configure one scheduled caller per shelter. Each call resolves only that shelter's schedule, operational recipients, bookings, and food data.
