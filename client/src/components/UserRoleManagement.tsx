import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function UserRoleManagement() {
  const { t } = useI18n();
  const users = trpc.refuge.admin.users.useQuery();
  const changeRole = trpc.refuge.admin.setUserRole.useMutation({ onSuccess: () => { users.refetch(); toast.success(t("confirmed")); }, onError: error => toast.error(error.message) });
  const contributors = trpc.refuge.admin.setRouteContributor.useMutation({ onSuccess: () => toast.success(t("confirmed")), onError: error => toast.error(error.message) });
  return <section id="users" className="rounded-[1.7rem] bg-white p-5 shadow-refuge sm:p-6"><h2 className="font-serif text-2xl text-forest">{t("users")}</h2><div className="mt-5 space-y-3">{users.data?.map(user => <div key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sand p-4"><div><p className="font-bold text-forest">{user.name}</p><p className="mt-1 text-xs text-forest/55">{user.email}</p></div><div className="flex flex-wrap gap-2"><select value={user.role} onChange={event => changeRole.mutate({ userId: user.id, role: event.target.value as "user" | "admin" })} className="rounded-lg border border-forest/15 bg-white px-2 py-2 text-xs font-bold text-forest"><option value="user">{t("userRole")}</option><option value="admin">{t("adminRole")}</option></select><button onClick={() => contributors.mutate({ userId: user.id, enabled: true })} className="rounded-lg bg-forest px-3 py-2 text-xs font-bold text-sand">{t("routeContributorRole")}</button></div></div>)}</div></section>;
}
