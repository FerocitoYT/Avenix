import {headers,cookies} from "next/headers";
import {LanguageProvider} from "@/components/language-provider";
import {SiteCampaignPopup} from "@/components/site-campaign-popup";
import {CookieNotice} from "@/components/cookie-notice";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LiveChat } from "@/components/live-chat";

export const metadata: Metadata = {
  title: {
    default: "Axyon | Build beyond limits",
    template: "%s | Axyon",
  },
  description:
    "Desarrollo profesional de bots de Discord personalizados, aplicaciones web de alto rendimiento, hosting cloud optimizado y automatizaciones para comunidades y empresas.",
  keywords: [
    "Axyon",
    "Bots de Discord personalizados",
    "Desarrollo web Next.js",
    "Hosting bots Discord",
    "Automatizaciones API",
    "Software a medida",
    "Axyon Control",
  ],
  authors: [{ name: "Axyon Team" }],
  creator: "Axyon",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: "/",
    title: "Axyon — Build beyond limits",
    description:
      "Transformamos tus ideas en soluciones digitales. Bots de Discord a medida, plataformas web modernas y hosting de alta disponibilidad.",
    siteName: "Axyon",
  },
  twitter: {
    card: "summary_large_image",
    title: "Axyon — Build beyond limits",
    description:
      "Transformamos tus ideas en soluciones digitales. Bots de Discord a medida, plataformas web modernas y hosting de alta disponibilidad.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#0B1220",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const h=headers();const saved=cookies().get("axyon_language")?.value;
  const country=(h.get("x-vercel-ip-country")||"").toUpperCase();
  const spanish=new Set(["ES","MX","AR","BO","CL","CO","CR","CU","DO","EC","SV","GQ","GT","HN","NI","PA","PY","PE","PR","UY","VE"]);
  const english=new Set(["US","GB","IE","AU","NZ","CA","JM","TT","BB","BS","BZ","GY","AG","DM","GD","KN","LC","VC"]);
  const preferred=(h.get("accept-language")||"").split(",").map(s=>{const [tag,...params]=s.trim().split(";");const q=params.find(p=>p.trim().startsWith("q="));return {lang:tag.toLowerCase().split("-")[0],q:q?Number(q.trim().slice(2)):1}}).filter(x=>x.q>0&&["es","en"].includes(x.lang)).sort((a,b)=>b.q-a.q)[0]?.lang;
  const lang=saved==="es"||saved==="en"?saved:preferred==="es"||preferred==="en"?preferred:spanish.has(country)?"es":english.has(country)?"en":"en";
  return (
    <html lang={lang} className="dark">
      <body className="font-sans antialiased bg-[#0B1220] text-[#F8FAFC] min-h-screen selection:bg-blue-500/30 selection:text-white">
        <div className="relative flex min-h-screen flex-col">
          <LanguageProvider initialLanguage={lang}>{children}
          <CookieNotice /><LiveChat /><SiteCampaignPopup /></LanguageProvider>
        </div>
      </body>
    </html>
  );
}
