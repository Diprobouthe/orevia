import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { getDb } from "../server/db";
import { bookings, galleryItems, menuItems, operationalRecipients, shelters } from "../drizzle/schema";

const db = await getDb();
if (!db) throw new Error("DATABASE_URL is required for sandbox seed data.");

const mainalo = (await db.select().from(shelters).where(eq(shelters.slug, "mainalo-refuge")).limit(1))[0];
if (!mainalo) throw new Error("Run migrations before seeding.");

const [testShelter] = await db.insert(shelters).values({ name: "Sandbox Test Refuge", slug: "sandbox-test-refuge", shortDescription: "Temporary multi-shelter isolation test data.", region: "Sandbox", active: true, isDefault: false }).onConflictDoUpdate({ target: shelters.slug, set: { active: true } }).returning();

await db.insert(menuItems).values({ shelterId: mainalo.id, nameEl: "Δοκιμαστικό Πρωινό Μαινάλου", nameEn: "Mainalo Test Breakfast", priceCents: 700, mealPeriod: "breakfast", active: true }).onConflictDoNothing();
await db.insert(menuItems).values({ shelterId: testShelter.id, nameEl: "Δοκιμαστικό Πρωινό Δεύτερου Καταφυγίου", nameEn: "Second Refuge Test Breakfast", priceCents: 900, mealPeriod: "breakfast", active: true }).onConflictDoNothing();
await db.insert(galleryItems).values({ shelterId: testShelter.id, imageUrl: "https://example.invalid/sandbox-refuge.jpg", captionEl: "Μόνο για έλεγχο απομόνωσης", captionEn: "Isolation check only", sortOrder: 1, visible: true }).onConflictDoNothing();
await db.insert(operationalRecipients).values({ shelterId: mainalo.id, name: "Mainalo operations", email: "mainalo-ops@sandbox.local", emailEnabled: false, pushEnabled: false, active: true }).onConflictDoNothing();
await db.insert(operationalRecipients).values({ shelterId: testShelter.id, name: "Test refuge operations", email: "test-refuge-ops@sandbox.local", emailEnabled: false, pushEnabled: false, active: true }).onConflictDoNothing();
await db.insert(bookings).values({ shelterId: mainalo.id, reference: "MULTI-MAINALO-001", type: "admin", status: "confirmed", organizerName: "Mainalo isolation test", arrivalDate: "2030-01-10", departureDate: "2030-01-11", beds: 2, sofas: 0, tents: 0, adults: 2, children: 0 }).onConflictDoNothing();
await db.insert(bookings).values({ shelterId: testShelter.id, reference: "MULTI-TEST-001", type: "admin", status: "confirmed", organizerName: "Test refuge isolation test", arrivalDate: "2030-01-10", departureDate: "2030-01-11", beds: 3, sofas: 0, tents: 0, adults: 3, children: 0 }).onConflictDoNothing();

const recipientCount = await db.select().from(operationalRecipients).where(and(eq(operationalRecipients.shelterId, testShelter.id), eq(operationalRecipients.active, true)));
console.log(JSON.stringify({ mainalo: { id: mainalo.id, slug: mainalo.slug }, testShelter: { id: testShelter.id, slug: testShelter.slug }, testRecipientCount: recipientCount.length }, null, 2));
