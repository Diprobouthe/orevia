import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { and, asc, eq } from "drizzle-orm";
import { shelters, type User } from "../../drizzle/schema";
import { getDb } from "../db";
import { sdk } from "./sdk";
import { ENV } from "./env";

type Shelter = typeof shelters.$inferSelect;
export type TrpcContext = { req: CreateExpressContextOptions["req"]; res: CreateExpressContextOptions["res"]; user: User | null; shelter: Shelter | null };

function requestedShelterSlug(req: CreateExpressContextOptions["req"]) {
  const header = req.headers["x-shelter-slug"];
  if (typeof header === "string" && header.trim()) return header.trim();
  const pathMatch = req.originalUrl?.match(/^\/shelters\/([^/?#]+)/);
  return pathMatch?.[1] ? decodeURIComponent(pathMatch[1]) : null;
}

async function resolveShelter(req: CreateExpressContextOptions["req"]) {
  const db = await getDb();
  if (!db) return null;
  const slug = requestedShelterSlug(req) ?? ENV.defaultShelterSlug;
  if (slug) return (await db.select().from(shelters).where(and(eq(shelters.slug, slug), eq(shelters.active, true))).limit(1))[0] ?? null;
  return (await db.select().from(shelters).where(and(eq(shelters.isDefault, true), eq(shelters.active, true))).limit(1))[0] ?? (await db.select().from(shelters).where(eq(shelters.active, true)).orderBy(asc(shelters.name)).limit(1))[0] ?? null;
}

export async function createContext(opts: CreateExpressContextOptions): Promise<TrpcContext> {
  const shelter = await resolveShelter(opts.req);
  try { return { req: opts.req, res: opts.res, user: await sdk.authenticateRequest(opts.req), shelter }; }
  catch { return { req: opts.req, res: opts.res, user: null, shelter }; }
}
