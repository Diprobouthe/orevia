import { Link, useLocation } from "wouter";
import { useI18n } from "@/i18n";
import { useShelter } from "@/contexts/ShelterContext";

export function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const { shelter } = useShelter();
  const [location] = useLocation();
  const shelterHome = location.match(/^\/shelters\/([^/]+)/)?.[0] ?? "/";
  return <Link href={shelterHome} className="flex items-center gap-2.5 no-underline text-inherit"><img src="/mainalo-mark.svg" alt="" className="h-10 w-10" /><span className={compact ? "hidden sm:block" : "block"}><strong className="block font-serif text-sm leading-none tracking-tight">{shelter?.name ?? t("refugeName")}</strong><span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-forest/65">{shelter?.region ?? t("since")}</span></span></Link>;
}
