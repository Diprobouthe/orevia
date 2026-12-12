import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { PublicLayout } from "@/components/PublicLayout";
import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { UsersRound } from "lucide-react";
import { toast } from "sonner";
import { useRoute } from "wouter";
import { GroupManagementPanel } from "./GroupManagement";

export default function GroupInvite() {
  const [, params] = useRoute("/group/:token");
  const token = params?.token ?? "invalid";
  const managementToken = new URLSearchParams(window.location.search).get("manage");
  const { user } = useAuth();
  const { t } = useI18n();
  const invitation = trpc.refuge.bookings.invitation.useQuery({ token });
  const join = trpc.refuge.bookings.joinGroup.useMutation({ onSuccess: () => toast.success(t("joinedGroup")), onError: error => toast.error(error.message) });
  if (managementToken) return <PublicLayout><GroupManagementPanel token={managementToken}/></PublicLayout>;
  return <PublicLayout><section className="container py-12 sm:py-20"><div className="mx-auto max-w-lg rounded-[2rem] bg-forest p-7 text-center text-sand shadow-refuge"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/10"><UsersRound className="h-6 w-6 text-[#d3a56d]"/></div><p className="mt-5 text-xs font-extrabold uppercase tracking-[.2em] text-sand/60">{t("groupInvitation")}</p>{invitation.isLoading ? <p className="mt-5 text-sm text-sand/60">{t("loading")}</p> : invitation.data ? <><h1 className="mt-3 font-serif text-4xl">{invitation.data.groupName}</h1><p className="mt-4 text-sm text-sand/70">{new Date(invitation.data.arrivalDate).toLocaleDateString(undefined, { timeZone: "UTC" })} — {new Date(invitation.data.departureDate).toLocaleDateString(undefined, { timeZone: "UTC" })} · {invitation.data.total} {t("people")}</p><button onClick={() => user ? join.mutate({ token }) : startLogin()} disabled={join.isPending} className="mt-7 w-full rounded-xl bg-sand px-4 py-3 text-sm font-extrabold text-forest">{user ? t("joinGroup") : t("signIn")}</button></> : <p className="mt-5 text-sm text-sand/60">{t("emptyRoutes")}</p>}</div></section></PublicLayout>;
}
