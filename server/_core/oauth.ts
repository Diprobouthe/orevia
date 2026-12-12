import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { parse as parseCookies } from "cookie";
import type { Express, Request } from "express";
import { eq } from "drizzle-orm";
import { users } from "../../drizzle/schema";
import { COOKIE_NAME } from "../../shared/const";
import { getDb, getUserByOpenId, getUserByEmail } from "../db";
import { ENV } from "./env";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";

const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const cookieName = "__Host-orevia_google_oauth";
const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" };
const random = () => randomBytes(32).toString("base64url");
const query = (req: Request, key: string) => typeof req.query[key] === "string" ? req.query[key] as string : "";
export function safeReturnPath(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return "/";
  try { const target = new URL(value, "https://orevia.invalid"); return target.origin === "https://orevia.invalid" && !target.pathname.startsWith("/api/") ? target.pathname + target.search : "/"; } catch { return "/"; }
}
export function matchingState(expected: string, actual: string) {
  if (!expected || expected.length !== actual.length) return false;
  const a = Buffer.from(expected), b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function googleIdentity(payload: Record<string, unknown>, nonce: string) {
  if (!nonce || payload.nonce !== nonce || payload.email_verified !== true || typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 100 || typeof payload.email !== "string" || !payload.email.includes("@") || payload.email.length > 320) throw new Error("Unverified Google identity");
  return { openId: "google:" + payload.sub, email: payload.email.trim().toLowerCase(), name: typeof payload.name === "string" ? payload.name.slice(0, 180) : null };
}
function redirectUri() { return new URL("/api/auth/google/callback", ENV.appUrl).toString(); }
export function registerOAuthRoutes(app: Express) {
  app.get("/api/auth/google", (req, res) => {
    if (!ENV.googleClientId || !ENV.googleClientSecret) return res.status(503).send("OREVIA: Google login is not configured yet.");
    const state = random(), verifier = random(), nonce = random();
    res.cookie(cookieName, JSON.stringify({ state, verifier, nonce, returnTo: safeReturnPath(query(req, "returnTo")) }), { ...cookieOptions, maxAge: 600_000 });
    const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    target.search = new URLSearchParams({ client_id: ENV.googleClientId, redirect_uri: redirectUri(), response_type: "code", scope: "openid email profile", state, nonce, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" }).toString();
    return res.redirect(302, target.toString());
  });
  app.get("/api/auth/google/callback", async (req, res) => {
    const raw = parseCookies(req.headers.cookie ?? "")[cookieName];
    res.clearCookie(cookieName, cookieOptions);
    if (!raw || !ENV.googleClientId || !ENV.googleClientSecret) return res.status(400).send("Login session expired or not configured.");
    try {
      const flow = JSON.parse(raw);
      const code = query(req, "code");
      if (!code || typeof flow.state !== "string" || typeof flow.verifier !== "string" || typeof flow.nonce !== "string" || !matchingState(flow.state, query(req, "state"))) return res.status(403).send("Invalid login state.");
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: ENV.googleClientId, client_secret: ENV.googleClientSecret, redirect_uri: redirectUri(), code_verifier: flow.verifier }), signal: AbortSignal.timeout(10000) });
      if (!tokenResponse.ok) throw new Error("Google token exchange failed");
      const token = await tokenResponse.json();
      if (typeof token.id_token !== "string") throw new Error("Missing identity token");
      const { payload } = await jwtVerify(token.id_token, keys, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: ENV.googleClientId, algorithms: ["RS256"] });
      const identity = googleIdentity(payload, flow.nonce);
      const db = await getDb();
      if (!db) throw new Error("Database unavailable");
      let user = await getUserByOpenId(identity.openId);
      const emailOwner = await getUserByEmail(identity.email);
      if ((emailOwner && emailOwner.openId !== identity.openId) || (user && (user.role === "admin" || user.loginMethod !== "google"))) return res.status(409).send("Account needs administrator-assisted linking. No account was linked.");
      if (!user) {
        const created = await db.insert(users).values({ ...identity, emailVerified: true, loginMethod: "google", role: "user" }).returning();
        user = created[0];
      } else {
        await db.update(users).set({ name: identity.name, email: identity.email, emailVerified: true, lastSignedIn: new Date(), updatedAt: new Date() }).where(eq(users.id, user.id));
      }
      const lifetime = 30 * 24 * 60 * 60 * 1000;
      const session = await sdk.createSessionToken(identity.openId, { name: identity.name ?? "", expiresInMs: lifetime });
      res.cookie(COOKIE_NAME, session, { ...getSessionCookieOptions(req), maxAge: lifetime });
      return res.redirect(302, safeReturnPath(typeof flow.returnTo === "string" ? flow.returnTo : "/"));
    } catch { return res.status(400).send("Google login failed. Please start again."); }
  });
}
