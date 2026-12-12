import { describe, expect, it, vi } from "vitest";
import { galleryUpload, persistGalleryFiles } from "./galleryUpload";

describe("multipart gallery persistence", () => {
  it("enforces the supported multi-image count and per-file size boundary", () => {
    const limits = (galleryUpload as unknown as { limits: { files: number; fileSize: number } }).limits;
    expect(limits.files).toBe(8);
    expect(limits.fileSize).toBe(8 * 1024 * 1024);
  });

  it("stores each selected image and writes persistent gallery metadata with optional captions", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    const db = { insert: vi.fn(() => ({ values })) } as any;
    const put = vi
      .fn()
      .mockResolvedValueOnce({ key: "gallery/one.jpg", url: "/manus-storage/gallery/one.jpg" })
      .mockResolvedValueOnce({ key: "gallery/two.png", url: "/manus-storage/gallery/two.png" });
    const files = [
      { originalname: "one.jpg", mimetype: "image/jpeg", buffer: Buffer.from("first") },
      { originalname: "two.png", mimetype: "image/png", buffer: Buffer.from("second") },
    ] as Express.Multer.File[];

    await expect(persistGalleryFiles({ files, userId: 4, captionEl: "Χειμώνας", captionEn: null, db, put })).resolves.toEqual({ uploaded: 2 });
    expect(put).toHaveBeenCalledTimes(2);
    expect(values).toHaveBeenCalledWith([
      expect.objectContaining({ imageUrl: "/manus-storage/gallery/one.jpg", captionEl: "Χειμώνας", captionEn: null }),
      expect.objectContaining({ imageUrl: "/manus-storage/gallery/two.png", captionEl: "Χειμώνας", captionEn: null }),
    ]);
  });
});
