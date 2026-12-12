import { parse as parseCookieHeader } from "cookie";
import { SignJWT, jwtVerify } from "jose";
import type { Request } from "express";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { ENV } from "./env";
import { COOKIE_NAME } from "../../shared/const";
const secret = () => new TextEncoder().encode(ENV.cookieSecret);
class PortableAuth {
  async createSessionToken(openId: string, options: { name?: string; expiresInMs?: number } = {}) { return new SignJWT({ openId, name: options.name ?? "" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(Math.floor((Date.now() + (options.expiresInMs ?? 1000 * 60 * 60 * 24 * 30)) / 1000)).sign(secret()); }
  async verifySession(token?: string | null) { if (!token) return null; try { const { payload } = await jwtVerify(token, secret()); return typeof payload.openId === "string" ? { openId: payload.openId, name: typeof payload.name === "string" ? payload.name : "" } : null; } catch { return null; } }
  async authenticateRequest(req: Request): Promise<User> { const cookies = parseCookieHeader(req.headers.cookie ?? ""); const bearer = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7) : undefined; const session = await this.verifySession(cookies[COOKIE_NAME] ?? bearer); if (!session) throw new Error("Unauthorized"); const user = await db.getUserByOpenId(session.openId); if (!user) throw new Error("User not found"); return user; }
}
export const sdk = new PortableAuth();
