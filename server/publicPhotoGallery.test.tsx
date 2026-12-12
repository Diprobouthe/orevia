// @vitest-environment happy-dom
import { PublicPhotoGallery } from "@/components/PublicPhotoGallery";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it } from "vitest";

const labels = { gallery: "Photos", galleryEmpty: "No photos", previousPhoto: "Previous", nextPhoto: "Next", closePhoto: "Close" } as const;
const t = (key: keyof typeof labels) => labels[key];
const photos = [
  { id: 1, imageUrl: "/one.jpg", captionEl: "Πρώτη", captionEn: "First" },
  { id: 2, imageUrl: "/two.jpg", captionEl: null, captionEn: "Second" },
];

describe("public gallery lightbox interaction", () => {
  it("opens from a gallery tile, navigates to a fallback caption, and closes", async () => {
    const user = userEvent.setup();
    render(<PublicPhotoGallery photos={photos} language="el" t={t}/>);
    await user.click(screen.getByRole("button", { name: "Πρώτη" }));
    const dialog = screen.getByRole("dialog", { name: "Photos" });
    expect(dialog).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(within(dialog).getByText("Second")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
