"use client";
import {useLanguage} from "@/components/language-provider";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {AvenixLogoIcon} from "@/components/brand/logo";
import {RotatingBanner} from "@/components/rotating-banner";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import {
  Bot,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  Terminal,
  Layers,
  ChevronDown,
  Lock,
  Headphones,
  Check,
  Server,
  Activity,
  Cpu,
  Ticket,
  Sliders,
  DollarSign,
  Users,
} from "lucide-react";

export default function HomePage() {
 const {t}=useLanguage();
 const [premiumReady,setPremiumReady]=useState(false);
 useEffect(()=>{fetch("/api/checkout/methods",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>setPremiumReady(d?.creem?.premium===true)).catch(()=>{});},[]);
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");

  const botFeatures = [
    {
      icon: ShieldCheck,
      title:t("Moderación & Sistema Anti-Raid","Moderation & anti-raid system"),
      description:t("Filtros de spam automáticos, detección de links maliciosos, protección contra entradas masivas (anti-raid) y registro de sanciones en base de datos.","Automatic spam filters, malicious link detection, raid protection and moderation records."),
    },
    {
      icon: Ticket,
      title:t("Sistema de Tickets Profesional","Professional ticket system"),
      description:t("Creación de canales de soporte privados con botones interactivos, asignación de moderadores y generación automática de transcripciones en HTML.","Create private support channels with interactive buttons, moderator assignments and automatic HTML transcripts."),
    },
    {
      icon: Zap,
      title:t("Verificación y Roles Automáticos","Verification & automatic roles"),
      description:t("Sistemas de bienvenida interactivos, botones de selección de roles por reacción y validación para evitar cuentas falsas o bots atacantes.","Interactive welcome systems, reaction-based role selection and verification to help prevent fake accounts and malicious bots."),
    },
    {
      icon: Terminal,
      title:t("Panel Web Axyon Control","Axyon Control web dashboard"),
      description:t("Gestiona la configuración de tu bot, consulta logs en tiempo real, reinicia la instancia y ajusta colores de embeds desde tu navegador.","Manage your bot settings, view real-time logs, restart the instance and customize embed colors from your browser."),
    },
    {
      icon: Server,
      title:t("Infraestructura Cloud Europea Dedicada","Dedicated European cloud infrastructure"),
      description:t("Tu bot opera en contenedores aislados de alto rendimiento en Alemania y España con 99.9% de disponibilidad garantizada y protección Anti-DDoS.","Your bot runs in isolated high-performance containers in Germany and Spain, with 99.9% guaranteed availability and DDoS protection."),
    },
    {
      icon: Headphones,
      title:t("Soporte Técnico Directo 24/7","Direct 24/7 technical support"),
      description:t("Atención técnica prioritaria por parte de desarrolladores especializados para resolver cualquier duda o configuración de tu servidor.","Priority technical support from specialist developers to help with questions and server configuration."),
    },
  ];

  const botFaqs = [
    {
      question:t("¿Cómo se añade el bot a mi servidor de Discord?","How do I add the bot to my Discord server?"),
      answer:t("Tras completar la suscripción, recibirás un enlace de invitación oficial de Axyon Control para vincular el bot a tu servidor con los permisos necesarios en menos de un minuto.","After subscribing, you will receive an official Axyon Control invitation link to connect the bot to your server with the necessary permissions in under a minute."),
    },
    {
      question:t("¿Puedo personalizar el nombre, foto de perfil y colores del bot?","Can I customize the bot's name, profile picture and colors?"),
      answer:t("Sí. A través del panel Axyon Control puedes personalizar los colores hexadecimales de los mensajes embeds, prefijos y textos de bienvenida para adaptarlos a la identidad de tu servidor.","Yes. Axyon Control lets you customize embed colors, prefixes and welcome messages to match your server's identity."),
    },
    {
      question:t("¿Qué diferencia hay entre el pago mensual de 9 € y el anual de 70 €?","What is the difference between the €9 monthly and €70 annual plans?"),
      answer:t("El plan mensual tiene un coste de 9,00 € al mes facturado periódicamente. El plan anual ofrece un descuento especial costando solo 70,00 € al año (equivalente a ~5,83 €/mes), lo que supone un ahorro directo de 38,00 € al año.","The monthly plan costs €9 per month. The annual plan costs €70 per year (about €5.83 per month), saving €38 annually."),
    },
    {
      question:t("¿Hay límite de miembros, canales o mensajes en mi servidor?","Is there a limit on server members, channels or messages?"),
      answer:t("No. Tu bot cuenta con recursos garantizados en servidor y no tiene restricciones en el número de miembros de tu comunidad ni en el volumen de comandos ejecutados.","No. Your bot has guaranteed server resources and no restrictions on community member counts or command volume."),
    },
    {
      question:t("¿Puedo cancelar la suscripción en cualquier momento?","Can I cancel my subscription at any time?"),
      answer:t("Sí. Puedes cancelar la renovación automática en cualquier momento desde tu portal de pagos disponible en Axyon Control sin penalizaciones.","Yes. You can cancel automatic renewal at any time through your payment portal in Axyon Control without penalties."),
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-[#0B1220]">
      <Navbar />

      <main>
      <div className="pt-24"><RotatingBanner placement="HOME"/></div>
      <section className="relative isolate overflow-hidden bg-tech-grid pt-8 pb-16 md:pt-16 md:pb-24">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-blue-950/60 via-[#0B1220] to-indigo-950/40" />
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-2 text-xs font-semibold tracking-wider text-blue-300"><Sparkles className="h-4 w-4" /> AXYON · BUILD BEYOND LIMITS</p>
              <h1 className="mt-7 max-w-2xl font-display text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-6xl">{t("Tu comunidad.","Your community.")}<br/><span className="bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">{t("Todo bajo control.","Everything under control.")}</span></h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">{t("Potencia tu servidor de Discord con Axyon Bot. Automatiza tareas, protege a tus miembros y centraliza el soporte desde un único panel: Axyon Control.","Power up your Discord server with Axyon Bot. Automate tasks, protect your members and centralize support in Axyon Control.")}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a href="#tarifas" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-4 font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-300">{t("Ver planes desde 2,40 €/mes","View plans from €2.40/month")} <ArrowRight className="h-5 w-5" /></a>
                <Link href="/dashboard" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-900/70 px-6 py-4 font-semibold text-white transition hover:border-blue-400"><Terminal className="h-5 w-5 text-blue-400" /> Axyon Control</Link>
              </div>
              <p className="mt-5 text-sm text-slate-400">{t("Plan anual por 70 € · Ahorra 38 € al año","Annual plan for €70 · Save €38 per year")}</p>
            </div>
            <div className="relative rounded-3xl border border-blue-400/20 bg-[#111827] p-3 shadow-2xl shadow-blue-950/60 sm:p-5">
              <div className="flex items-center justify-between border-b border-slate-700/70 pb-4">
                <div className="flex items-center gap-3"><div className="rounded-xl bg-blue-600/20 p-3 text-blue-300"><AvenixLogoIcon size="md"/></div><div><p className="font-bold text-white">Axyon Control</p><p className="text-xs text-slate-400">{t("Vista ilustrativa del panel","Illustrative dashboard preview")}</p></div></div>
                <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs text-blue-300">Dashboard</span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {[
                  { icon: ShieldCheck, title:t("Protección","Protection"), detail:t("Moderación y anti-raid","Moderation and raid protection") },
                  { icon: Ticket, title:t("Soporte","Support"), detail:t("Tickets y transcripciones","Tickets and transcripts") },
                  { icon: Zap, title:t("Automatización","Automation"), detail:t("Roles y bienvenida","Roles and welcome messages") },
                  { icon: Activity, title:t("Actividad","Activity"), detail:t("Registros y gestión","Logs and management") },
                ].map(({icon: Icon,title,detail}) => <div key={title} className="rounded-2xl border border-slate-700/70 bg-[#0B1220] p-4"><Icon className="mb-3 h-5 w-5 text-blue-400"/><p className="text-sm font-semibold text-white">{title}</p><p className="mt-1 text-xs leading-relaxed text-slate-400">{detail}</p></div>)}
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-700/70 bg-slate-800/40 p-4"><Sliders className="h-5 w-5 shrink-0 text-blue-400"/><p className="text-sm text-slate-300">{t("Configura tu bot desde el navegador, sin complicaciones.","Configure your bot directly from your browser.")}</p></div>
            </div>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-4 border-t border-slate-700/70 pt-8 lg:grid-cols-4">
            {[{icon:Server,title:t("Cloud europeo","European cloud"),detail:t("Infraestructura dedicada","Dedicated infrastructure")},{icon:Lock,title:t("Sin publicidad","Ad-free"),detail:t("Una experiencia limpia","A clean experience")},{icon:Headphones,title:t("Soporte técnico","Technical support"),detail:t("Atención especializada","Specialist assistance")},{icon:Layers,title:t("Todo integrado","Fully integrated"),detail:t("Un único ecosistema","One ecosystem")}].map(({icon:Icon,title,detail})=><div key={title} className="flex items-start gap-3"><Icon className="mt-1 h-5 w-5 shrink-0 text-blue-400"/><div><p className="text-sm font-semibold text-white">{title}</p><p className="mt-1 text-xs text-slate-400">{detail}</p></div></div>)}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="grid gap-5 md:grid-cols-2">
          <Link href="/servicios" className="group rounded-2xl border border-slate-800 bg-[#111827] p-7 transition hover:border-blue-500/60"><Cpu className="mb-4 h-7 w-7 text-blue-400"/><h2 className="text-xl font-bold text-white">{t("Soluciones a medida","Custom solutions")}</h2><p className="mt-2 text-sm leading-relaxed text-slate-400">{t("Descubre los servicios de desarrollo y automatización de Axyon.","Explore Axyon's development and automation services.")}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-300">{t("Explorar servicios","Explore services")} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1"/></span></Link>
          <Link href="/presupuesto" className="group rounded-2xl border border-slate-800 bg-[#111827] p-7 transition hover:border-blue-500/60"><Users className="mb-4 h-7 w-7 text-blue-400"/><h2 className="text-xl font-bold text-white">{t("¿Tienes un proyecto en mente?","Have a project in mind?")}</h2><p className="mt-2 text-sm leading-relaxed text-slate-400">{t("Cuéntanos qué necesitas y solicita un presupuesto personalizado.","Tell us what you need and request a custom quote.")}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-300">{t("Solicitar presupuesto","Request a quote")} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1"/></span></Link>
        </div>
      </section>

      <section aria-label={t("Información de facturación","Billing information")} className="mx-auto w-full max-w-5xl px-4 pb-8">
        <div className="rounded-2xl border border-slate-700 bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex gap-3 items-start"><DollarSign className="w-5 h-5 text-blue-400 shrink-0 mt-1"/><div><h2 className="font-semibold text-white">{t("Información de facturación y suscripciones","Billing and subscription information")}</h2><p className="text-sm text-slate-400 mt-1">{t("Consulta el historial de facturas disponibles y gestiona tus pagos y renovaciones desde tu área de cliente. Los precios y los impuestos aplicables se muestran antes de contratar.","View available invoices and manage payments and renewals in your customer area. Prices and applicable taxes are shown before purchase.")}</p><Link href="/legal/terminos" className="text-xs text-blue-400 underline">{t("Condiciones de contratación","Purchase terms")}</Link></div></div>
          <Link href="/dashboard/facturacion" className="shrink-0 text-center rounded-xl bg-slate-800 border border-slate-700 px-4 py-3 text-sm font-semibold text-white">{t("Ver facturación","View billing")}</Link>
        </div>
      </section>
      <section aria-labelledby="topgg-heading" className="mx-auto w-full max-w-5xl px-4 pb-8">
        <div className="flex flex-col items-center justify-between gap-6 rounded-2xl border border-slate-700 bg-[#111827] p-6 sm:flex-row sm:p-8">
          <div className="max-w-md">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-blue-400">{t("Axyon en Top.gg","Axyon on Top.gg")}</p>
            <h2 id="topgg-heading" className="text-xl font-bold text-white">{t("Descubre y apoya al bot oficial","Discover and support the official bot")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{t("Consulta nuestra ficha, estadísticas y valoraciones en Top.gg y apoya a la comunidad de Axyon con tu voto.","Explore our listing, statistics and reviews on Top.gg and support Axyon with your vote.")}</p>
            <a href="https://top.gg/bot/1574356743125729351" target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-300 hover:text-blue-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400">{t("Ver Axyon en Top.gg","View Axyon on Top.gg")} <ArrowRight className="h-4 w-4"/></a>
          </div>
          <a href="https://top.gg/bot/1574356743125729351" target="_blank" rel="noopener noreferrer" aria-label={t("Abrir la ficha oficial de Axyon en Top.gg","Open Axyon's official Top.gg listing")} className="block max-w-full shrink-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://top.gg/api/widget/1574356743125729351.svg" alt={t("Widget oficial de Axyon en Top.gg","Official Axyon Top.gg widget")} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-auto max-w-full rounded-xl"/>
          </a>
        </div>
      </section>
      {/* MÓDULOS Y FUNCIONALIDADES DETALLADAS DEL BOT */}
      <section className="py-24 bg-[#0B1220]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs uppercase font-bold tracking-widest text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
              {t("Características Incluidas","Included features")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 font-display">
              {t("Todo lo que tu servidor necesita en un solo bot","Everything your server needs in one bot")}
            </h2>
            <p className="text-slate-400 mt-3 text-base">
              {t("Centraliza la gestión de tu comunidad con las herramientas de Axyon Bot.","Centralize community management with Axyon Bot tools.")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {botFeatures.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div
                  key={idx}
                  className="p-6 rounded-2xl bg-[#111827] border border-slate-800 hover:border-blue-500/30 transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2 font-display">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECCIÓN DE PRECIOS Y TARIFAS ESPECÍFICA */}
      <section id="tarifas" className="scroll-mt-24 py-16 md:py-24 bg-[#0d1627] border-y border-slate-800/80 relative">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs uppercase font-bold tracking-widest text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
              {t("Tarifas Oficiales","Official pricing")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 font-display">
              {t("Un precio simple, todo incluido","One simple price, everything included")}
            </h2>
            <p className="text-slate-400 mt-2 text-sm">
              {t("Sin funciones bloqueadas ni planes confusos. Todos los módulos y el panel web incluidos.","No locked features or confusing plans. All modules and the web dashboard included.")}
            </p>

            {/* Billing Toggle (Mensual vs Anual) */}
            <div className="mt-8 inline-flex items-center p-1.5 rounded-2xl bg-[#0B1220] border border-slate-800">
              <button
                type="button" aria-pressed={billingCycle === "MONTHLY"} onClick={() => setBillingCycle("MONTHLY")}
                className={`px-5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  billingCycle === "MONTHLY"
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t("Facturación Mensual","Monthly billing")}
              </button>
              <button
                type="button" aria-pressed={billingCycle === "ANNUAL"} onClick={() => setBillingCycle("ANNUAL")}
                className={`px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  billingCycle === "ANNUAL"
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <span>{t("Facturación Anual","Annual billing")}</span>
                <span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-2 py-0.5 rounded-full font-bold">
                  {t("Ahorra 38 €","Save €38")}
                </span>
              </button>
            </div>
          </div>

          {/* Shared Premium plan */}
          <article className="max-w-4xl mx-auto mb-8 rounded-3xl border border-indigo-500/50 bg-[#111827] p-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"><div className="space-y-3"><span className="text-xs font-bold uppercase text-indigo-300">{t("Bot oficial compartido","Official shared bot")}</span><h3 className="text-2xl font-bold text-white">Axyon Premium</h3><div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="shrink-0 whitespace-nowrap text-4xl font-extrabold text-white">{t("2,40 €","€2.40")}</span><span className="text-sm text-slate-400">{t("/ mes · impuestos incluidos","/ month · tax included")}</span></div><p className="text-sm text-slate-300">{t("Un servidor de Discord, todos los módulos compatibles y acceso a Axyon Control. Sin necesidad de crear un bot propio ni proporcionar un token.","One Discord server, all compatible modules and access to Axyon Control. No need to create your own bot or provide a token.")}</p></div><Link href="/checkout?plan=price-axyon-premium-monthly" className="shrink-0 rounded-xl bg-indigo-600 px-5 py-3 text-center text-sm font-bold text-white hover:bg-indigo-500">{premiumReady?t("Contratar por 2,40 €/mes","Subscribe for €2.40/month"):t("Ver plan Premium","View Premium plan")}</Link></article>
          {/* Pricing Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Plan Mensual */}
            <div
              className={`p-8 rounded-3xl bg-[#111827] border transition-all flex flex-col justify-between ${
                billingCycle === "MONTHLY"
                  ? "border-blue-500 shadow-xl shadow-blue-500/10 ring-1 ring-blue-500"
                  : "border-slate-800 opacity-80"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-white font-display">{t("Axyon Bot Mensual","Axyon Bot Monthly")}</h3>
                  <span className="text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    {t("Flexibilidad","Flexibility")}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-6">
                  {t("Ideal para probar todas las funciones o servidores con necesidades mensuales.","Ideal for trying all features or servers with monthly needs.")}
                </p>

                <div className="mb-6 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="shrink-0 whitespace-nowrap text-4xl sm:text-5xl font-extrabold text-white font-display">{t("9,00 €","€9.00")}</span>
                  <span className="text-xs text-slate-400">{t("/ mes (21% IVA inc.)","/ month (21% VAT incl.)")}</span>
                </div>

                <ul className="space-y-3 text-xs text-slate-300 mb-8 pt-4 border-t border-slate-800">
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>{t("Uptime garantizado del 99.9% en servidor europeo","99.9% guaranteed uptime on European servers")}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>{t("Módulo de tickets con transcripción HTML","Ticket module with HTML transcripts")}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>{t("Moderación automática y filtros anti-raid","Automatic moderation and anti-raid filters")}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>{t("Acceso completo a Axyon Control","Full access to Axyon Control")}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>{t("Cancela en cualquier momento sin compromiso","Cancel anytime without commitment")}</span>
                  </li>
                </ul>
              </div>

              <Link
                href="/checkout?plan=price-bot-monthly"
                className="w-full text-center py-3.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
              >
                <span>{t("Contratar por 9 € / mes","Subscribe for €9/month")}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Plan Anual */}
            <div
              className={`relative p-8 rounded-3xl bg-[#111827] border transition-all flex flex-col justify-between ${
                billingCycle === "ANNUAL"
                  ? "border-blue-500 shadow-xl shadow-blue-500/10 ring-1 ring-blue-500"
                  : "border-slate-800"
              }`}
            >
              <div className="absolute -top-3 right-6 px-3 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-blue-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-md">
                {t("Mejor Oferta (Ahorra 38 €)","Best value (Save €38)")}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-white font-display">{t("Axyon Bot Anual","Axyon Bot Annual")}</h3>
                  <span className="text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {t("Recomendado","Recommended")}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-6">
                  {t("Pago único anual equivalente a tan solo ~5,83 € al mes con soporte prioritario continuo.","Annual payment equivalent to about €5.83 per month with ongoing priority support.")}
                </p>

                <div className="mb-6 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="shrink-0 whitespace-nowrap text-4xl sm:text-5xl font-extrabold text-white font-display">{t("70,00 €","€70.00")}</span>
                  <span className="text-xs text-slate-400">{t("/ año (21% IVA inc.)","/ year (21% VAT incl.)")}</span>
                </div>

                <ul className="space-y-3 text-xs text-slate-300 mb-8 pt-4 border-t border-slate-800">
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{t("Todas las funciones del plan mensual","All monthly plan features")}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{t("Ahorro directo de más del 35% frente al pago mensual","Save over 35% compared with monthly billing")}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{t("Soporte técnico VIP con respuesta rápida","VIP technical support with quick responses")}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{t("Copia de seguridad y persistencia anual garantizada","Guaranteed annual backup and persistence")}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{t("Factura oficial correlativa descargable en PDF","Downloadable official PDF invoice")}</span>
                  </li>
                </ul>
              </div>

              <Link
                href="/checkout?plan=price-bot-annual"
                className="w-full text-center py-3.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 hover:scale-[1.01]"
              >
                <span>{t("Contratar por 70 € / año","Subscribe for €70/year")}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ ESPECÍFICO DEL BOT */}
      <section className="py-24 bg-[#0d1627] border-y border-slate-800/80">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="text-xs uppercase font-bold tracking-widest text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
              {t("Preguntas Frecuentes","Frequently asked questions")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 font-display">
              {t("Dudas sobre Axyon Bot","Questions about Axyon Bot")}
            </h2>
            <p className="text-slate-400 mt-2 text-sm">
              {t("Todo lo que necesitas saber antes de contratar el bot para tu servidor.","Everything you need to know before subscribing for your server.")}
            </p>
          </div>

          <div className="space-y-4">
            {botFaqs.map((faq, idx) => (
              <details
                key={idx}
                className="group rounded-2xl bg-[#111827] border border-slate-800/80 p-6 [&_summary::-webkit-details-marker]:hidden transition-all duration-200 open:border-blue-500/40"
              >
                <summary className="flex items-center justify-between cursor-pointer list-none text-white font-semibold text-base sm:text-lg">
                  <span>{faq.question}</span>
                  <span className="ml-4 p-1 rounded-lg bg-slate-800 text-slate-400 group-open:rotate-180 group-open:text-blue-400 transition-transform">
                    <ChevronDown className="w-5 h-5" />
                  </span>
                </summary>
                <p className="mt-4 text-sm text-slate-300 leading-relaxed pt-2 border-t border-slate-800">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* LLAMADA FINAL A LA ACCIÓN */}
      <section className="py-20 relative overflow-hidden bg-gradient-to-b from-[#0B1220] to-[#080d17]">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-blue-500/10 blur-[130px] pointer-events-none" />

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight font-display">
            {t("Lleva tu servidor de Discord al siguiente nivel","Take your Discord server to the next level")}
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-xl mx-auto">
            {t("Únete a las comunidades que confían en Axyon para su moderación, soporte y automatización.","Join communities that trust Axyon for moderation, support and automation.")}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="#tarifas"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/25 transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
            >
              <span>{t("Ver planes desde 2,40 €/mes","View plans from €2.40/month")}</span>
              <ArrowRight className="w-4 h-4" />
            </a>

            <Link
              href="/contacto"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-semibold text-slate-300 bg-slate-900 border border-slate-800 hover:bg-slate-800 hover:text-white transition-all flex items-center justify-center gap-2"
            >
              <span>{t("Consultar con un desarrollador","Talk to a developer")}</span>
            </Link>
          </div>
        </div>
      </section>

      </main>
      <Footer />
    </div>
  );
}
