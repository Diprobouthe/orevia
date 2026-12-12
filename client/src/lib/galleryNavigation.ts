export type GalleryLanguage = "el" | "en";

export function moveGalleryIndex(current: number, step: number, length: number) {
  return length ? (current + step + length) % length : 0;
}

export function galleryLightboxAction(current: number | null, action: { type: "open"; index: number } | { type: "move"; step: number } | { type: "close" }, length: number) {
  if (action.type === "open") return action.index >= 0 && action.index < length ? action.index : null;
  if (action.type === "close") return null;
  return current === null ? null : moveGalleryIndex(current, action.step, length);
}

export function galleryCaption(language: GalleryLanguage, photo: { captionEl: string | null; captionEn: string | null }) {
  return language === "el" ? photo.captionEl ?? photo.captionEn : photo.captionEn ?? photo.captionEl;
}
