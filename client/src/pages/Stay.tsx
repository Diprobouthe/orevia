import { useAuth } from "@/_core/hooks/useAuth";
import { PublicLayout } from "@/components/PublicLayout";
import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { CheckCircle2, MailCheck, Minus, Plus, TentTree } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type Counts = { beds: number; sofas: number; tents: number };
const tomorrow = () => { const date = new Date(); date.setDate(date.getDate() + 1); return date.toISOString().slice(0, 10); };
const afterTomorrow = () => { const date = new Date(); date.setDate(date.getDate() + 2); return date.toISOString().slice(0, 10); };

function CountControl({ label, value, maximum, onChange }: { label: string; value: number; maximum?: number | null; onChange: (value: number) => void }) {
  return <div className="flex items-center justify-between rounded-2xl border border-forest/10 bg-white p-4"><div><p className="font-bold text-forest">{label}</p>{maximum !== undefined && <p className="mt-1 text-xs text-forest/55">{maximum === null ? "∞" : maximum} διαθέσιμα</p>}</div><div className="flex items-center gap-3"><button aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(0, value - 1))} className="grid h-9 w-9 place-items-center rounded-full bg-sand text-forest"><Minus className="h-4 w-4"/></button><output className="w-5 text-center font-bold text-forest">{value}</output><button aria-label={`Increase ${label}`} onClick={() => onChange(maximum === null || maximum === undefined ? value + 1 : Math.min(maximum, value + 1))} className="grid h-9 w-9 place-items-center rounded-full bg-forest text-sand"><Plus className="h-4 w-4"/></button></div></div>;
}

export default function Stay() {
  const { t } = useI18n();
  const { isAuthenticated } = useAuth();
  const [mode, setMode] = useState<"individual" | "group">("individual");
  const [arrivalDate, setArrivalDate] = useState(tomorrow());
  const [departureDate, setDepartureDate] = useState(afterTomorrow());
  const [counts, setCounts] = useState<Counts>({ beds: 1, sofas: 0, tents: 0 });
  const [contact, setContact] = useState({ organizerName: "", organizerEmail: "", organizerPhone: "" });
  const [groupName, setGroupName] = useState("");
  const [notes, setNotes] = useState("");
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [links, setLinks] = useState({ invitation: "", management: "" });
  const availability = trpc.refuge.public.availability.useQuery({ arrivalDate, departureDate });
  const profile = trpc.refuge.profile.me.useQuery(undefined, { enabled: isAuthenticated });
  const saveProfile = trpc.refuge.profile.update.useMutation();
  const confirmRegistered = trpc.refuge.bookings.createIndividual.useMutation();
  const startIndividual = trpc.refuge.bookings.startIndividualVerification.useMutation();
  const startGroup = trpc.refuge.bookings.createGroup.useMutation();
  const verifyCode = trpc.refuge.bookings.verifyEmailCode.useMutation();
  const caps = useMemo(() => availability.data?.available ?? { beds: 0, sofas: 0, tents: null }, [availability.data]);
  useEffect(() => { if (profile.data) setContact(value => ({ organizerName: value.organizerName || profile.data.name || "", organizerEmail: value.organizerEmail || profile.data.email || "", organizerPhone: value.organizerPhone || profile.data.phone || "" })); }, [profile.data]);
  const changeCount = (key: keyof Counts) => (value: number) => setCounts(current => ({ ...current, [key]: value }));
  const base = { arrivalDate, departureDate, accommodation: counts, allocationPreference: "Keep our group together if possible", notes: notes || undefined };
  const complete = (result: { reference: string; invitationToken?: string | null; managementToken?: string | null }) => {
    toast.success(`${t("verifiedBookingSuccess")} · ${result.reference}`);
    setVerificationToken(null);
    if (result.invitationToken) setLinks({ invitation: `${window.location.origin}/group/${result.invitationToken}`, management: result.managementToken ? `${window.location.origin}/group/${result.invitationToken}?manage=${encodeURIComponent(result.managementToken)}` : "" });
  };
  const submit = async () => {
    try {
      if (!contact.organizerName || !contact.organizerEmail || !contact.organizerPhone || (mode === "group" && !groupName)) return toast.error(t("bookingContact"));
      if (profile.data?.emailVerified && profile.data.email?.toLowerCase() === contact.organizerEmail.toLowerCase()) {
        if (!profile.data.phone) await saveProfile.mutateAsync({ phone: contact.organizerPhone });
        if (mode === "individual") complete(await confirmRegistered.mutateAsync({ ...base, phone: contact.organizerPhone }));
        else {
          const result = await startGroup.mutateAsync({ ...base, ...contact, groupName });
          if ("verificationToken" in result) { setVerificationToken(result.verificationToken); toast.success(t("verificationSent")); } else complete(result);
        }
        return;
      }
      const result = mode === "individual" ? await startIndividual.mutateAsync({ ...base, ...contact }) : await startGroup.mutateAsync({ ...base, ...contact, groupName });
      if ("verificationToken" in result) { setVerificationToken(result.verificationToken); toast.success(t("verificationSent")); } else complete(result);
    } catch (error) { toast.error(error instanceof Error ? error.message : t("bookingContact")); }
  };
  const confirm = async () => { try { complete(await verifyCode.mutateAsync({ verificationToken: verificationToken!, code: verificationCode })); } catch (error) { toast.error(error instanceof Error ? error.message : t("verificationCode")); } };
  const pending = confirmRegistered.isPending || startIndividual.isPending || startGroup.isPending || saveProfile.isPending;
  return <PublicLayout><section className="container py-9 sm:py-14"><div className="max-w-xl"><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-forest/55">{t("stay")}</p><h1 className="mt-3 font-serif text-4xl leading-[1.04] text-forest sm:text-5xl">{t("stayTitle")}</h1><p className="mt-4 text-sm leading-6 text-forest/65">{t("stayBody")}</p></div><div className="mt-8 grid gap-5 lg:grid-cols-[1fr_0.85fr]"><div className="rounded-[2rem] bg-forest p-5 text-sand shadow-refuge sm:p-7"><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold">{t("arrival")}<input value={arrivalDate} onChange={event => setArrivalDate(event.target.value)} type="date" className="mt-2 w-full rounded-xl bg-white/10 px-3 py-3 text-sand ring-1 ring-white/20"/></label><label className="text-sm font-bold">{t("departure")}<input value={departureDate} onChange={event => setDepartureDate(event.target.value)} type="date" className="mt-2 w-full rounded-xl bg-white/10 px-3 py-3 text-sand ring-1 ring-white/20"/></label></div><div className="mt-5 flex items-center justify-between border-t border-white/15 pt-5"><div><p className="font-serif text-xl">{t("availability")}</p><p className="mt-1 text-xs text-sand/65">{availability.isFetching ? t("loading") : t("campingAlways")}</p></div><TentTree className="h-7 w-7 text-[#d3a56d]"/></div><div className="mt-4 grid grid-cols-3 gap-2 text-center">{[[caps.beds, t("beds")], [caps.sofas, t("sofas")], [caps.tents === null ? "∞" : caps.tents, t("tents")]].map(([value, label]) => <div key={String(label)} className="rounded-xl bg-white/10 px-2 py-3"><strong className="block text-lg">{value}</strong><span className="text-[10px] uppercase tracking-wide text-sand/65">{label}</span></div>)}</div></div><div className="rounded-[2rem] bg-card p-5 shadow-refuge sm:p-7"><div className="flex rounded-2xl bg-sand p-1"><button onClick={() => setMode("individual")} className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold ${mode === "individual" ? "bg-white text-forest shadow-sm" : "text-forest/55"}`}>{t("individualBooking")}</button><button onClick={() => setMode("group")} className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold ${mode === "group" ? "bg-white text-forest shadow-sm" : "text-forest/55"}`}>{t("groupBooking")}</button></div><div className="mt-5 space-y-3"><CountControl label={t("numberOfBeds")} value={counts.beds} maximum={caps.beds} onChange={changeCount("beds")}/><CountControl label={t("numberOfSofas")} value={counts.sofas} maximum={caps.sofas} onChange={changeCount("sofas")}/><CountControl label={t("numberOfTents")} value={counts.tents} maximum={caps.tents} onChange={changeCount("tents")}/></div>{mode === "group" && <input aria-label={t("groupName")} value={groupName} onChange={event => setGroupName(event.target.value)} placeholder={t("groupName")} className="mt-5 w-full rounded-xl border border-forest/15 bg-white px-3 py-3 text-sm"/>}<div className="mt-5 rounded-2xl bg-sand/65 p-4"><p className="text-sm font-extrabold text-forest">{t("bookingContact")}</p><div className="mt-3 space-y-3"><input aria-label={t("contactName")} value={contact.organizerName} onChange={event => setContact({ ...contact, organizerName: event.target.value })} placeholder={t("contactName")} className="w-full rounded-xl border border-forest/15 bg-white px-3 py-3 text-sm"/><input aria-label={t("email")} value={contact.organizerEmail} onChange={event => setContact({ ...contact, organizerEmail: event.target.value })} placeholder={t("email")} type="email" className="w-full rounded-xl border border-forest/15 bg-white px-3 py-3 text-sm"/><input aria-label={t("phone")} value={contact.organizerPhone} onChange={event => setContact({ ...contact, organizerPhone: event.target.value })} placeholder={t("phone")} type="tel" className="w-full rounded-xl border border-forest/15 bg-white px-3 py-3 text-sm"/><textarea aria-label={t("notes")} value={notes} onChange={event => setNotes(event.target.value)} placeholder={t("notes")} className="min-h-20 w-full rounded-xl border border-forest/15 bg-white px-3 py-3 text-sm"/></div></div>{verificationToken ? <div className="mt-5 rounded-2xl border border-forest/15 bg-white p-4"><div className="flex items-center gap-2 text-forest"><MailCheck className="h-5 w-5"/><p className="font-extrabold">{t("verificationTitle")}</p></div><p className="mt-2 text-sm leading-5 text-forest/65">{t("verificationBody")}</p><input aria-label={t("verificationCode")} value={verificationCode} onChange={event => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder={t("verificationCode")} className="mt-4 w-full rounded-xl border border-forest/15 px-3 py-3 text-center text-lg font-bold tracking-[.35em] text-forest"/><button disabled={verificationCode.length !== 6 || verifyCode.isPending} onClick={confirm} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-extrabold text-sand disabled:opacity-50"><CheckCircle2 className="h-4 w-4"/>{t("confirmVerificationCode")}</button></div> : <button disabled={pending} onClick={submit} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-forest px-4 py-3.5 text-sm font-extrabold text-sand disabled:opacity-50"><CheckCircle2 className="h-4 w-4"/>{profile.data?.emailVerified && profile.data.phone && mode === "individual" ? t("createBooking") : t("sendVerificationCode")}</button>}{links.invitation && <div className="mt-5 rounded-xl bg-sand p-3"><p className="text-xs font-bold text-forest/60">{t("invitationLink")}</p><input value={links.invitation} readOnly className="mt-2 w-full rounded-lg border-0 bg-white px-2 py-2 text-xs text-forest"/>{links.management && <input value={links.management} readOnly className="mt-2 w-full rounded-lg border-0 bg-white px-2 py-2 text-xs text-forest"/>}</div>}</div></div></section></PublicLayout>;
}
