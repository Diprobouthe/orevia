import { Brand } from "@/components/Brand";
import { useI18n } from "@/i18n";
import { useEffect, useState } from "react";
import { CalendarDays, Compass, Download, Home, Soup, UserRound } from "lucide-react";
import { Link, useLocation } from "wouter";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
declare global { interface WindowEventMap { beforeinstallprompt: InstallPrompt } }

const navigation = [
  { href: "/", key: "home" as const, icon: Home },
  { href: "/stay", key: "stay" as const, icon: CalendarDays },
  { href: "/eat", key: "eat" as const, icon: Soup },
  { href: "/routes", key: "routes" as const, icon: Compass },
  { href: "/me", key: "me" as const, icon: UserRound },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { language, setLanguage, t } = useI18n();
  const [location] = useLocation();
  const shelterPrefix = location.match(/^\/shelters\/([^/]+)/)?.[0] ?? "";
  const shelterHref = (href: string) => shelterPrefix ? `${shelterPrefix}${href === "/" ? "" : href}` : href;
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [installed, setInstalled] = useState(() => typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches);
  useEffect(() => { const onPrompt = (event: WindowEventMap["beforeinstallprompt"]) => { event.preventDefault(); setInstallEvent(event); }; const onInstalled = () => { setInstalled(true); setInstallEvent(null); setInstallGuideOpen(false); }; window.addEventListener("beforeinstallprompt", onPrompt); window.addEventListener("appinstalled", onInstalled); return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); }; }, []);
  const install = async () => { if (!installEvent) { setInstallGuideOpen(true); return; } await installEvent.prompt(); const choice = await installEvent.userChoice; if (choice.outcome === "accepted") setInstalled(true); setInstallEvent(null); };
  return <div className="min-h-screen pb-24">
    <header className="sticky top-0 z-40 border-b border-forest/10 bg-sand/92 backdrop-blur-xl">
      <div className="container flex h-[72px] items-center justify-between">
        <Brand compact />
        <div className="flex items-center gap-2">
          {!installed && <button onClick={install} className="hidden rounded-full bg-forest px-3 py-2 text-xs font-bold text-sand sm:inline-flex sm:items-center sm:gap-1.5"><Download className="h-3.5 w-3.5" />{t("install")}</button>}
          <div className="rounded-full border border-forest/15 bg-white/60 p-1 text-xs font-bold">
            <button onClick={() => setLanguage("el")} className={`rounded-full px-2.5 py-1.5 ${language === "el" ? "bg-forest text-sand" : "text-forest/60"}`}>ΕΛ</button>
            <button onClick={() => setLanguage("en")} className={`rounded-full px-2.5 py-1.5 ${language === "en" ? "bg-forest text-sand" : "text-forest/60"}`}>EN</button>
          </div>
        </div>
      </div>
    </header>
    <main>{children}</main>
    {!installed && <button onClick={install} className="fixed bottom-24 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-forest px-4 py-3 text-xs font-extrabold text-sand shadow-xl shadow-forest/30 sm:hidden"><Download className="h-4 w-4"/>{t("install")}</button>}
    <nav aria-label="Main navigation" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center justify-around rounded-[1.55rem] border border-white/25 bg-forest px-1.5 py-2 shadow-2xl shadow-forest/25 sm:hidden">
      {navigation.map(item => { const href = shelterHref(item.href); const active = location === href; const Icon = item.icon; return <Link key={item.href} href={href} className={`flex min-w-14 flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-[10px] font-bold no-underline ${active ? "bg-sand text-forest" : "text-[#fff7e8]"}`}><Icon className="h-4 w-4" /><span>{t(item.key)}</span></Link>; })}
    </nav>
    <footer className="container hidden py-10 text-center text-xs text-forest/55 sm:block"><p>{t("officialName")}</p></footer>
    {installGuideOpen && <div role="dialog" aria-modal="true" aria-label={t("installGuideTitle")} className="fixed inset-0 z-[60] grid place-items-end bg-forest/40 p-4 sm:place-items-center"><div className="w-full max-w-md rounded-[1.7rem] bg-sand p-6 text-forest shadow-2xl"><h2 className="font-serif text-2xl">{t("installGuideTitle")}</h2><p className="mt-3 text-sm leading-6 text-forest/70">{t("installGuideAndroid")}</p><p className="mt-3 text-sm leading-6 text-forest/70">{t("installGuideIos")}</p><button onClick={() => setInstallGuideOpen(false)} className="mt-6 w-full rounded-xl bg-forest px-4 py-3 text-sm font-extrabold text-sand">{t("close")}</button></div></div>}
  </div>;
}
