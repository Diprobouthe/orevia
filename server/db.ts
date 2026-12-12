import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";
let pool: Pool | null = null;
let database: ReturnType<typeof drizzle> | null = null;
export async function getDb() { if (!ENV.databaseUrl) return null; if (!database) { pool = new Pool({ connectionString: ENV.databaseUrl, ssl: ENV.isProduction ? { rejectUnauthorized: false } : undefined }); database = drizzle(pool); } return database; }
export async function upsertUser(user: InsertUser) { const db = await getDb(); if (!db) throw new Error("DATABASE_URL is required"); await db.insert(users).values(user).onConflictDoUpdate({ target: users.openId, set: { name: user.name, email: user.email, phone: user.phone, loginMethod: user.loginMethod, lastSignedIn: new Date(), updatedAt: new Date() } }); }
export async function getUserByOpenId(openId: string) { const db = await getDb(); return db ? (await db.select().from(users).where(eq(users.openId, openId)).limit(1))[0] : undefined; }
export async function getUserByEmail(email: string) { const db = await getDb(); return db ? (await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1))[0] : undefined; }
export async function closeDb() { await pool?.end(); pool = null; database = null; }
