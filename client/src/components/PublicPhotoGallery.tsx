import { galleryCaption, galleryLightboxAction } from "@/lib/galleryNavigation";
import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import React from "react";
import { useEffect, useState } from "react";

export type PublicPhoto = { id: number; imageUrl: string; captionEl: string | null; captionEn: string | null };

export function PublicPhotoGallery({ photos, language, t, initialPhoto }: { photos: PublicPhoto[]; language: "el" | "en"; t: (key: "gallery" | "galleryEmpty" | "previousPhoto" | "nextPhoto" | "closePhoto") => string; initialPhoto?: number | null }) {
  const [selected, setSelected] = useState<number | null>(initialPhoto ?? null);
  const caption = (photo: PublicPhoto) => galleryCaption(language, photo);
  const open = (index: number) => setSelected(current => galleryLightboxAction(current, { type: "open", index }, photos.length));
  const close = () => setSelected(current => galleryLightboxAction(current, { type: "close" }, photos.length));
  const move = (step: number) => setSelected(current => galleryLightboxAction(current, { type: "move", step }, photos.length));
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (selected === null) return; if (event.key === "Escape") close(); if (event.key === "ArrowLeft") move(-1); if (event.key === "ArrowRight") move(1); };
    window.addEventListener("keydown", handleKey); return () => window.removeEventListener("keydown", handleKey);
  }, [selected, photos.length]);
  if (!photos.length) return <div className="mt-10 rounded-[1.8rem] bg-white p-8 text-center shadow-refuge"><Images className="mx-auto h-7 w-7 text-forest/45"/><p className="mt-3 text-sm text-forest/65">{t("galleryEmpty")}</p></div>;
  return <><div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{photos.map((photo, index) => <button key={photo.id} aria-label={caption(photo) ?? t("gallery")} onClick={() => open(index)} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-forest text-left shadow-refuge"><img src={photo.imageUrl} alt={caption(photo) ?? t("gallery")} className="h-full w-full object-cover transition duration-300 group-hover:scale-105"/>{caption(photo) && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pb-3 pt-8 text-xs font-bold text-white">{caption(photo)}</span>}</button>)}</div>{selected !== null && photos[selected] && <div role="dialog" aria-modal="true" aria-label={t("gallery")} className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-3 sm:p-8"><button aria-label={t("closePhoto")} onClick={close} className="absolute right-4 top-4 rounded-full bg-white/15 p-3 text-white transition hover:bg-white/25"><X className="h-5 w-5"/></button><button aria-label={t("previousPhoto")} onClick={() => move(-1)} className="absolute left-3 rounded-full bg-white/15 p-3 text-white transition hover:bg-white/25 sm:left-7"><ChevronLeft className="h-6 w-6"/></button><figure className="max-h-full max-w-5xl"><img src={photos[selected].imageUrl} alt={caption(photos[selected]) ?? t("gallery")} className="max-h-[78vh] max-w-full rounded-xl object-contain shadow-2xl"/>{caption(photos[selected]) && <figcaption className="mt-3 text-center text-sm text-white/85">{caption(photos[selected])}</figcaption>}</figure><button aria-label={t("nextPhoto")} onClick={() => move(1)} className="absolute right-3 rounded-full bg-white/15 p-3 text-white transition hover:bg-white/25 sm:right-7"><ChevronRight className="h-6 w-6"/></button></div>}</>;
}
