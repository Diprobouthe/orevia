import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

const project = resolve(import.meta.dirname, "..");

describe("PWA metadata and offline cache", () => {
  it("provides branded install metadata and a versioned offline-capable service worker", () => {
    const manifest = JSON.parse(readFileSync(resolve(project, "client/public/manifest.webmanifest"), "utf8"));
    const worker = readFileSync(resolve(project, "client/public/sw.js"), "utf8");
    expect(manifest.name).toContain("Mainalo");
    expect(manifest.start_url).toBe("/?source=pwa");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons).toEqual(expect.arrayContaining([
      expect.objectContaining({ src: "/mainalo-icon-192.png", sizes: "192x192", type: "image/png" }),
      expect.objectContaining({ src: "/mainalo-icon-512.png", sizes: "512x512", type: "image/png" }),
    ]));
    for (const icon of ["mainalo-icon-192.png", "mainalo-icon-512.png", "apple-touch-icon.png"]) {
      const path = resolve(project, "client/public", icon);
      expect(existsSync(path)).toBe(true);
      expect(statSync(path).size).toBeGreaterThan(100);
    }
    expect(worker).toContain('const CACHE = "mainalo-refuge-v6"');
    expect(worker).toContain('caches.match("/")');
    expect(worker).toContain("notificationclick");
  });
});
