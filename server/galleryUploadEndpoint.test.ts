import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createContext: vi.fn(), getDb: vi.fn(), storagePut: vi.fn() }));
vi.mock("./_core/context", () => ({ createContext: mocks.createContext }));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./storage", () => ({ storagePut: mocks.storagePut }));

import { handleGalleryUpload } from "./galleryUpload";

function response() {
  const res = { status: vi.fn(), json: vi.fn() } as any;
  res.status.mockReturnValue(res);
  return res;
}

function file(name: string, size = 10) {
  return { originalname: name, mimetype: "image/jpeg", buffer: Buffer.alloc(size), size } as Express.Multer.File;
}

describe("multipart gallery upload endpoint", () => {
  beforeEach(() => {
    mocks.createContext.mockReset(); mocks.getDb.mockReset(); mocks.storagePut.mockReset();
  });

  it("rejects uploads from unauthenticated callers", async () => {
    mocks.createContext.mockResolvedValue({ user: null });
    const res = response();
    await handleGalleryUpload({ files: [file("one.jpg")], body: {} } as any, res);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("rejects more than eight files and any file larger than eight megabytes", async () => {
    mocks.createContext.mockResolvedValue({ user: { id: 1, role: "admin" } });
    const tooMany = response();
    await handleGalleryUpload({ files: Array.from({ length: 9 }, (_, index) => file(`${index}.jpg`)), body: {} } as any, tooMany);
    expect(tooMany.status).toHaveBeenCalledWith(413);
    const tooLarge = response();
    await handleGalleryUpload({ files: [file("large.jpg", 8 * 1024 * 1024 + 1)], body: {} } as any, tooLarge);
    expect(tooLarge.status).toHaveBeenCalledWith(413);
  });

  it("stores selected images and returns their uploaded count for an authorised admin", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    mocks.createContext.mockResolvedValue({ user: { id: 1, role: "admin" } });
    mocks.getDb.mockResolvedValue({ insert: vi.fn(() => ({ values })) });
    mocks.storagePut.mockResolvedValue({ key: "gallery/photo.jpg", url: "/manus-storage/gallery/photo.jpg" });
    const res = response();
    await handleGalleryUpload({ files: [file("one.jpg"), file("two.jpg")], body: { captionEl: "Χειμώνας" } } as any, res);
    expect(mocks.storagePut).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ uploaded: 2 });
  });
});
