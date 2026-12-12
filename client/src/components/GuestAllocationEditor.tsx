import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function GuestAllocationEditor({ bookingId }: { bookingId: number }) {
  const { t } = useI18n();
  const guests = trpc.refuge.admin.bookingGuests.useQuery({ bookingId });
  const update = trpc.refuge.admin.updateBookingGuest.useMutation({ onSuccess: () => { guests.refetch(); toast.success(t("confirmed")); }, onError: error => toast.error(error.message) });
  return <details className="mt-3 rounded-xl bg-white p-2 text-left"><summary className="cursor-pointer px-1 text-xs font-bold text-forest">{t("guestSlots")}</summary><div className="mt-2 space-y-2">{guests.data?.map(guest => <div key={guest.id} className="flex gap-2"><input aria-label={t("guestName")} defaultValue={guest.name ?? ""} onBlur={event => { if (event.target.value !== (guest.name ?? "")) update.mutate({ guestId: guest.id, name: event.target.value || null, accommodationType: guest.accommodationType }); }} placeholder={t("guestName")} className="min-w-0 flex-1 rounded-lg border border-forest/15 px-2 py-1.5 text-xs"/><select aria-label={t("accommodation")} defaultValue={guest.accommodationType} onChange={event => update.mutate({ guestId: guest.id, name: guest.name, accommodationType: event.target.value as "bed" | "sofa" | "tent" })} className="rounded-lg border border-forest/15 bg-white px-2 py-1.5 text-xs text-forest"><option value="bed">{t("beds")}</option><option value="sofa">{t("sofas")}</option><option value="tent">{t("tents")}</option></select></div>)}</div></details>;
}
