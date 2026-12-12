import { describe, expect, it } from "vitest";
import { galleryCaption, galleryLightboxAction, moveGalleryIndex } from "../client/src/lib/galleryNavigation";

describe("public gallery viewing", () => {
  it("wraps previous and next navigation around the public gallery", () => {
    expect(moveGalleryIndex(0, -1, 4)).toBe(3);
    expect(moveGalleryIndex(3, 1, 4)).toBe(0);
  });

  it("uses the selected language caption and safely falls back when one is unavailable", () => {
    expect(galleryCaption("el", { captionEl: "Χειμώνας", captionEn: "Winter" })).toBe("Χειμώνας");
    expect(galleryCaption("en", { captionEl: "Χειμώνας", captionEn: null })).toBe("Χειμώνας");
    expect(galleryCaption("el", { captionEl: null, captionEn: null })).toBeNull();
  });

  it("opens from a selected grid index, navigates, and closes the same viewer state", () => {
    const opened = galleryLightboxAction(null, { type: "open", index: 2 }, 4);
    expect(opened).toBe(2);
    expect(galleryLightboxAction(opened, { type: "move", step: 1 }, 4)).toBe(3);
    expect(galleryLightboxAction(3, { type: "close" }, 4)).toBeNull();
  });
});
