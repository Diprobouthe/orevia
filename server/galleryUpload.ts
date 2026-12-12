import type express from "express";
import multer from "multer";
import { galleryItems } from "../drizzle/schema";
import { getDb } from "./db";
import { createContext } from "./_core/context";
import { storagePut } from "./storage";

export const galleryUpload = multer({ storage: multer.memoryStorage(), limits: { files: 8, fileSize: 8 * 1024 * 1024 }, fileFilter: (_req, file, callback) => callback(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) });

export async function persistGalleryFiles({ files, userId, captionEl, captionEn, db, put = storagePut }: { files: Express.Multer.File[]; userId: number; captionEl: string | null; captionEn: string | null; db?: Awaited<ReturnType<typeof getDb>>; put?: typeof storagePut }) {
  const database = db ?? await getDb();
  if (!database) throw new Error("database-unavailable");
  const rows = await Promise.all(files.map(async file => {
    const extension = file.mimetype.split("/")[1] === "jpeg" ? "jpg" : file.mimetype.split("/")[1];
    const stored = await put(`gallery/${userId}-${crypto.randomUUID()}.${extension}`, file.buffer, file.mimetype);
    return { imageUrl: stored.url, captionEl, captionEn, sortOrder: 0, visible: true };
  }));
  await database.insert(galleryItems).values(rows);
  return { uploaded: rows.length };
}

export async function handleGalleryUpload(req: express.Request, res: express.Response) {
  const ctx = await createContext({ req, res, info: {} } as Parameters<typeof createContext>[0]);
  if (!ctx.user || ctx.user.role !== "admin") return res.status(403).json({ error: "admin-only" });
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (!files.length) return res.status(400).json({ error: "images-required" });
  if (files.length > 8 || files.some(file => file.size > 8 * 1024 * 1024)) return res.status(413).json({ error: "upload-limit-exceeded" });
  const captionEl = typeof req.body.captionEl === "string" ? req.body.captionEl.slice(0, 200) : null;
  const captionEn = typeof req.body.captionEn === "string" ? req.body.captionEn.slice(0, 200) : null;
  try {
    const result = await persistGalleryFiles({ files, userId: ctx.user.id, captionEl, captionEn });
    return res.status(201).json(result);
  } catch (error) {
    return res.status(503).json({ error: error instanceof Error ? error.message : "gallery-upload-failed" });
  }
}
