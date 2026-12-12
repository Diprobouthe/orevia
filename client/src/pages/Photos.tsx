import { PublicLayout } from "@/components/PublicLayout";
import { PublicPhotoGallery } from "@/components/PublicPhotoGallery";
import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";

export default function Photos() {
  const { language, t } = useI18n();
  const gallery = trpc.refuge.public.gallery.useQuery();
  const photos = gallery.data ?? [];
  const initialPhoto = Number(new URLSearchParams(window.location.search).get("photo"));
  return <PublicLayout><main className="container py-10 sm:py-16"><div className="max-w-2xl"><p className="text-xs font-extrabold uppercase tracking-[.18em] text-forest/55">{t("gallery")}</p><h1 className="mt-3 font-serif text-5xl text-forest sm:text-6xl">{t("galleryHomeTitle")}</h1><p className="mt-4 text-sm leading-6 text-forest/65 sm:text-base">{t("galleryHomeBody")}</p></div>{gallery.isLoading ? <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, index) => <div key={index} className="aspect-[4/3] animate-pulse rounded-2xl bg-forest/10"/>)}</div> : <PublicPhotoGallery photos={photos} language={language} t={t} initialPhoto={Number.isInteger(initialPhoto) && initialPhoto >= 0 ? initialPhoto : null}/>}</main></PublicLayout>;
}
