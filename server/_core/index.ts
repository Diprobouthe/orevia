import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { createContext } from "./context";
import { appRouter } from "../routers";
import { galleryUpload, handleGalleryUpload } from "../galleryUpload";
import { storageGetSignedUrl } from "../storage";
import { ENV } from "./env";
import { serveStatic, setupVite } from "./vite";
import { eq } from "drizzle-orm";
import { shelters } from "../../drizzle/schema";
import { getDb } from "../db";
import { runDailyOperationalSummary } from "../routers/refuge";
async function main() { if (ENV.isProduction && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) throw new Error("SESSION_SECRET must contain at least 32 characters"); const app = express(); app.set("trust proxy", 1); const server = createServer(app); app.use(express.json({ limit: "2mb" })); app.use(express.urlencoded({ extended: true })); app.get("/api/health", (_req, res) => res.json({ ok: true, service: "mainalo-refuge", runtime: "portable" })); app.get("/api/media/:key", async (req, res, next) => { try { res.redirect(302, await storageGetSignedUrl(req.params.key)); } catch (e) { next(e); } }); app.post("/api/admin/gallery/upload", (req, res, next) => galleryUpload.array("images", 8)(req, res, err => err ? res.status(400).json({ error: err.message }) : handleGalleryUpload(req, res).catch(next))); app.post("/api/scheduled/daily-summary", async (req, res) => { if (req.headers.authorization !== `Bearer ${ENV.scheduleSecret}` || !ENV.scheduleSecret) return res.status(401).json({ error: "unauthorized" }); const slug = typeof req.query.shelter === "string" ? req.query.shelter : ""; const db = await getDb(); const shelter = db && slug ? (await db.select({ id: shelters.id }).from(shelters).where(eq(shelters.slug, slug)).limit(1))[0] : null; if (!shelter) return res.status(404).json({ error: "shelter_not_found" }); try { const result = await runDailyOperationalSummary(shelter.id); return res.status(200).json({ accepted: true, shelterId: shelter.id, result }); } catch (error) { console.error("Scheduled daily summary failed", error); return res.status(500).json({ error: "summary_failed" }); } }); registerOAuthRoutes(app); app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext })); if (process.env.NODE_ENV === "development") await setupVite(app, server); else serveStatic(app); server.listen(Number(process.env.PORT ?? 3000), "0.0.0.0"); }
main().catch(error => { console.error(error); process.exit(1); });
