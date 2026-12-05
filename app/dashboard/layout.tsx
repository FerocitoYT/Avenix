"use client";
import {useLanguage,LanguageSelector} from "@/components/language-provider";
import {RotatingBanner} from "@/components/rotating-banner";
import {NotificationCenter} from "@/components/dashboard/notification-center";


import React, { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AvenixLogo } from "@/components/brand/logo";
import { orderedBotDashboardModules } from "@/lib/bot-dashboard-modules";
import { BotManagerShell } from "@/components/dashboard/bot-manager-shell";
import {
  BookOpen,
  LayoutDashboard,
  Bot,
  Package,
  CreditCard,
  LifeBuoy,
  User,
  LogOut,
  Bell,
  Menu,
  X,
  ShieldCheck,
  Server,
  Layers,
  ChevronRight,
  Sparkles,
  Settings,
  Ticket,
  Shield,
  UserCheck,
  Palette,
  Workflow,
  ShoppingBag,
  History,
  Activity,
} from "lucide-react";

interface DashboardUser {
  id: string;
  name: string;
  email: string;
  role: string;
  companyName?: string | null;
}

function DashboardLayoutInner({
  children,
}: {
  children: React.ReactNode;
}) {
  const {t,lang}=useLanguage();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [maintenance,setMaintenance]=useState<{mode:string;until:number|null;reason:string}|null>(null);
  const [maintenanceChecked,setMaintenanceChecked]=useState(false);
  useEffect(()=>{let active=true;let busy=false;const check=async()=>{if(busy)return;busy=true;try{const r=await fetch("/api/maintenance",{cache:"no-store"});if(!r.ok)throw Error("Estado no disponible");const d=await r.json();if(active){setMaintenance(d);setMaintenanceChecked(true)}}catch{if(active)setMaintenanceChecked(false)}finally{busy=false}};void check();const timer=setInterval(()=>void check(),5000);return()=>{active=false;clearInterval(timer)}},[]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingsOpen,setSettingsOpen]=useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => {
        if (!res.ok) {
          router.push("/auth/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if(data?.staffEnrollmentRequired&&window.location.pathname!=="/dashboard/seguridad"){router.replace("/dashboard/seguridad");return;}
        if(data?.emailVerificationRequired){router.replace("/auth/verify-email");return;}
        if (data && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => router.push("/auth/login"))
      .finally(() => setLoading(false));
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const navItems=[{label:t("Mis servidores","My servers"),href:"/dashboard/bots",icon:Bot},{label:t("Facturación y pagos","Billing & payments"),href:"/dashboard/facturacion",icon:CreditCard}];
  const settingsItems=[{label:t("Mi cuenta","My account"),href:"/dashboard/cuenta",icon:User},{label:t("Mis servicios","My services"),href:"/dashboard/servicios",icon:Layers},{label:t("Mis pedidos","My orders"),href:"/dashboard/pedidos",icon:Package},{label:t("Soporte y tickets","Support & tickets"),href:"/dashboard/soporte",icon:LifeBuoy},{label:t("Documentación","Documentation"),href:"/documentacion",icon:BookOpen}];
  useEffect(()=>{setMobileOpen(false);setSettingsOpen(false);},[pathname]);
  const settingsMenu=()=> <div className="space-y-1"><button type="button" aria-expanded={settingsOpen} aria-label={t("Ajustes de cuenta","Account settings")} onClick={()=>setSettingsOpen(x=>!x)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800"><Settings className="h-5 w-5"/><span className="flex-1 text-left">{t("Ajustes","Settings")}</span><ChevronRight className={`h-4 w-4 transition-transform ${settingsOpen?"rotate-90":""}`}/></button>{settingsOpen&&<div className="space-y-1 border-l border-slate-700 pl-2">{settingsItems.map(item=><Link key={item.href} href={item.href} onClick={()=>{setMobileOpen(false);setSettingsOpen(false)}} aria-current={pathname===item.href?"page":undefined} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${pathname===item.href?"bg-blue-500/15 text-blue-300":"text-slate-400 hover:bg-slate-800 hover:text-white"}`}><item.icon className="h-4 w-4"/>{item.label}</Link>)}{user?.role==="ADMIN"&&<Link href="/admin" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-indigo-300"><ShieldCheck className="h-4 w-4"/>{t("Administración","Administration")}</Link>}<button onClick={handleLogout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-red-300 hover:bg-red-500/10"><LogOut className="h-4 w-4"/>{t("Cerrar sesión","Sign out")}</button></div>}</div>;
  const navigation=()=> <nav aria-label={t("Panel de cliente","Customer dashboard")} className="space-y-1">{navItems.map(item=>{const selected=pathname.startsWith(item.href);return <Link key={item.href} href={item.href} aria-current={selected?"page":undefined} onClick={()=>setMobileOpen(false)} className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold ${selected?"bg-blue-600 text-white":"text-slate-400 hover:bg-slate-800 hover:text-white"}`}><item.icon className="h-4 w-4"/>{item.label}</Link>})}</nav>;
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B1220] flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold tracking-wider uppercase text-blue-400">
            {t("Cargando Axyon Control...","Loading Axyon Control...")}
          </p>
        </div>
      </div>
    );
  }

  const legacyBotEditorPaths = [
    "/dashboard/bots/configuracion",
    "/dashboard/bots/staff",
    "/dashboard/bots/editor",
    "/dashboard/bots/tickets",
    "/dashboard/bots/integraciones",
    "/dashboard/bots/integraciones/historial",
    "/dashboard/bots/diagnostico",
  ];
  const editorBotId = searchParams.get("botId");
  const useBotManagerShell =
    pathname.startsWith("/dashboard/bot/") ||
    (Boolean(editorBotId) && legacyBotEditorPaths.some(path => pathname === path || pathname.startsWith(path + "/")));

  if(/^\/dashboard\/bots?(?:\/|$)/.test(pathname)&&(!maintenanceChecked||maintenance?.mode!=="OFF")){
    return <div className="min-h-screen bg-[#0B1220] flex items-center justify-center p-6"><div className="max-w-md w-full rounded-3xl border border-slate-700 bg-[#111827] p-8 text-center space-y-4"><AvenixLogo/><h1 className="text-2xl font-bold text-white">{t("Panel en mantenimiento","Dashboard under maintenance")}</h1><p className="text-slate-300">{maintenanceChecked?maintenance?.reason:t("Comprobando disponibilidad del servicio…","Checking service availability…")}</p>{maintenanceChecked&&maintenance?.until?<p className="text-sm text-amber-300">{t("Finalización prevista:","Estimated completion:")} {new Date(maintenance.until).toLocaleString(lang==="es"?"es-ES":"en-GB")}</p>:maintenanceChecked&&maintenance?.until===null?<p className="text-sm text-amber-300">{t("Sin hora de finalización estimada.","No estimated completion time.")}</p>:null}<Link href="/dashboard/cuenta" className="inline-block rounded-xl bg-blue-600 px-4 py-3 text-white">{t("Volver a mi cuenta","Back to my account")}</Link>{user?.role==="ADMIN"&&<Link href="/admin/mantenimiento" className="block text-sm text-blue-400">{t("Administrar mantenimiento","Manage maintenance")}</Link>}</div></div>;
  }
  if (useBotManagerShell) {
    return <BotManagerShell botIdOverride={editorBotId || undefined}><NotificationCenter/><RotatingBanner placement="DASHBOARD"/>{children}</BotManagerShell>;
  }

  return <div className="min-h-screen bg-[#0B1220] flex flex-col md:flex-row text-slate-200"><aside className="hidden md:flex sticky top-0 h-dvh w-64 shrink-0 flex-col border-r border-slate-800 bg-[#0e1626] p-5"><div className="mb-5 border-b border-slate-800 pb-5"><AvenixLogo/></div>{navigation()}<div className="mt-auto max-h-[65vh] overflow-y-auto border-t border-slate-800 pt-3">{settingsMenu()}<div className="mt-3 px-3"><LanguageSelector/></div><div className="mt-3 truncate px-3 text-xs text-slate-500">{user?.email}</div></div></aside><header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-800 bg-[#0e1626] p-4 md:hidden"><AvenixLogo size="sm"/><div className="flex gap-2"><button aria-label={t("Ajustes","Settings")} onClick={()=>{setSettingsOpen(true);setMobileOpen(true)}} className="p-2"><Settings className="h-5 w-5"/></button><button aria-label={t("Abrir navegación","Open navigation")} onClick={()=>setMobileOpen(true)} className="p-2"><Menu className="h-6 w-6"/></button></div></header>{mobileOpen&&<div role="dialog" aria-modal="true" aria-label={t("Menú de cliente","Customer menu")} className="fixed inset-0 z-50 flex h-dvh flex-col overflow-y-auto bg-[#0B1220] p-6 md:hidden"><div className="mb-6 flex items-center justify-between"><AvenixLogo/><button aria-label={t("Cerrar menú","Close menu")} onClick={()=>setMobileOpen(false)} className="p-2"><X className="h-6 w-6"/></button></div>{navigation()}<div className="mt-auto border-t border-slate-800 pt-4">{settingsMenu()}<div className="mt-3"><LanguageSelector/></div></div></div>}<main className="min-w-0 flex-1"><NotificationCenter/><RotatingBanner placement="DASHBOARD"/>{children}</main></div>;

}


function DashboardLayoutFallback() {
 const {t}=useLanguage();
  return (
    <div className="min-h-screen bg-[#0B1220] flex items-center justify-center text-slate-400">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold tracking-wider uppercase text-blue-400">
          {t("Cargando Axyon Control...","Loading Axyon Control...")}
        </p>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardLayoutFallback />}>
      <DashboardLayoutInner>{children}</DashboardLayoutInner>
    </Suspense>
  );
}
