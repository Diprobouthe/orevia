import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { toast } from "sonner";

export function AdminCredentials() {
  const { t } = useI18n();
  const credentials = trpc.refuge.classicAdmin.credentials.useQuery();
  const [values, setValues] = useState({ username: "", currentPassword: "", newPassword: "" });
  const change = trpc.refuge.classicAdmin.changeCredentials.useMutation({ onSuccess: () => { setValues(value => ({ ...value, currentPassword: "", newPassword: "" })); credentials.refetch(); toast.success(t("confirmed")); }, onError: error => toast.error(error.message) });
  const credential = credentials.data;
  if (!credential) return null;
  return <section id="settings" className="rounded-[1.7rem] bg-white p-5 shadow-refuge sm:p-6"><h2 className="font-serif text-2xl text-forest">{t("settings")}</h2><p className="mt-2 text-sm text-forest/60">{t("adminLogin")}</p><div className="mt-4 grid gap-3 sm:grid-cols-3"><input aria-label={t("username")} value={values.username || credential.username} onChange={event => setValues({ ...values, username: event.target.value })} placeholder={t("username")} className="rounded-xl border border-forest/15 px-3 py-3 text-sm"/><input aria-label={t("currentPassword")} value={values.currentPassword} onChange={event => setValues({ ...values, currentPassword: event.target.value })} placeholder={t("currentPassword")} type="password" className="rounded-xl border border-forest/15 px-3 py-3 text-sm"/><input aria-label={t("newPassword")} value={values.newPassword} onChange={event => setValues({ ...values, newPassword: event.target.value })} placeholder={t("newPassword")} type="password" className="rounded-xl border border-forest/15 px-3 py-3 text-sm"/></div><button disabled={!values.currentPassword || !values.newPassword || change.isPending} onClick={() => change.mutate({ username: values.username || credential.username, currentPassword: values.currentPassword, newPassword: values.newPassword })} className="mt-4 rounded-xl bg-forest px-4 py-3 text-sm font-bold text-sand disabled:opacity-50">{t("changeCredentials")}</button></section>;
}
