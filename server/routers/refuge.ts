import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, gt, inArray, isNull, like, lt, ne, or, sql, sum } from "drizzle-orm";
import { parse as parseCookie } from "cookie";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  accommodationInventory,
  bookingAllocations,
  bookingGuests,
  bookingVerificationHolds,
  bookings,
  classicAdminCredentials,
  deviceSubscriptions,
  foodOrderItems,
  foodOrders,
  friendships,
  galleryItems,
  menuItems,
  notificationCategories,
  notificationDeliveries,
  operationalRecipientPreferences,
  operationalRecipients,
  operationalRecipientCategories,
  operationalSchedules,
  rooms,
  refugeInformation,
  routes,
  savedRoutes,
  shelters,
  shelterAdminMembers,
  userRoles,
  users,
} from "../../drizzle/schema";
import { BOOKING_HOLD_MINUTES, MAX_BOOKING_VERIFICATION_ATTEMPTS, createVerificationCode, hashVerificationCode, verificationExpiry } from "../bookingVerification";
import { ensureClassicAdminCredential, hashAdminPassword, verifyAdminPassword } from "../classicAdmin";
import { getDb } from "../db";
import { getSmtpStatus, sendOperationalEmail, verifySmtpTransport } from "../operationalEmail";
import { dispatchOperationalNotification } from "../operationalNotifications";
import { getPushStatus } from "../operationalPush";
import { createHeartbeatJob, updateHeartbeatJob } from "../_core/heartbeat";
import { adminProcedure, platformAdminProcedure, protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { COOKIE_NAME } from "../../shared/const";
import { getSessionCookieOptions } from "../_core/cookies";
import { sdk } from "../_core/sdk";

const dateInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const accommodationInput = z.object({ beds: z.number().int().min(0), sofas: z.number().int().min(0), tents: z.number().int().min(0) });
const guestInput = z.object({ name: z.string().trim().min(1).max(180).optional(), accommodationType: z.enum(["bed", "sofa", "tent"]) });

const fixedRooms = [
  { code: "room-1", nameEl: "Δωμάτιο 1", nameEn: "Room 1", bedCapacity: 8, sortOrder: 1 },
  { code: "room-2", nameEl: "Δωμάτιο 2", nameEn: "Room 2", bedCapacity: 8, sortOrder: 2 },
  { code: "room-3", nameEl: "Δωμάτιο 3", nameEn: "Room 3", bedCapacity: 8, sortOrder: 3 },
  { code: "room-4", nameEl: "Δωμάτιο 4", nameEn: "Room 4", bedCapacity: 6, sortOrder: 4 },
  { code: "room-5", nameEl: "Δωμάτιο 5", nameEn: "Room 5", bedCapacity: 4, sortOrder: 5 },
];

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;

function requireShelterId(ctx: { shelter: { id: number } | null }) {
  if (!ctx.shelter?.id) throw new TRPCError({ code: "NOT_FOUND", message: "Το καταφύγιο δεν βρέθηκε ή δεν είναι ενεργό." });
  return ctx.shelter.id;
}

async function requireShelterBooking(db: Database, shelterId: number, bookingId: number) {
  const booking = (await db.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.id, bookingId), eq(bookings.shelterId, shelterId))).limit(1))[0];
  if (!booking) throw new TRPCError({ code: "NOT_FOUND" });
  return booking;
}

async function requireDb(): Promise<Database> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Η βάση δεδομένων δεν είναι διαθέσιμη." });
  return db;
}

function toDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new TRPCError({ code: "BAD_REQUEST", message: "Μη έγκυρη ημερομηνία." });
  return value;
}

function tomorrowDate() {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

export function validateStay(arrival: string, departure: string) {
  if (toDate(departure) <= toDate(arrival)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Η αναχώρηση πρέπει να είναι μετά την άφιξη." });
  }
}

export function requestedTotal(input: z.infer<typeof accommodationInput>) {
  return input.beds + input.sofas + input.tents;
}

async function ensureOperationalSetup(db: Database, shelterId: number) {
  for (const room of fixedRooms) {
    await db.insert(rooms).values({ ...room, shelterId }).onConflictDoNothing();
  }
  for (const item of [
    { code: "sofa" as const, nameEl: "Καναπέδες", nameEn: "Sofas", capacity: 8, isUnlimited: false },
    { code: "tent" as const, nameEl: "Σκηνές", nameEn: "Tents", capacity: 0, isUnlimited: true },
  ]) {
    await db.insert(accommodationInventory).values({ ...item, shelterId }).onConflictDoNothing();
  }
  for (const category of [
    { code: "booking", labelEl: "Κρατήσεις", labelEn: "Bookings" },
    { code: "food", labelEl: "Φαγητό", labelEn: "Food" },
    { code: "capacity", labelEl: "Πληρότητα", labelEn: "Capacity" },
    { code: "daily-summary", labelEl: "Ημερήσια σύνοψη", labelEn: "Daily summary" },
  ]) {
    await db.insert(notificationCategories).values(category).onConflictDoNothing();
  }
}

async function ensureInitialOperationalRecipient(db: Database, shelterId: number) {
  await ensureOperationalSetup(db, shelterId);

}

async function getAvailability(db: Database, shelterId: number, arrival: string, departure: string, excludeHoldToken?: string, excludeBookingId?: number) {
  await ensureOperationalSetup(db, shelterId);
  validateStay(arrival, departure);
  const [roomRows, inventoryRows, overlapping, activeHolds] = await Promise.all([
    db.select().from(rooms).where(and(eq(rooms.shelterId, shelterId), eq(rooms.active, true))),
    db.select().from(accommodationInventory).where(and(eq(accommodationInventory.shelterId, shelterId), eq(accommodationInventory.active, true))),
    db.select().from(bookings).where(and(eq(bookings.shelterId, shelterId), ne(bookings.status, "cancelled"), lt(bookings.arrivalDate, toDate(departure)), gt(bookings.departureDate, toDate(arrival)), excludeBookingId ? ne(bookings.id, excludeBookingId) : undefined)),
    db.select().from(bookingVerificationHolds).where(and(eq(bookingVerificationHolds.shelterId, shelterId), gt(bookingVerificationHolds.expiresAt, new Date()), lt(bookingVerificationHolds.arrivalDate, toDate(departure)), gt(bookingVerificationHolds.departureDate, toDate(arrival)), excludeHoldToken ? ne(bookingVerificationHolds.token, excludeHoldToken) : undefined)),
  ]);
  const used = [...overlapping, ...activeHolds].reduce(
    (total, booking) => ({ beds: total.beds + booking.beds, sofas: total.sofas + booking.sofas, tents: total.tents + booking.tents }),
    { beds: 0, sofas: 0, tents: 0 },
  );
  const sofa = inventoryRows.find(item => item.code === "sofa");
  const tent = inventoryRows.find(item => item.code === "tent");
  const capacity = { beds: roomRows.reduce((total, room) => total + room.bedCapacity, 0), sofas: sofa?.capacity ?? 8, tents: tent?.capacity ?? 0 };
  return {
    capacity,
    used,
    available: {
      beds: Math.max(0, capacity.beds - used.beds),
      sofas: Math.max(0, capacity.sofas - used.sofas),
      tents: tent?.isUnlimited ? null : Math.max(0, capacity.tents - used.tents),
    },
    tentUnlimited: tent?.isUnlimited ?? true,
  };
}

export async function assertCapacity(db: Database, shelterId: number, arrival: string, departure: string, requested: z.infer<typeof accommodationInput>, excludeHoldToken?: string, excludeBookingId?: number) {
  if (requestedTotal(requested) < 1) throw new TRPCError({ code: "BAD_REQUEST", message: "Επιλέξτε τουλάχιστον μία θέση διαμονής." });
  const availability = await getAvailability(db, shelterId, arrival, departure, excludeHoldToken, excludeBookingId);
  if (requested.beds > availability.available.beds || requested.sofas > availability.available.sofas || (availability.available.tents !== null && requested.tents > availability.available.tents)) {
    throw new TRPCError({ code: "CONFLICT", message: "Η επιλεγμένη διαμονή δεν είναι διαθέσιμη για αυτές τις ημερομηνίες." });
  }
  return availability;
}

function normalizedGuests(requested: z.infer<typeof accommodationInput>, inputGuests: z.infer<typeof guestInput>[], organizerName: string, organizerUserId?: number) {
  const types = ([
    ...Array.from({ length: requested.beds }, () => "bed" as const),
    ...Array.from({ length: requested.sofas }, () => "sofa" as const),
    ...Array.from({ length: requested.tents }, () => "tent" as const),
  ]);
  const remaining = [...inputGuests];
  const result = types.map((accommodationType, index) => {
    const matchIndex = remaining.findIndex(guest => guest.accommodationType === accommodationType);
    const guest = matchIndex >= 0 ? remaining.splice(matchIndex, 1)[0] : undefined;
    return {
      name: guest?.name ?? (index === 0 ? organizerName : null),
      accommodationType,
      userId: index === 0 ? organizerUserId ?? null : null,
      isOrganizer: index === 0,
    };
  });
  if (remaining.length > 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Οι επισκέπτες δεν αντιστοιχούν στον επιλεγμένο τύπο διαμονής." });
  return result;
}

export async function createBookingRecord(
  db: Database,
  payload: {
    shelterId: number;
    type: "individual" | "group" | "admin";
    ownerUserId?: number | null;
    groupName?: string | null;
    organizerName: string;
    organizerEmail?: string | null;
    organizerPhone?: string | null;
    arrivalDate: string;
    departureDate: string;
    accommodation: z.infer<typeof accommodationInput>;
    adults?: number;
    children?: number;
    allocationPreference?: string | null;
    notes?: string | null;
    guests: z.infer<typeof guestInput>[];
    status?: "pending" | "confirmed";
    excludeHoldToken?: string;
  },
) {
  await assertCapacity(db, payload.shelterId, payload.arrivalDate, payload.departureDate, payload.accommodation, payload.excludeHoldToken);
  const reference = `MR-${nanoid(7).toUpperCase()}`;
  const invitationToken = payload.type === "group" ? nanoid(20) : null;
  const managementToken = payload.type === "group" ? nanoid(32) : null;
  const [result] = await db.insert(bookings).values({
    shelterId: payload.shelterId,
    reference,
    type: payload.type,
    ownerUserId: payload.ownerUserId ?? null,
    groupName: payload.groupName ?? null,
    organizerName: payload.organizerName,
    organizerEmail: payload.organizerEmail ?? null,
    organizerPhone: payload.organizerPhone ?? null,
    arrivalDate: toDate(payload.arrivalDate),
    departureDate: toDate(payload.departureDate),
    beds: payload.accommodation.beds,
    sofas: payload.accommodation.sofas,
    tents: payload.accommodation.tents,
    adults: payload.adults ?? 0,
    children: payload.children ?? 0,
    allocationPreference: payload.allocationPreference ?? null,
    notes: payload.notes ?? null,
    status: payload.status ?? "confirmed",
    invitationToken,
    managementToken,
  }).returning({ id: bookings.id });
  const bookingId = result.id;
  const guests = normalizedGuests(payload.accommodation, payload.guests, payload.organizerName, payload.ownerUserId ?? undefined);
  await db.insert(bookingGuests).values(guests.map(guest => ({ ...guest, bookingId })));
  const notification = await dispatchOperationalNotification({ shelterId: payload.shelterId, categoryCode: "booking", title: "Mainalo Refuge — επιβεβαιωμένη κράτηση", content: formatConfirmedBookingDetails({ reference, organizerName: payload.organizerName, organizerEmail: payload.organizerEmail ?? null, organizerPhone: payload.organizerPhone ?? null, arrivalDate: payload.arrivalDate, departureDate: payload.departureDate, accommodation: payload.accommodation, notes: payload.notes ?? null }) });
  return { id: bookingId, reference, invitationToken, managementToken, notification };
}

export function formatConfirmedBookingDetails(input: { reference: string; organizerName: string; organizerEmail: string | null; organizerPhone: string | null; arrivalDate: string; departureDate: string; accommodation: z.infer<typeof accommodationInput>; notes: string | null }) {
  return [`Κωδικός: ${input.reference}`, `Επισκέπτης: ${input.organizerName}`, `Τηλέφωνο: ${input.organizerPhone ?? "—"}`, `Email: ${input.organizerEmail ?? "—"}`, `Άφιξη: ${input.arrivalDate}`, `Αναχώρηση: ${input.departureDate}`, `Επισκέπτες: ${requestedTotal(input.accommodation)}`, `Διαμονή: ${input.accommodation.beds} κρεβάτια, ${input.accommodation.sofas} καναπέδες, ${input.accommodation.tents} σκηνές`, `Σημειώσεις: ${input.notes || "—"}`].join("\n");
}

const bookingContactInput = z.object({ organizerName: z.string().trim().min(2).max(180), organizerEmail: z.string().email(), organizerPhone: z.string().trim().min(6).max(48) });
const bookingRequestInput = z.object({ arrivalDate: dateInput, departureDate: dateInput, accommodation: accommodationInput, guests: z.array(guestInput).default([]), allocationPreference: z.string().max(1000).optional(), notes: z.string().max(3000).optional() });

async function createVerificationHold(db: Database, payload: { shelterId: number; type: "individual" | "group"; ownerUserId?: number | null; groupName?: string | null; organizerName: string; organizerEmail: string; organizerPhone: string; arrivalDate: string; departureDate: string; accommodation: z.infer<typeof accommodationInput>; adults?: number; children?: number; allocationPreference?: string; notes?: string; guests: z.infer<typeof guestInput>[] }) {
  await db.delete(bookingVerificationHolds).where(lt(bookingVerificationHolds.expiresAt, new Date()));
  await assertCapacity(db, payload.shelterId, payload.arrivalDate, payload.departureDate, payload.accommodation);
  const token = nanoid(32);
  const code = createVerificationCode();
  const expiresAt = verificationExpiry();
  const [created] = await db.insert(bookingVerificationHolds).values({ shelterId: payload.shelterId, token, codeHash: hashVerificationCode(code), ownerUserId: payload.ownerUserId ?? null, type: payload.type, groupName: payload.groupName ?? null, organizerName: payload.organizerName, organizerEmail: payload.organizerEmail, organizerPhone: payload.organizerPhone, arrivalDate: toDate(payload.arrivalDate), departureDate: toDate(payload.departureDate), beds: payload.accommodation.beds, sofas: payload.accommodation.sofas, tents: payload.accommodation.tents, adults: payload.adults ?? 0, children: payload.children ?? 0, allocationPreference: payload.allocationPreference ?? null, notes: payload.notes ?? null, guests: payload.guests, expiresAt }).returning({ id: bookingVerificationHolds.id });
  const delivery = await sendOperationalEmail({ to: payload.organizerEmail, subject: "Mainalo Refuge — κωδικός επιβεβαίωσης κράτησης", text: `Ο κωδικός επιβεβαίωσής σας είναι: ${code}\n\nΟ κωδικός λήγει σε ${BOOKING_HOLD_MINUTES} λεπτά.` });
  if (delivery.status !== "sent") {
    await db.delete(bookingVerificationHolds).where(eq(bookingVerificationHolds.id, created.id));
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Δεν ήταν δυνατή η αποστολή κωδικού επιβεβαίωσης." });
  }
  return { verificationToken: token, expiresAt };
}

async function confirmVerificationHold(db: Database, shelterId: number, verificationToken: string, code: string) {
  const hold = (await db.select().from(bookingVerificationHolds).where(and(eq(bookingVerificationHolds.shelterId, shelterId), eq(bookingVerificationHolds.token, verificationToken))).limit(1))[0];
  if (!hold || hold.expiresAt <= new Date()) {
    if (hold) await db.delete(bookingVerificationHolds).where(eq(bookingVerificationHolds.id, hold.id));
    throw new TRPCError({ code: "BAD_REQUEST", message: "Ο χρόνος επιβεβαίωσης έληξε. Δημιουργήστε νέα κράτηση." });
  }
  if (hold.attempts >= MAX_BOOKING_VERIFICATION_ATTEMPTS) {
    await db.delete(bookingVerificationHolds).where(eq(bookingVerificationHolds.id, hold.id));
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Έγιναν πολλές λανθασμένες προσπάθειες. Δημιουργήστε νέα κράτηση." });
  }
  if (hashVerificationCode(code) !== hold.codeHash) {
    await db.update(bookingVerificationHolds).set({ attempts: hold.attempts + 1 }).where(eq(bookingVerificationHolds.id, hold.id));
    throw new TRPCError({ code: "BAD_REQUEST", message: "Ο κωδικός επιβεβαίωσης δεν είναι σωστός." });
  }
  const booking = await createBookingRecord(db, { shelterId, type: hold.type, ownerUserId: hold.ownerUserId, groupName: hold.groupName, organizerName: hold.organizerName, organizerEmail: hold.organizerEmail, organizerPhone: hold.organizerPhone, arrivalDate: hold.arrivalDate, departureDate: hold.departureDate, accommodation: { beds: hold.beds, sofas: hold.sofas, tents: hold.tents }, adults: hold.adults, children: hold.children, allocationPreference: hold.allocationPreference ?? undefined, notes: hold.notes ?? undefined, guests: Array.isArray(hold.guests) ? hold.guests as z.infer<typeof guestInput>[] : [], excludeHoldToken: hold.token });
  if (hold.ownerUserId) await db.update(users).set({ phone: hold.organizerPhone, emailVerified: true }).where(eq(users.id, hold.ownerUserId));
  await db.delete(bookingVerificationHolds).where(eq(bookingVerificationHolds.id, hold.id));
  return booking;
}

async function requireBookingAccess(db: Database, bookingId: number, userId: number, isAdmin: boolean) {
  const booking = (await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1))[0];
  if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "Η κράτηση δεν βρέθηκε." });
  if (!isAdmin && booking.ownerUserId !== userId) throw new TRPCError({ code: "FORBIDDEN", message: "Δεν έχετε πρόσβαση σε αυτή την κράτηση." });
  return booking;
}

export async function dailySummary(db: Database, shelterId: number, date: string) {
  await ensureOperationalSetup(db, shelterId);
  const day = toDate(date);
  const nextDay = new Date(day);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const active = await db.select().from(bookings).where(and(eq(bookings.shelterId, shelterId), ne(bookings.status, "cancelled"), lt(bookings.arrivalDate, nextDay.toISOString().slice(0, 10)), gt(bookings.departureDate, day)));
  const arrivals = active.filter(booking => booking.arrivalDate === date);
  const departures = active.filter(booking => booking.departureDate === date);
  const food = await db
    .select({ id: menuItems.id, nameEl: menuItems.nameEl, nameEn: menuItems.nameEn, quantity: sum(foodOrderItems.quantity) })
    .from(foodOrderItems)
    .innerJoin(foodOrders, eq(foodOrderItems.foodOrderId, foodOrders.id))
    .innerJoin(menuItems, eq(foodOrderItems.menuItemId, menuItems.id))
    .where(and(eq(foodOrders.shelterId, shelterId), eq(foodOrders.serviceDate, day), ne(foodOrders.status, "cancelled")))
    .groupBy(menuItems.id, menuItems.nameEl, menuItems.nameEn);
  return {
    date,
    occupancy: active.reduce((total, booking) => ({ people: total.people + booking.beds + booking.sofas + booking.tents, beds: total.beds + booking.beds, sofas: total.sofas + booking.sofas, tents: total.tents + booking.tents }), { people: 0, beds: 0, sofas: 0, tents: 0 }),
    arrivals: arrivals.reduce((total, booking) => total + booking.beds + booking.sofas + booking.tents, 0),
    departures: departures.reduce((total, booking) => total + booking.beds + booking.sofas + booking.tents, 0),
    groups: active.filter(booking => booking.type === "group").map(booking => ({ id: booking.id, name: booking.groupName ?? booking.organizerName, people: booking.beds + booking.sofas + booking.tents })),
    food: food.map(item => ({ ...item, quantity: Number(item.quantity ?? 0) })),
  };
}

export function formatDailySummaryContent(summary: { occupancy: { people: number; beds: number; sofas: number; tents: number }; arrivals: number; departures: number; groups: Array<{ name: string; people: number }>; food: Array<{ nameEl: string; quantity: number }> }) {
  const food = summary.food.length ? summary.food.map(item => `${item.quantity} ${item.nameEl}`).join(", ") : "Δεν υπάρχουν παραγγελίες φαγητού.";
  const groups = summary.groups.length ? summary.groups.map(group => `${group.name} (${group.people})`).join(", ") : "Δεν υπάρχουν ενεργές ομάδες.";
  return `${summary.occupancy.people} άτομα συνολικά: ${summary.occupancy.beds} κρεβάτια, ${summary.occupancy.sofas} καναπέδες, ${summary.occupancy.tents} σκηνές. ${summary.arrivals} αφίξεις, ${summary.departures} αναχωρήσεις. Ομάδες: ${groups}. Φαγητό: ${food}`;
}

export async function runDailyOperationalSummary(shelterId: number, date = tomorrowDate()) {
  const summary = await dailySummary(await requireDb(), shelterId, date);
  const delivery = await dispatchOperationalNotification({ shelterId, categoryCode: "daily-summary", title: `Mainalo Refuge — σύνοψη για ${summary.date}`, content: formatDailySummaryContent(summary) });
  return { summary, delivery };
}

export const refugeRouter = router({
  public: router({
    shelters: publicProcedure.query(async () => (await requireDb()).select().from(shelters).where(eq(shelters.active, true)).orderBy(asc(shelters.name))),
    currentShelter: publicProcedure.query(({ ctx }) => ctx.shelter),
    availability: publicProcedure.input(z.object({ arrivalDate: dateInput, departureDate: dateInput })).query(async ({ ctx, input }) => getAvailability(await requireDb(), requireShelterId(ctx), input.arrivalDate, input.departureDate)),
    menu: publicProcedure.input(z.object({ serviceDate: dateInput.optional() }).optional()).query(async ({ ctx, input }) => {
      const db = await requireDb();
      const shelterId = requireShelterId(ctx);
      const date = input?.serviceDate ? toDate(input.serviceDate) : new Date().toISOString().slice(0, 10);
      return db.select().from(menuItems).where(and(eq(menuItems.shelterId, shelterId), eq(menuItems.active, true), isNull(menuItems.deletedAt), sql`(${menuItems.availableFrom} IS NULL OR ${menuItems.availableFrom} <= ${date})`, sql`(${menuItems.availableUntil} IS NULL OR ${menuItems.availableUntil} >= ${date})`)).orderBy(asc(menuItems.mealPeriod), asc(menuItems.nameEl));
    }),
    routes: publicProcedure.query(async ({ ctx }) => (await requireDb()).select().from(routes).where(and(eq(routes.shelterId, requireShelterId(ctx)), eq(routes.status, "published"))).orderBy(desc(routes.createdAt))),
    gallery: publicProcedure.query(async ({ ctx }) => (await requireDb()).select().from(galleryItems).where(and(eq(galleryItems.shelterId, requireShelterId(ctx)), eq(galleryItems.visible, true))).orderBy(asc(galleryItems.sortOrder))),
    information: publicProcedure.query(async ({ ctx }) => (await requireDb()).select().from(refugeInformation).where(eq(refugeInformation.shelterId, requireShelterId(ctx)))),
  }),

  classicAdmin: router({
    login: publicProcedure.input(z.object({ username: z.string().trim().min(3).max(80), password: z.string().min(12).max(200) })).mutation(async ({ ctx, input }) => {
      const credential = await ensureClassicAdminCredential();
      if (!credential || credential.username !== input.username || !credential.active || !(await verifyAdminPassword(input.password, credential.passwordHash))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Μη έγκυρο όνομα χρήστη ή κωδικός." });
      const db = await requireDb();
      const user = (await db.select().from(users).where(eq(users.id, credential.userId)).limit(1))[0];
      if (!user || user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Ο λογαριασμός δεν έχει δικαιώματα διαχείρισης." });
      const token = await sdk.createSessionToken(user.openId, { name: user.name ?? "Mainalo Admin" });
      ctx.res.cookie(COOKIE_NAME, token, { ...getSessionCookieOptions(ctx.req), maxAge: 365 * 24 * 60 * 60 * 1000 });
      return { success: true };
    }),
    credentials: adminProcedure.query(async ({ ctx }) => {
      const credential = (await (await requireDb()).select().from(classicAdminCredentials).where(eq(classicAdminCredentials.userId, ctx.user.id)).limit(1))[0];
      return credential ? { username: credential.username } : null;
    }),
    changeCredentials: adminProcedure.input(z.object({ username: z.string().trim().min(3).max(80), currentPassword: z.string().min(12).max(200), newPassword: z.string().min(12).max(200) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const credential = (await db.select().from(classicAdminCredentials).where(eq(classicAdminCredentials.userId, ctx.user.id)).limit(1))[0];
      if (!credential || !(await verifyAdminPassword(input.currentPassword, credential.passwordHash))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Ο τρέχων κωδικός δεν είναι σωστός." });
      await db.update(classicAdminCredentials).set({ username: input.username, passwordHash: await hashAdminPassword(input.newPassword), active: true }).where(eq(classicAdminCredentials.id, credential.id));
      return { success: true };
    }),
  }),

  bookings: router({
    createIndividual: protectedProcedure.input(bookingRequestInput.merge(z.object({ phone: z.string().trim().min(6).max(48).optional() }))).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const shelterId = requireShelterId(ctx);
      const phone = ctx.user.phone ?? input.phone;
      if (!ctx.user.emailVerified || !phone || !ctx.user.email) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Απαιτείται επαληθευμένο email και τηλέφωνο πριν από την επιβεβαίωση κράτησης." });
      if (!ctx.user.phone) await db.update(users).set({ phone }).where(eq(users.id, ctx.user.id));
      return createBookingRecord(db, { shelterId, type: "individual", ownerUserId: ctx.user.id, organizerName: ctx.user.name ?? "Επισκέπτης", organizerEmail: ctx.user.email, organizerPhone: phone, arrivalDate: input.arrivalDate, departureDate: input.departureDate, accommodation: input.accommodation, allocationPreference: input.allocationPreference, notes: input.notes, guests: input.guests });
    }),
    startIndividualVerification: publicProcedure.input(bookingRequestInput.merge(bookingContactInput)).mutation(async ({ ctx, input }) => {
      const db = await requireDb(); const shelterId = requireShelterId(ctx);
      if (ctx.user?.id && ctx.user.emailVerified && ctx.user.phone && ctx.user.email?.toLowerCase() === input.organizerEmail.toLowerCase()) return createBookingRecord(db, { shelterId, type: "individual", ownerUserId: ctx.user.id, organizerName: input.organizerName, organizerEmail: input.organizerEmail, organizerPhone: ctx.user.phone, arrivalDate: input.arrivalDate, departureDate: input.departureDate, accommodation: input.accommodation, allocationPreference: input.allocationPreference, notes: input.notes, guests: input.guests });
      return createVerificationHold(db, { shelterId, type: "individual", ownerUserId: ctx.user?.id ?? null, organizerName: input.organizerName, organizerEmail: input.organizerEmail, organizerPhone: input.organizerPhone, arrivalDate: input.arrivalDate, departureDate: input.departureDate, accommodation: input.accommodation, allocationPreference: input.allocationPreference, notes: input.notes, guests: input.guests });
    }),
    createGroup: publicProcedure.input(z.object({ groupName: z.string().trim().min(2).max(180), adults: z.number().int().min(0).optional(), children: z.number().int().min(0).optional() }).merge(bookingRequestInput).merge(bookingContactInput)).mutation(async ({ ctx, input }) => {
      const total = requestedTotal(input.accommodation);
      if (input.adults !== undefined && input.children !== undefined && input.adults + input.children !== total) throw new TRPCError({ code: "BAD_REQUEST", message: "Το σύνολο ενηλίκων και παιδιών πρέπει να αντιστοιχεί στις θέσεις διαμονής." });
      if (ctx.user?.id && ctx.user.emailVerified && ctx.user.email?.toLowerCase() === input.organizerEmail.toLowerCase()) {
        const db = await requireDb(); const shelterId = requireShelterId(ctx);
        const phone = ctx.user.phone ?? input.organizerPhone;
        if (phone) {
          if (!ctx.user.phone) await db.update(users).set({ phone }).where(eq(users.id, ctx.user.id));
          return createBookingRecord(db, { shelterId, type: "group", ownerUserId: ctx.user.id, groupName: input.groupName, organizerName: input.organizerName, organizerEmail: input.organizerEmail, organizerPhone: phone, arrivalDate: input.arrivalDate, departureDate: input.departureDate, accommodation: input.accommodation, adults: input.adults, children: input.children, allocationPreference: input.allocationPreference, notes: input.notes, guests: [] });
        }
      }
      return createVerificationHold(await requireDb(), { shelterId: requireShelterId(ctx), type: "group", ownerUserId: ctx.user?.id ?? null, groupName: input.groupName, organizerName: input.organizerName, organizerEmail: input.organizerEmail, organizerPhone: input.organizerPhone, arrivalDate: input.arrivalDate, departureDate: input.departureDate, accommodation: input.accommodation, adults: input.adults, children: input.children, allocationPreference: input.allocationPreference, notes: input.notes, guests: [] });
    }),
    verifyEmailCode: publicProcedure.input(z.object({ verificationToken: z.string().min(20).max(64), code: z.string().regex(/^\d{6}$/) })).mutation(async ({ ctx, input }) => confirmVerificationHold(await requireDb(), requireShelterId(ctx), input.verificationToken, input.code)),
    invitation: publicProcedure.input(z.object({ token: z.string().min(8).max(64) })).query(async ({ ctx, input }) => {
      const booking = (await (await requireDb()).select().from(bookings).where(and(eq(bookings.shelterId, requireShelterId(ctx)), eq(bookings.invitationToken, input.token), eq(bookings.type, "group"))).limit(1))[0];
      if (!booking || booking.status === "cancelled") throw new TRPCError({ code: "NOT_FOUND", message: "Η πρόσκληση δεν είναι διαθέσιμη." });
      return { groupName: booking.groupName, arrivalDate: booking.arrivalDate, departureDate: booking.departureDate, total: booking.beds + booking.sofas + booking.tents };
    }),
    management: publicProcedure.input(z.object({ token: z.string().min(16).max(64) })).query(async ({ ctx, input }) => {
      const db = await requireDb();
      const booking = (await db.select().from(bookings).where(and(eq(bookings.shelterId, requireShelterId(ctx)), eq(bookings.managementToken, input.token), eq(bookings.type, "group"))).limit(1))[0];
      if (!booking || booking.status === "cancelled") throw new TRPCError({ code: "NOT_FOUND", message: "Η διαχείριση της ομάδας δεν είναι διαθέσιμη." });
      const guests = await db.select().from(bookingGuests).where(eq(bookingGuests.bookingId, booking.id)).orderBy(asc(bookingGuests.id));
      return { booking: { reference: booking.reference, groupName: booking.groupName, arrivalDate: booking.arrivalDate, departureDate: booking.departureDate }, guests };
    }),
    manageGuest: publicProcedure.input(z.object({ token: z.string().min(16).max(64), guestId: z.number().int().positive(), name: z.string().trim().max(180).nullable(), accommodationType: z.enum(["bed", "sofa", "tent"]) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const booking = (await db.select().from(bookings).where(and(eq(bookings.shelterId, requireShelterId(ctx)), eq(bookings.managementToken, input.token), eq(bookings.type, "group"), ne(bookings.status, "cancelled"))).limit(1))[0];
      if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "Η διαχείριση της ομάδας δεν είναι διαθέσιμη." });
      const guest = (await db.select().from(bookingGuests).where(and(eq(bookingGuests.id, input.guestId), eq(bookingGuests.bookingId, booking.id))).limit(1))[0];
      if (!guest) throw new TRPCError({ code: "FORBIDDEN", message: "Η θέση επισκέπτη δεν ανήκει σε αυτή την ομάδα." });
      await db.update(bookingGuests).set({ name: input.name, accommodationType: input.accommodationType }).where(eq(bookingGuests.id, guest.id));
      return { success: true };
    }),
    joinGroup: protectedProcedure.input(z.object({ token: z.string().min(8).max(64) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const booking = (await db.select().from(bookings).where(and(eq(bookings.shelterId, requireShelterId(ctx)), eq(bookings.invitationToken, input.token), eq(bookings.type, "group"), ne(bookings.status, "cancelled"))).limit(1))[0];
      if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "Η πρόσκληση δεν είναι διαθέσιμη." });
      const alreadyJoined = await db.select().from(bookingGuests).where(and(eq(bookingGuests.bookingId, booking.id), eq(bookingGuests.userId, ctx.user.id))).limit(1);
      if (alreadyJoined.length) return { success: true, alreadyJoined: true };
      const guest = (await db.select().from(bookingGuests).where(and(eq(bookingGuests.bookingId, booking.id), sql`${bookingGuests.userId} IS NULL`)).limit(1))[0];
      if (!guest) throw new TRPCError({ code: "CONFLICT", message: "Η ομάδα έχει ήδη συμπληρωθεί." });
      await db.update(bookingGuests).set({ userId: ctx.user.id, name: ctx.user.name ?? guest.name, invitationStatus: "joined" }).where(eq(bookingGuests.id, guest.id));
      return { success: true, alreadyJoined: false };
    }),
    mine: protectedProcedure.query(async ({ ctx }) => (await requireDb()).select().from(bookings).where(and(eq(bookings.shelterId, requireShelterId(ctx)), eq(bookings.ownerUserId, ctx.user.id))).orderBy(desc(bookings.arrivalDate))),
    cancel: protectedProcedure.input(z.object({ bookingId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const booking = await requireBookingAccess(db, input.bookingId, ctx.user.id, ctx.user.role === "admin");
      if (booking.shelterId !== requireShelterId(ctx)) throw new TRPCError({ code: "NOT_FOUND" });
      await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, input.bookingId));
      await dispatchOperationalNotification({ shelterId: booking.shelterId, categoryCode: "booking", title: "Mainalo Refuge — ακύρωση κράτησης", content: `Η κράτηση ${booking.reference} για ${booking.organizerName} ακυρώθηκε.` });
      return { success: true };
    }),
    update: protectedProcedure.input(z.object({ bookingId: z.number().int().positive(), arrivalDate: dateInput, departureDate: dateInput, accommodation: accommodationInput, allocationPreference: z.string().max(1000).optional(), notes: z.string().max(3000).optional() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await requireBookingAccess(db, input.bookingId, ctx.user.id, ctx.user.role === "admin");
      const current = (await db.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1))[0];
      if (!current || current.shelterId !== requireShelterId(ctx)) throw new TRPCError({ code: "NOT_FOUND" });
      await assertCapacity(db, current.shelterId, input.arrivalDate, input.departureDate, input.accommodation, undefined, current.id);
      await db.update(bookings).set({ arrivalDate: toDate(input.arrivalDate), departureDate: toDate(input.departureDate), beds: input.accommodation.beds, sofas: input.accommodation.sofas, tents: input.accommodation.tents, allocationPreference: input.allocationPreference ?? current.allocationPreference, notes: input.notes ?? current.notes }).where(eq(bookings.id, input.bookingId));
      return { success: true };
    }),
  }),

  food: router({
    createOrder: publicProcedure.input(z.object({ bookingId: z.number().int().positive().optional(), serviceDate: dateInput, contactName: z.string().trim().min(2).max(180), contactEmail: z.string().email().optional(), notes: z.string().max(3000).optional(), items: z.array(z.object({ menuItemId: z.number().int().positive(), quantity: z.number().int().min(1).max(100) })).min(1) })).mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const itemIds = input.items.map(item => item.menuItemId);
      const shelterId = requireShelterId(ctx);
      const selected = await db.select().from(menuItems).where(and(eq(menuItems.shelterId, shelterId), inArray(menuItems.id, itemIds), eq(menuItems.active, true)));
      if (selected.length !== itemIds.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Κάποιο είδος δεν είναι διαθέσιμο." });
      const byId = new Map(selected.map(item => [item.id, item]));
      if (input.bookingId) {
        const booking = (await db.select({ shelterId: bookings.shelterId }).from(bookings).where(eq(bookings.id, input.bookingId)).limit(1))[0];
        if (!booking || booking.shelterId !== shelterId) throw new TRPCError({ code: "NOT_FOUND", message: "Η κράτηση δεν ανήκει στο επιλεγμένο καταφύγιο." });
      }
      const [created] = await db.insert(foodOrders).values({ shelterId, bookingId: input.bookingId ?? null, userId: ctx.user?.id ?? null, serviceDate: toDate(input.serviceDate), contactName: input.contactName, contactEmail: input.contactEmail ?? null, notes: input.notes ?? null }).returning({ id: foodOrders.id });
      const orderId = created.id;
      await db.insert(foodOrderItems).values(input.items.map(item => ({ foodOrderId: orderId, menuItemId: item.menuItemId, quantity: item.quantity, unitPriceCents: byId.get(item.menuItemId)!.priceCents })));
      await dispatchOperationalNotification({ shelterId, categoryCode: "food", title: "Mainalo Refuge — νέα παραγγελία φαγητού", content: `Παραγγελία για ${input.serviceDate} από ${input.contactName}: ${input.items.reduce((total, item) => total + item.quantity, 0)} είδη συνολικά.` });
      return { id: orderId };
    }),
  }),

  push: router({
    status: protectedProcedure.query(() => getPushStatus()),
    subscribe: protectedProcedure.input(z.object({ endpoint: z.string().url(), p256dh: z.string().min(1), auth: z.string().min(1), platform: z.string().max(80).optional() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const existing = (await db.select().from(deviceSubscriptions).where(eq(deviceSubscriptions.endpoint, input.endpoint)).limit(1))[0];
      if (existing) await db.update(deviceSubscriptions).set({ userId: ctx.user.id, p256dh: input.p256dh, auth: input.auth, platform: input.platform ?? existing.platform, enabled: true, lastSeenAt: new Date() }).where(eq(deviceSubscriptions.id, existing.id));
      else await db.insert(deviceSubscriptions).values({ userId: ctx.user.id, endpoint: input.endpoint, p256dh: input.p256dh, auth: input.auth, platform: input.platform ?? null, enabled: true });
      return { success: true };
    }),
    unsubscribe: protectedProcedure.input(z.object({ endpoint: z.string().url() })).mutation(async ({ ctx, input }) => {
      await (await requireDb()).update(deviceSubscriptions).set({ enabled: false }).where(and(eq(deviceSubscriptions.userId, ctx.user.id), eq(deviceSubscriptions.endpoint, input.endpoint)));
      return { success: true };
    }),
  }),

  profile: router({
    me: protectedProcedure.query(({ ctx }) => ({ id: ctx.user.id, name: ctx.user.name, email: ctx.user.email, phone: ctx.user.phone, emailVerified: ctx.user.emailVerified })),
    update: protectedProcedure.input(z.object({ avatarUrl: z.string().url().nullable().optional(), visitVisibility: z.enum(["nobody", "friends", "extended"]).optional(), phone: z.string().trim().min(6).max(48).optional() })).mutation(async ({ ctx, input }) => {
      await (await requireDb()).update(users).set(input).where(eq(users.id, ctx.user.id));
      return { success: true };
    }),
    findPeople: protectedProcedure.input(z.object({ query: z.string().trim().min(2).max(80) })).query(async ({ ctx, input }) => {
      const db = await requireDb();
      return db.select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl }).from(users).where(and(ne(users.id, ctx.user.id), like(users.name, `%${input.query}%`))).limit(12);
    }),
    friends: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const relations = await db.select().from(friendships).where(and(or(eq(friendships.requesterUserId, ctx.user.id), eq(friendships.addresseeUserId, ctx.user.id)), eq(friendships.status, "accepted")));
      const friendIds = relations.map(relation => relation.requesterUserId === ctx.user.id ? relation.addresseeUserId : relation.requesterUserId);
      if (!friendIds.length) return [];
      return db.select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl, visitVisibility: users.visitVisibility }).from(users).where(inArray(users.id, friendIds));
    }),
    friendRequests: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const pending = await db.select().from(friendships).where(and(eq(friendships.addresseeUserId, ctx.user.id), eq(friendships.status, "pending"))).orderBy(desc(friendships.createdAt));
      if (!pending.length) return [];
      const requesters = await db.select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl }).from(users).where(inArray(users.id, pending.map(request => request.requesterUserId)));
      const requesterById = new Map(requesters.map(requester => [requester.id, requester]));
      return pending.map(request => ({ ...request, requester: requesterById.get(request.requesterUserId) ?? null }));
    }),
    communityVisits: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const relations = await db.select().from(friendships).where(and(or(eq(friendships.requesterUserId, ctx.user.id), eq(friendships.addresseeUserId, ctx.user.id)), eq(friendships.status, "accepted")));
      const friendIds = relations.map(relation => relation.requesterUserId === ctx.user.id ? relation.addresseeUserId : relation.requesterUserId);
      if (!friendIds.length) return [];
      const secondDegreeRelations = await db.select().from(friendships).where(and(or(inArray(friendships.requesterUserId, friendIds), inArray(friendships.addresseeUserId, friendIds)), eq(friendships.status, "accepted")));
      const extendedIds = secondDegreeRelations.map(relation => friendIds.includes(relation.requesterUserId) ? relation.addresseeUserId : relation.requesterUserId).filter(id => id !== ctx.user.id && !friendIds.includes(id));
      const directFriends = await db.select({ id: users.id, name: users.name }).from(users).where(and(inArray(users.id, friendIds), ne(users.visitVisibility, "nobody")));
      const extendedFriends = extendedIds.length ? await db.select({ id: users.id, name: users.name }).from(users).where(and(inArray(users.id, extendedIds), eq(users.visitVisibility, "extended"))) : [];
      const visiblePeople = [...directFriends, ...extendedFriends];
      if (!visiblePeople.length) return [];
      const visits = await db.select().from(bookings).where(and(inArray(bookings.ownerUserId, visiblePeople.map(friend => friend.id)), ne(bookings.status, "cancelled"), gt(bookings.departureDate, new Date().toISOString().slice(0, 10)))).orderBy(asc(bookings.arrivalDate)).limit(6);
      const nameById = new Map(visiblePeople.map(friend => [friend.id, friend.name]));
      return visits.map(visit => ({ id: visit.id, name: visit.ownerUserId ? nameById.get(visit.ownerUserId) ?? "" : "", arrivalDate: visit.arrivalDate, departureDate: visit.departureDate }));
    }),
    sendFriendRequest: protectedProcedure.input(z.object({ userId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      if (ctx.user.id === input.userId) throw new TRPCError({ code: "BAD_REQUEST", message: "Δεν μπορείτε να προσθέσετε τον εαυτό σας." });
      await (await requireDb()).insert(friendships).values({ requesterUserId: ctx.user.id, addresseeUserId: input.userId }).onConflictDoUpdate({ target: [friendships.requesterUserId, friendships.addresseeUserId], set: { status: "pending" } });
      return { success: true };
    }),
    respondFriendRequest: protectedProcedure.input(z.object({ requestId: z.number().int().positive(), accept: z.boolean() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const request = (await db.select().from(friendships).where(eq(friendships.id, input.requestId)).limit(1))[0];
      if (!request || request.addresseeUserId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
      await db.update(friendships).set({ status: input.accept ? "accepted" : "rejected" }).where(eq(friendships.id, input.requestId));
      return { success: true };
    }),
  }),

  routes: router({
    save: protectedProcedure.input(z.object({ routeId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const route = (await db.select({ id: routes.id }).from(routes).where(and(eq(routes.id, input.routeId), eq(routes.shelterId, requireShelterId(ctx)))).limit(1))[0];
      if (!route) throw new TRPCError({ code: "NOT_FOUND" });
      await db.insert(savedRoutes).values({ userId: ctx.user.id, routeId: input.routeId }).onConflictDoNothing();
      return { success: true };
    }),
    saved: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      return db.select({ id: routes.id, titleEl: routes.titleEl, titleEn: routes.titleEn, difficulty: routes.difficulty, distanceKm: routes.distanceKm }).from(savedRoutes).innerJoin(routes, eq(savedRoutes.routeId, routes.id)).where(and(eq(savedRoutes.userId, ctx.user.id), eq(routes.shelterId, requireShelterId(ctx))));
    }),
    submit: protectedProcedure.input(z.object({ titleEl: z.string().trim().min(3).max(180), titleEn: z.string().trim().min(3).max(180), descriptionEl: z.string().max(5000).optional(), descriptionEn: z.string().max(5000).optional(), distanceKm: z.number().int().positive().optional(), durationMinutes: z.number().int().positive().optional(), difficulty: z.enum(["easy", "moderate", "challenging", "expert"]).optional(), elevationMeters: z.number().int().nonnegative().optional(), startNameEl: z.string().max(180).optional(), startNameEn: z.string().max(180).optional(), startLat: z.string().max(32).optional(), startLng: z.string().max(32).optional(), externalUrl: z.string().url().optional(), photoUrl: z.string().url().optional() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const contributor = await db.select().from(userRoles).where(and(eq(userRoles.userId, ctx.user.id), eq(userRoles.role, "routeContributor"))).limit(1);
      if (ctx.user.role !== "admin" && contributor.length === 0) throw new TRPCError({ code: "FORBIDDEN", message: "Απαιτείται ο ρόλος Συνεισφέρων Διαδρομών." });
      const [created] = await db.insert(routes).values({ ...input, shelterId: requireShelterId(ctx), contributorUserId: ctx.user.id, status: "pending" }).returning({ id: routes.id });
      return { id: created.id };
    }),
  }),

  admin: router({
    shelters: adminProcedure.query(async () => (await requireDb()).select().from(shelters).orderBy(asc(shelters.name))),
    createShelter: platformAdminProcedure.input(z.object({ name: z.string().trim().min(3).max(180), slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120), shortDescription: z.string().max(800).optional(), region: z.string().max(180).optional(), altitudeMeters: z.number().int().nonnegative().optional(), contactPhone: z.string().max(48).optional(), publicEmail: z.string().email().optional(), websiteUrl: z.string().url().optional(), coverImageUrl: z.string().url().optional() })).mutation(async ({ input }) => {
      const [created] = await (await requireDb()).insert(shelters).values({ ...input, active: true, isDefault: false }).returning({ id: shelters.id, slug: shelters.slug });
      return created;
    }),
    updateShelter: platformAdminProcedure.input(z.object({ id: z.number().int().positive(), name: z.string().trim().min(3).max(180).optional(), shortDescription: z.string().max(800).nullable().optional(), fullDescription: z.string().max(5000).nullable().optional(), region: z.string().max(180).nullable().optional(), altitudeMeters: z.number().int().nonnegative().nullable().optional(), contactPhone: z.string().max(48).nullable().optional(), publicEmail: z.string().email().nullable().optional(), websiteUrl: z.string().url().nullable().optional(), coverImageUrl: z.string().url().nullable().optional(), active: z.boolean().optional() })).mutation(async ({ input }) => {
      await (await requireDb()).update(shelters).set({ name: input.name, shortDescription: input.shortDescription, fullDescription: input.fullDescription, region: input.region, altitudeMeters: input.altitudeMeters, contactPhone: input.contactPhone, publicEmail: input.publicEmail, websiteUrl: input.websiteUrl, coverImageUrl: input.coverImageUrl, active: input.active, updatedAt: new Date() }).where(eq(shelters.id, input.id));
      return { success: true };
    }),
    setDefaultShelter: platformAdminProcedure.input(z.object({ shelterId: z.number().int().positive() })).mutation(async ({ input }) => {
      const db = await requireDb();
      const selected = (await db.select({ id: shelters.id }).from(shelters).where(and(eq(shelters.id, input.shelterId), eq(shelters.active, true))).limit(1))[0];
      if (!selected) throw new TRPCError({ code: "NOT_FOUND", message: "Το ενεργό καταφύγιο δεν βρέθηκε." });
      await db.update(shelters).set({ isDefault: false, updatedAt: new Date() });
      await db.update(shelters).set({ isDefault: true, updatedAt: new Date() }).where(eq(shelters.id, input.shelterId));
      return { success: true };
    }),
    assignShelterAdmin: platformAdminProcedure.input(z.object({ shelterId: z.number().int().positive(), userId: z.number().int().positive() })).mutation(async ({ input }) => {
      await (await requireDb()).insert(shelterAdminMembers).values({ shelterId: input.shelterId, userId: input.userId, role: "admin" }).onConflictDoNothing();
      return { success: true };
    }),
    dashboard: adminProcedure.input(z.object({ date: dateInput.optional() }).optional()).query(async ({ ctx, input }) => dailySummary(await requireDb(), requireShelterId(ctx), input?.date ?? tomorrowDate())),
    bookings: adminProcedure.query(async ({ ctx }) => (await requireDb()).select().from(bookings).where(eq(bookings.shelterId, requireShelterId(ctx))).orderBy(desc(bookings.arrivalDate))),
    createManualBooking: adminProcedure.input(z.object({ groupName: z.string().max(180).optional(), organizerName: z.string().trim().min(2).max(180), organizerEmail: z.string().email().optional(), organizerPhone: z.string().max(48).optional(), arrivalDate: dateInput, departureDate: dateInput, accommodation: accommodationInput, adults: z.number().int().min(0).optional(), children: z.number().int().min(0).optional(), allocationPreference: z.string().max(1000).optional(), notes: z.string().max(3000).optional() })).mutation(async ({ ctx, input }) => createBookingRecord(await requireDb(), { shelterId: requireShelterId(ctx), type: "admin", groupName: input.groupName, organizerName: input.organizerName, organizerEmail: input.organizerEmail, organizerPhone: input.organizerPhone, arrivalDate: input.arrivalDate, departureDate: input.departureDate, accommodation: input.accommodation, adults: input.adults, children: input.children, allocationPreference: input.allocationPreference, notes: input.notes, guests: [] })),
    rooms: adminProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const shelterId = requireShelterId(ctx);
      await ensureOperationalSetup(db, shelterId);
      return db.select().from(rooms).where(eq(rooms.shelterId, shelterId)).orderBy(asc(rooms.sortOrder));
    }),
    allocations: adminProcedure.input(z.object({ bookingId: z.number().int().positive() })).query(async ({ ctx, input }) => { const db = await requireDb(); await requireShelterBooking(db, requireShelterId(ctx), input.bookingId); return db.select().from(bookingAllocations).where(eq(bookingAllocations.bookingId, input.bookingId)); }),
    bookingGuests: adminProcedure.input(z.object({ bookingId: z.number().int().positive() })).query(async ({ ctx, input }) => { const db = await requireDb(); await requireShelterBooking(db, requireShelterId(ctx), input.bookingId); return db.select().from(bookingGuests).where(eq(bookingGuests.bookingId, input.bookingId)).orderBy(asc(bookingGuests.id)); }),
    updateBookingGuest: adminProcedure.input(z.object({ guestId: z.number().int().positive(), name: z.string().trim().max(180).nullable(), accommodationType: z.enum(["bed", "sofa", "tent"]) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const guest = (await db.select({ bookingId: bookingGuests.bookingId }).from(bookingGuests).where(eq(bookingGuests.id, input.guestId)).limit(1))[0];
      if (!guest) throw new TRPCError({ code: "NOT_FOUND" });
      await requireShelterBooking(db, requireShelterId(ctx), guest.bookingId);
      await db.update(bookingGuests).set({ name: input.name, accommodationType: input.accommodationType }).where(eq(bookingGuests.id, input.guestId));
      return { success: true };
    }),
    setBookingStatus: adminProcedure.input(z.object({ bookingId: z.number().int().positive(), status: z.enum(["pending", "confirmed", "cancelled"]) })).mutation(async ({ ctx, input }) => {
      await (await requireDb()).update(bookings).set({ status: input.status }).where(and(eq(bookings.id, input.bookingId), eq(bookings.shelterId, requireShelterId(ctx))));
      return { success: true };
    }),
    setAllocation: adminProcedure.input(z.object({ bookingId: z.number().int().positive(), roomId: z.number().int().positive(), bedCount: z.number().int().min(0).max(8) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb(); const shelterId = requireShelterId(ctx);
      await requireShelterBooking(db, shelterId, input.bookingId);
      const room = (await db.select().from(rooms).where(and(eq(rooms.id, input.roomId), eq(rooms.shelterId, shelterId))).limit(1))[0];
      if (!room) throw new TRPCError({ code: "NOT_FOUND" });
      if (input.bedCount > room.bedCapacity) throw new TRPCError({ code: "BAD_REQUEST" });
      await db.insert(bookingAllocations).values(input).onConflictDoUpdate({ target: [bookingAllocations.bookingId, bookingAllocations.roomId], set: { bedCount: input.bedCount } });
      return { success: true };
    }),
    createMenuItem: adminProcedure.input(z.object({ nameEl: z.string().trim().min(2).max(160), nameEn: z.string().trim().min(2).max(160), descriptionEl: z.string().max(1000).optional(), descriptionEn: z.string().max(1000).optional(), priceCents: z.number().int().min(0), mealPeriod: z.enum(["breakfast", "lunch", "dinner", "any"]).default("any"), availableFrom: dateInput.optional(), availableUntil: dateInput.optional(), maximumQuantity: z.number().int().positive().optional(), preorderCutoffHours: z.number().int().nonnegative().optional(), imageUrl: z.string().url().optional() })).mutation(async ({ ctx, input }) => {
      const [created] = await (await requireDb()).insert(menuItems).values({ ...input, shelterId: requireShelterId(ctx), availableFrom: input.availableFrom ? toDate(input.availableFrom) : null, availableUntil: input.availableUntil ? toDate(input.availableUntil) : null }).returning({ id: menuItems.id });
      return { id: created.id };
    }),
    menuItems: adminProcedure.query(async ({ ctx }) => (await requireDb()).select().from(menuItems).where(and(eq(menuItems.shelterId, requireShelterId(ctx)), isNull(menuItems.deletedAt))).orderBy(desc(menuItems.createdAt))),
    updateMenuItem: adminProcedure.input(z.object({ id: z.number().int().positive(), nameEl: z.string().trim().min(2).max(160).optional(), nameEn: z.string().trim().min(2).max(160).optional(), descriptionEl: z.string().max(1000).nullable().optional(), descriptionEn: z.string().max(1000).nullable().optional(), priceCents: z.number().int().min(0).optional(), mealPeriod: z.enum(["breakfast", "lunch", "dinner", "any"]).optional(), active: z.boolean().optional(), availableFrom: dateInput.nullable().optional(), availableUntil: dateInput.nullable().optional(), maximumQuantity: z.number().int().positive().nullable().optional(), preorderCutoffHours: z.number().int().nonnegative().nullable().optional(), imageUrl: z.string().url().nullable().optional() })).mutation(async ({ ctx, input }) => {
      await (await requireDb()).update(menuItems).set({ nameEl: input.nameEl, nameEn: input.nameEn, descriptionEl: input.descriptionEl, descriptionEn: input.descriptionEn, priceCents: input.priceCents, mealPeriod: input.mealPeriod, imageUrl: input.imageUrl, active: input.active, maximumQuantity: input.maximumQuantity, preorderCutoffHours: input.preorderCutoffHours, availableFrom: input.availableFrom === undefined ? undefined : input.availableFrom ? toDate(input.availableFrom) : null, availableUntil: input.availableUntil === undefined ? undefined : input.availableUntil ? toDate(input.availableUntil) : null }).where(and(eq(menuItems.id, input.id), eq(menuItems.shelterId, requireShelterId(ctx))));
      return { success: true };
    }),
    deleteMenuItem: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const shelterId = requireShelterId(ctx);
      const menu = (await db.select().from(menuItems).where(and(eq(menuItems.id, input.id), eq(menuItems.shelterId, shelterId))).limit(1))[0];
      if (!menu) throw new TRPCError({ code: "NOT_FOUND" });
      const linkedOrderItems = await db.select({ id: foodOrderItems.id }).from(foodOrderItems).where(eq(foodOrderItems.menuItemId, input.id)).limit(1);
      if (linkedOrderItems.length) {
        await db.update(menuItems).set({ active: false, deletedAt: new Date() }).where(and(eq(menuItems.id, input.id), eq(menuItems.shelterId, shelterId)));
        return { success: true, archived: true };
      }
      await db.delete(menuItems).where(and(eq(menuItems.id, input.id), eq(menuItems.shelterId, shelterId)));
      return { success: true, archived: false };
    }),
    foodSummary: adminProcedure.input(z.object({ date: dateInput })).query(async ({ ctx, input }) => (await dailySummary(await requireDb(), requireShelterId(ctx), input.date)).food),
    sendDailySummary: adminProcedure.input(z.object({ date: dateInput.optional() }).optional()).mutation(async ({ ctx, input }) => runDailyOperationalSummary(requireShelterId(ctx), input?.date ?? tomorrowDate())),
    configureDailySummarySchedule: adminProcedure.input(z.object({ cron: z.string().regex(/^\d+\s+\d+\s+\d+\s+\*\s+\*\s+\*$/).default("0 0 5 * * *") }).optional()).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const cron = input?.cron ?? "0 0 5 * * *";
      const sessionToken = parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? "";
      const shelterId = requireShelterId(ctx);
      const existing = (await db.select().from(operationalSchedules).where(and(eq(operationalSchedules.shelterId, shelterId), eq(operationalSchedules.name, "daily-operational-summary"))).limit(1))[0];
      const schedulePath = `/api/scheduled/daily-summary?shelter=${encodeURIComponent(ctx.shelter!.slug)}`;
      const job = existing?.scheduleCronTaskUid
        ? await updateHeartbeatJob(existing.scheduleCronTaskUid, { cron, path: schedulePath, method: "POST", description: `Daily accommodation and food summary — ${ctx.shelter!.name}`, enable: true }, sessionToken)
        : await createHeartbeatJob({ name: `daily-operational-summary-${ctx.shelter!.slug}`, cron, path: schedulePath, method: "POST", description: `Daily accommodation and food summary — ${ctx.shelter!.name}` }, sessionToken);
      const taskUid = existing?.scheduleCronTaskUid ?? (job as { taskUid: string }).taskUid;
      await db.insert(operationalSchedules).values({ shelterId, name: "daily-operational-summary", cronExpression: cron, scheduleCronTaskUid: taskUid, active: true }).onConflictDoUpdate({ target: [operationalSchedules.shelterId, operationalSchedules.name], set: { cronExpression: cron, scheduleCronTaskUid: taskUid, active: true } });
      return { taskUid, nextExecutionAt: job.nextExecutionAt ?? null };
    }),
    pendingRoutes: adminProcedure.query(async ({ ctx }) => (await requireDb()).select().from(routes).where(and(eq(routes.shelterId, requireShelterId(ctx)), eq(routes.status, "pending"))).orderBy(asc(routes.createdAt))),
    approveRoute: adminProcedure.input(z.object({ routeId: z.number().int().positive(), approve: z.boolean() })).mutation(async ({ ctx, input }) => {
      await (await requireDb()).update(routes).set({ status: input.approve ? "published" : "rejected" }).where(and(eq(routes.id, input.routeId), eq(routes.shelterId, requireShelterId(ctx))));
      return { success: true };
    }),
    setRouteContributor: platformAdminProcedure.input(z.object({ userId: z.number().int().positive(), enabled: z.boolean() })).mutation(async ({ input }) => {
      const db = await requireDb();
      if (input.enabled) await db.insert(userRoles).values({ userId: input.userId, role: "routeContributor" }).onConflictDoNothing({ target: [userRoles.userId, userRoles.role] });
      else await db.delete(userRoles).where(and(eq(userRoles.userId, input.userId), eq(userRoles.role, "routeContributor")));
      return { success: true };
    }),
    users: platformAdminProcedure.query(async () => (await requireDb()).select({ id: users.id, name: users.name, email: users.email, role: users.role, operationalRecipient: users.operationalRecipient, visitVisibility: users.visitVisibility, createdAt: users.createdAt }).from(users).orderBy(asc(users.name))),
    setUserRole: platformAdminProcedure.input(z.object({ userId: z.number().int().positive(), role: z.enum(["user", "admin"]) })).mutation(async ({ ctx, input }) => {
      if (ctx.user.id === input.userId && input.role === "user") throw new TRPCError({ code: "BAD_REQUEST", message: "Δεν μπορείτε να αφαιρέσετε τον δικό σας ρόλο διαχειριστή." });
      await (await requireDb()).update(users).set({ role: input.role }).where(eq(users.id, input.userId));
      return { success: true };
    }),
    gallery: adminProcedure.query(async ({ ctx }) => (await requireDb()).select().from(galleryItems).where(eq(galleryItems.shelterId, requireShelterId(ctx))).orderBy(asc(galleryItems.sortOrder))),
    createGalleryItem: adminProcedure.input(z.object({ imageUrl: z.string().url(), captionEl: z.string().max(200).optional(), captionEn: z.string().max(200).optional(), sortOrder: z.number().int().min(0).default(0), visible: z.boolean().default(true) })).mutation(async ({ ctx, input }) => {
      const [created] = await (await requireDb()).insert(galleryItems).values({ ...input, shelterId: requireShelterId(ctx) }).returning({ id: galleryItems.id });
      return { id: created.id };
    }),
    deleteGalleryItem: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await (await requireDb()).delete(galleryItems).where(and(eq(galleryItems.id, input.id), eq(galleryItems.shelterId, requireShelterId(ctx)))); return { success: true }; }),
    refugeInformation: adminProcedure.query(async ({ ctx }) => (await requireDb()).select().from(refugeInformation).where(eq(refugeInformation.shelterId, requireShelterId(ctx)))),
    saveRefugeInformation: adminProcedure.input(z.object({ key: z.string().trim().min(2).max(80), valueEl: z.string().min(1).max(10000), valueEn: z.string().min(1).max(10000) })).mutation(async ({ ctx, input }) => {
      await (await requireDb()).insert(refugeInformation).values({ ...input, shelterId: requireShelterId(ctx) }).onConflictDoUpdate({ target: [refugeInformation.shelterId, refugeInformation.key], set: { valueEl: input.valueEl, valueEn: input.valueEn } });
      return { success: true };
    }),
    notificationCategories: adminProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      await ensureOperationalSetup(db, requireShelterId(ctx));
      return db.select().from(notificationCategories).where(eq(notificationCategories.active, true));
    }),
    operationalRecipients: adminProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const shelterId = requireShelterId(ctx);
      await ensureInitialOperationalRecipient(db, shelterId);
      const recipients = await db.select().from(operationalRecipients).where(and(eq(operationalRecipients.shelterId, shelterId), eq(operationalRecipients.active, true))).orderBy(asc(operationalRecipients.name));
      const devices = await db.select({ userId: deviceSubscriptions.userId, devices: count(deviceSubscriptions.id) }).from(deviceSubscriptions).where(eq(deviceSubscriptions.enabled, true)).groupBy(deviceSubscriptions.userId);
      const categoryPreferences = await db.select().from(operationalRecipientPreferences);
      const deviceByUser = new Map(devices.map(item => [item.userId, Number(item.devices)]));
      const categoriesByUser = new Map<number, number[]>();
      categoryPreferences.filter(preference => preference.enabled).forEach(preference => categoriesByUser.set(preference.recipientId, [...(categoriesByUser.get(preference.recipientId) ?? []), preference.categoryId]));
      return recipients.map(recipient => ({ ...recipient, activeDeviceCount: recipient.userId ? deviceByUser.get(recipient.userId) ?? 0 : 0, categoryIds: categoriesByUser.get(recipient.id) ?? [] }));
    }),
    smtpStatus: platformAdminProcedure.query(() => getSmtpStatus()),
    verifySmtp: platformAdminProcedure.mutation(() => verifySmtpTransport()),
    addOperationalRecipient: adminProcedure.input(z.object({ name: z.string().trim().min(2).max(180), email: z.string().email(), userId: z.number().int().positive().optional(), emailEnabled: z.boolean().default(true), pushEnabled: z.boolean().default(true), categoryIds: z.array(z.number().int().positive()).default([]) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const shelterId = requireShelterId(ctx);
      await ensureOperationalSetup(db, shelterId);
      const linkedUser = input.userId ? undefined : (await db.select({ id: users.id }).from(users).where(eq(users.email, input.email.toLowerCase())).limit(1))[0];
      const [created] = await db.insert(operationalRecipients).values({ shelterId, name: input.name, email: input.email.toLowerCase(), userId: input.userId ?? linkedUser?.id ?? null, emailEnabled: input.emailEnabled, pushEnabled: input.pushEnabled, active: true }).returning({ id: operationalRecipients.id });
      const recipientId = created.id;
      const categoryIds = input.categoryIds.length ? input.categoryIds : (await db.select({ id: notificationCategories.id }).from(notificationCategories).where(eq(notificationCategories.active, true))).map(category => category.id);
      if (categoryIds.length) await db.insert(operationalRecipientPreferences).values(categoryIds.map(categoryId => ({ recipientId, categoryId, enabled: true })));
      return { id: recipientId };
    }),
    updateOperationalRecipient: adminProcedure.input(z.object({ recipientId: z.number().int().positive(), name: z.string().trim().min(2).max(180), email: z.string().email(), userId: z.number().int().positive().nullable().optional(), emailEnabled: z.boolean(), pushEnabled: z.boolean(), categoryIds: z.array(z.number().int().positive()) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const linkedUser = input.userId === undefined ? (await db.select({ id: users.id }).from(users).where(eq(users.email, input.email.toLowerCase())).limit(1))[0] : undefined;
      const recipient = (await db.select({ id: operationalRecipients.id }).from(operationalRecipients).where(and(eq(operationalRecipients.id, input.recipientId), eq(operationalRecipients.shelterId, requireShelterId(ctx)))).limit(1))[0];
      if (!recipient) throw new TRPCError({ code: "NOT_FOUND" });
      await db.update(operationalRecipients).set({ name: input.name, email: input.email.toLowerCase(), userId: input.userId ?? linkedUser?.id ?? null, emailEnabled: input.emailEnabled, pushEnabled: input.pushEnabled }).where(and(eq(operationalRecipients.id, input.recipientId), eq(operationalRecipients.shelterId, requireShelterId(ctx))));
      await db.delete(operationalRecipientPreferences).where(eq(operationalRecipientPreferences.recipientId, input.recipientId));
      if (input.categoryIds.length) await db.insert(operationalRecipientPreferences).values(input.categoryIds.map(categoryId => ({ recipientId: input.recipientId, categoryId, enabled: true })));
      return { success: true };
    }),
    removeOperationalRecipient: adminProcedure.input(z.object({ recipientId: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await (await requireDb()).update(operationalRecipients).set({ active: false }).where(and(eq(operationalRecipients.id, input.recipientId), eq(operationalRecipients.shelterId, requireShelterId(ctx)))); return { success: true }; }),
    testOperationalNotification: adminProcedure.input(z.object({ recipientId: z.number().int().positive(), categoryCode: z.enum(["booking", "food", "capacity", "daily-summary"]) })).mutation(async ({ ctx, input }) => dispatchOperationalNotification({ shelterId: requireShelterId(ctx), recipientIds: [input.recipientId], categoryCode: input.categoryCode, title: "Δοκιμαστική λειτουργική ειδοποίηση", content: "Η συσκευή σας είναι έτοιμη να λαμβάνει λειτουργικές ειδοποιήσεις." })),
    testOperationalEmail: adminProcedure.input(z.object({ recipientId: z.number().int().positive(), categoryCode: z.enum(["booking", "food", "capacity", "daily-summary"]) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const shelterId = requireShelterId(ctx);
      const recipient = (await db.select().from(operationalRecipients).where(and(eq(operationalRecipients.id, input.recipientId), eq(operationalRecipients.shelterId, shelterId), eq(operationalRecipients.active, true))).limit(1))[0];
      if (!recipient?.emailEnabled) throw new TRPCError({ code: "BAD_REQUEST", message: "Ο παραλήπτης δεν έχει ενεργές λειτουργικές ειδοποιήσεις email." });
      const subject = "Mainalo Refuge — δοκιμαστική λειτουργική ειδοποίηση";
      const content = "Αυτό είναι ένα δοκιμαστικό email. Οι λειτουργικές ειδοποιήσεις του Καταφυγίου Μαινάλου έχουν ρυθμιστεί για τον λογαριασμό σας.";
      const [created] = await db.insert(notificationDeliveries).values({ shelterId, operationalRecipientId: recipient.id, categoryCode: input.categoryCode, channel: "email", title: subject, content, status: "queued" }).returning({ id: notificationDeliveries.id });
      const deliveryId = created.id;
      const result = await sendOperationalEmail({ to: recipient.email, subject, text: content });
      await db.update(notificationDeliveries).set({ status: result.status === "sent" ? "sent" : result.status === "failed" ? "failed" : "skipped" }).where(eq(notificationDeliveries.id, deliveryId));
      return { ...result, recipient: recipient.email };
    }),
  }),
});
