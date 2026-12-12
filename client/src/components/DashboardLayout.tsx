import { useAuth } from "@/_core/hooks/useAuth";
import { Brand } from "@/components/Brand";
import { useI18n } from "@/i18n";
import { startLogin } from "@/const";
import { CalendarDays, ClipboardList, Image, LayoutDashboard, Map, Settings2, Soup, Users, BellRing, LogOut } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "./ui/sidebar";
import { Button } from "./ui/button";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { t } = useI18n();
  const [location] = useLocation();
  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-forest/60">{t("loading")}</div>;
  if (!user) return <div className="grid min-h-screen place-items-center bg-sand p-5"><div className="max-w-sm rounded-[2rem] bg-forest p-7 text-center text-sand shadow-refuge"><Brand/><h1 className="mt-6 font-serif text-3xl">{t("signIn")}</h1><p className="mt-3 text-sm leading-6 text-sand/70">{t("signInBody")}</p><Button onClick={() => startLogin()} className="mt-6 w-full bg-sand text-forest hover:bg-white">{t("signIn")}</Button></div></div>;
  const shelterPrefix = location.match(/^\/shelters\/([^/]+)/)?.[0] ?? "";
  const adminBase = shelterPrefix ? `${shelterPrefix}/admin` : "/admin";
  const items = [{ icon: LayoutDashboard, label: t("overview"), href: adminBase }, { icon: ClipboardList, label: t("bookings"), href: `${adminBase}#bookings` }, { icon: CalendarDays, label: t("accommodation"), href: `${adminBase}#occupancy` }, { icon: Soup, label: t("food"), href: `${adminBase}#food` }, { icon: Map, label: t("routes"), href: `${adminBase}#routes` }, { icon: Image, label: t("gallery"), href: `${adminBase}#gallery` }, { icon: Users, label: t("users"), href: `${adminBase}#users` }, { icon: BellRing, label: t("operational"), href: `${adminBase}#operations` }, { icon: Settings2, label: t("settings"), href: `${adminBase}#settings` }];
  return <SidebarProvider><Sidebar collapsible="icon" className="border-r border-forest/10 bg-sand"><SidebarHeader className="p-4"><Brand compact /></SidebarHeader><SidebarContent><SidebarMenu className="px-2">{items.map(item => { const Icon = item.icon; return <SidebarMenuItem key={item.href}><Link href={item.href}><SidebarMenuButton isActive={location === item.href || (item.href === "/admin" && location === "/admin")} tooltip={item.label}><Icon className="h-4 w-4"/><span>{item.label}</span></SidebarMenuButton></Link></SidebarMenuItem>; })}</SidebarMenu></SidebarContent><SidebarFooter className="p-3"><div className="rounded-xl bg-white/60 p-3 text-xs"><p className="truncate font-bold text-forest">{user.name}</p><p className="mt-1 truncate text-forest/55">{user.email}</p><button onClick={logout} className="mt-3 flex items-center gap-2 font-bold text-forest/70"><LogOut className="h-3.5 w-3.5"/>{t("signOut")}</button></div></SidebarFooter></Sidebar><SidebarInset><main className="min-h-screen p-4 sm:p-7">{children}</main></SidebarInset></SidebarProvider>;
}
