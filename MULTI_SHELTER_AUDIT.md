# Portable Multi-Shelter Architecture Audit

## Current Single-Shelter Assumptions

The recovered Render-ready application has one global operational data set. The public routes, shared layout, `Brand` component, translations, and API procedures assume that every request belongs to Mainalo. The data tables that are shelter-owned are accommodation inventory and rooms, bookings and temporary booking holds, menu items and food orders, routes, gallery items, refuge information, operational recipients and their preferences, device subscriptions linked to operational recipients, operational schedules, and delivery records. User accounts, friendships, profile settings, platform roles, and saved route ownership remain global.

| Area | Current assumption | Multi-shelter change |
|---|---|---|
| Public content | Menu, gallery, information, and routes are selected globally. | Add `shelterId` and resolve all public reads through a selected shelter context. |
| Stay and food | Availability, bookings, holds, menu selection, and orders use global inventory. | Carry `shelterId` from context into all booking/order mutations and query within it. |
| Operations | Operational recipients are globally selected and bootstrapped from one initial email. | Recipients belong to a shelter and notification dispatch requires a shelter ID. |
| Administration | A classic Admin is globally authorized and can modify all global records. | Preserve platform Admin access for now, but scope every shelter-owned query/mutation to the current shelter. A later shelter-admin membership table can limit access further. |
| Navigation | Shared layout points to root-level routes such as `/stay`. | Preserve legacy root routes as a redirect to the default shelter and add `/shelters/:slug/...` routes. |

## Existing Hard-Coded Locations

The global Mainalo name appears in the i18n brand copy, email defaults, notification titles, and bootstrap values. The conversion will move runtime shelter identity into the `shelters` record and context; the application’s historic Mainalo visual assets and placeholder default sender name remain fallback configuration until each future shelter provides its own cover assets and email identity.

## Central Context Contract

The portable server will resolve a shelter in this order: a `shelter` query parameter or `x-shelter-slug` request header, the first path segment when it is `/shelters/:slug`, then the active default shelter. The frontend will set the shelter context from the readable route. Procedures will use `ctx.shelter.id`; they will not accept arbitrary client-provided shelter IDs for ordinary operations.

## Safe Migration Approach

The migration creates the first active `mainalo-refuge` shelter, adds nullable shelter references, backfills all current shelter-owned records to that shelter, then makes shelter references non-null for newly created data. Existing Mainalo data remains available immediately after migration. A second temporary shelter is created only in sandbox validation data, not in production bootstrap code.
