import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { toast } from "sonner";

type Booking = { id: number; arrivalDate: string; departureDate: string; beds: number; sofas: number; tents: number; allocationPreference: string | null; notes: string | null };

export function BookingEditor({ booking, onSaved }: { booking: Booking; onSaved: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ arrivalDate: String(booking.arrivalDate).slice(0, 10), departureDate: String(booking.departureDate).slice(0, 10), beds: booking.beds, sofas: booking.sofas, tents: booking.tents });
  const update = trpc.refuge.bookings.update.useMutation({ onSuccess: () => { toast.success(t("bookingUpdated")); setOpen(false); onSaved(); }, onError: error => toast.error(error.message) });
  if (!open) return <button onClick={() => setOpen(true)} className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-forest">{t("editBooking")}</button>;
  return <div className="mt-3 grid w-full gap-2 rounded-xl bg-white p-3 sm:grid-cols-2"><input aria-label={t("arrival")} type="date" value={form.arrivalDate} onChange={event => setForm({ ...form, arrivalDate: event.target.value })} className="rounded-lg border border-forest/15 px-2 py-2 text-xs"/><input aria-label={t("departure")} type="date" value={form.departureDate} onChange={event => setForm({ ...form, departureDate: event.target.value })} className="rounded-lg border border-forest/15 px-2 py-2 text-xs"/><input aria-label={t("beds")} type="number" min="0" value={form.beds} onChange={event => setForm({ ...form, beds: Number(event.target.value) })} placeholder={t("beds")} className="rounded-lg border border-forest/15 px-2 py-2 text-xs"/><input aria-label={t("sofas")} type="number" min="0" value={form.sofas} onChange={event => setForm({ ...form, sofas: Number(event.target.value) })} placeholder={t("sofas")} className="rounded-lg border border-forest/15 px-2 py-2 text-xs"/><input aria-label={t("tents")} type="number" min="0" value={form.tents} onChange={event => setForm({ ...form, tents: Number(event.target.value) })} placeholder={t("tents")} className="rounded-lg border border-forest/15 px-2 py-2 text-xs"/><div className="flex gap-2"><button onClick={() => update.mutate({ bookingId: booking.id, arrivalDate: form.arrivalDate, departureDate: form.departureDate, accommodation: { beds: form.beds, sofas: form.sofas, tents: form.tents } })} disabled={update.isPending} className="flex-1 rounded-lg bg-forest px-2 py-2 text-xs font-bold text-sand">{t("saveChanges")}</button><button onClick={() => setOpen(false)} className="rounded-lg border border-forest/15 px-2 py-2 text-xs font-bold text-forest">{t("cancel")}</button></div></div>;
}
