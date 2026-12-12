import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { getDb } from "../server/db";
import { bookings, galleryItems, menuItems, operationalRecipients, shelters } from "../drizzle/schema";

const db = await getDb();
if (!db) throw new Error("DATABASE_URL is required for verification.");
const [mainalo, testShelter] = await Promise.all([
  db.select().from(shelters).where(eq(shelters.slug, "mainalo-refuge")).limit(1).then(rows => rows[0]),
  db.select().from(shelters).where(eq(shelters.slug, "sandbox-test-refuge")).limit(1).then(rows => rows[0]),
]);
if (!mainalo?.isDefault || !testShelter) throw new Error("Expected Mainalo default shelter and sandbox test shelter.");

const [mainaloMenu, testMenu, mainaloBookings, testBookings, mainaloRecipients, testRecipients, testGallery] = await Promise.all([
  db.select().from(menuItems).where(eq(menuItems.shelterId, mainalo.id)),
  db.select().from(menuItems).where(eq(menuItems.shelterId, testShelter.id)),
  db.select().from(bookings).where(eq(bookings.shelterId, mainalo.id)),
  db.select().from(bookings).where(eq(bookings.shelterId, testShelter.id)),
  db.select().from(operationalRecipients).where(and(eq(operationalRecipients.shelterId, mainalo.id), eq(operationalRecipients.active, true))),
  db.select().from(operationalRecipients).where(and(eq(operationalRecipients.shelterId, testShelter.id), eq(operationalRecipients.active, true))),
  db.select().from(galleryItems).where(eq(galleryItems.shelterId, testShelter.id)),
]);
if (mainaloMenu.some(item => item.shelterId !== mainalo.id) || testMenu.some(item => item.shelterId !== testShelter.id)) throw new Error("Menu isolation failed.");
if (mainaloBookings.some(item => item.shelterId !== mainalo.id) || testBookings.some(item => item.shelterId !== testShelter.id)) throw new Error("Booking isolation failed.");
if (mainaloRecipients.some(item => item.shelterId !== mainalo.id) || testRecipients.some(item => item.shelterId !== testShelter.id)) throw new Error("Recipient isolation failed.");
if (!testGallery.length) throw new Error("Expected shelter-scoped gallery record.");
console.log(JSON.stringify({ passed: true, defaultShelter: mainalo.slug, testShelter: testShelter.slug, counts: { mainaloMenu: mainaloMenu.length, testMenu: testMenu.length, mainaloBookings: mainaloBookings.length, testBookings: testBookings.length, mainaloRecipients: mainaloRecipients.length, testRecipients: testRecipients.length, testGallery: testGallery.length } }, null, 2));
