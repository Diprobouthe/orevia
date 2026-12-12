import { PublicLayout } from "@/components/PublicLayout";
import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function GroupManagementPanel({ token }: { token: string }) {
  const { t } = useI18n();
  const group = trpc.refuge.bookings.management.useQuery({ token }, { enabled: token.length >= 16 });
  const updateGuest = trpc.refuge.bookings.manageGuest.useMutation({ onSuccess: () => { group.refetch(); toast.success(t("confirmed")); }, onError: error => toast.error(error.message) });
  return <section className="container max-w-3xl py-10 sm:py-16"><p className="text-xs font-extrabold uppercase tracking-[.18em] text-forest/55">{t("manageGroup")}</p><h1 className="mt-3 font-serif text-4xl text-forest">{group.data?.booking.groupName ?? t("groupInvitation")}</h1><p className="mt-3 text-sm text-forest/60">{group.data ? new Date(group.data.booking.arrivalDate).toLocaleDateString(undefined, { timeZone: "UTC" }) : ""} — {group.data ? new Date(group.data.booking.departureDate).toLocaleDateString(undefined, { timeZone: "UTC" }) : ""}</p><div className="mt-7 space-y-3">{group.isLoading ? <p className="text-sm text-forest/60">{t("loading")}</p> : group.data?.guests.map(guest => <article key={guest.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-refuge"><input aria-label={t("guestName")} defaultValue={guest.name ?? ""} onBlur={event => { if (event.target.value !== (guest.name ?? "")) updateGuest.mutate({ token, guestId: guest.id, name: event.target.value || null, accommodationType: guest.accommodationType }); }} placeholder={t("guestName")} className="min-w-[180px] flex-1 rounded-xl border border-forest/15 px-3 py-2 text-sm"/><select aria-label={t("accommodation")} defaultValue={guest.accommodationType} onChange={event => updateGuest.mutate({ token, guestId: guest.id, name: guest.name, accommodationType: event.target.value as "bed" | "sofa" | "tent" })} className="rounded-xl border border-forest/15 bg-sand px-3 py-2 text-sm text-forest"><option value="bed">{t("beds")}</option><option value="sofa">{t("sofas")}</option><option value="tent">{t("tents")}</option></select></article>)}</div></section>;
}

export default function GroupManagement() {
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  return <PublicLayout><GroupManagementPanel token={token}/></PublicLayout>;
}
