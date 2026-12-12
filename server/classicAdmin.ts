import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import { classicAdminCredentials, users } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { getDb } from "./db";

const scrypt = promisify(scryptCallback);
const CLASSIC_ADMIN_OPEN_ID = "classic-admin-mainalo";

export async function hashAdminPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyAdminPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = await scrypt(password, salt, 64) as Buffer;
  const expected = Buffer.from(hash, "hex");
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

export async function ensureClassicAdminCredential() {
  const db = await getDb();
  if (!db || !ENV.adminInitialPassword) return null;
  let user = (await db.select().from(users).where(eq(users.openId, CLASSIC_ADMIN_OPEN_ID)).limit(1))[0];
  if (!user) {
    await db.insert(users).values({ openId: CLASSIC_ADMIN_OPEN_ID, name: "Mainalo Admin", email: null, loginMethod: "classic-admin", role: "admin", emailVerified: true });
    user = (await db.select().from(users).where(eq(users.openId, CLASSIC_ADMIN_OPEN_ID)).limit(1))[0];
  }
  if (!user) return null;
  const existing = (await db.select().from(classicAdminCredentials).where(eq(classicAdminCredentials.userId, user.id)).limit(1))[0];
  if (!existing) await db.insert(classicAdminCredentials).values({ userId: user.id, username: ENV.adminInitialUsername, passwordHash: await hashAdminPassword(ENV.adminInitialPassword), active: true });
  return (await db.select().from(classicAdminCredentials).where(eq(classicAdminCredentials.userId, user.id)).limit(1))[0] ?? null;
}
