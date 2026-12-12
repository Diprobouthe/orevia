import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function RouteApproval() {
  const { language, t } = useI18n();
  const pending = trpc.refuge.admin.pendingRoutes.useQuery();
  const review = trpc.refuge.admin.approveRoute.useMutation({ onSuccess: () => { pending.refetch(); toast.success(t("confirmed")); }, onError: error => toast.error(error.message) });
  return <section id="routes" className="rounded-[1.7rem] bg-white p-5 shadow-refuge sm:p-6"><h2 className="font-serif text-2xl text-forest">{t("pendingRoutes")}</h2><div className="mt-5 space-y-3">{pending.data?.length ? pending.data.map(route => <div key={route.id} className="rounded-xl bg-sand p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-forest">{language === "el" ? route.titleEl : route.titleEn}</p><p className="mt-1 text-sm text-forest/60">{language === "el" ? route.descriptionEl : route.descriptionEn}</p></div><div className="flex gap-2"><button onClick={() => review.mutate({ routeId: route.id, approve: true })} className="rounded-lg bg-forest px-3 py-2 text-xs font-bold text-sand">{t("approve")}</button><button onClick={() => review.mutate({ routeId: route.id, approve: false })} className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-destructive">{t("reject")}</button></div></div></div>) : <p className="rounded-xl bg-sand p-4 text-sm text-forest/60">{t("emptyRoutes")}</p>}</div></section>;
}
