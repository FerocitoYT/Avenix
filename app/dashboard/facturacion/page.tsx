"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {useLanguage} from "@/components/language-provider";
import {downloadInvoice} from "@/lib/download-invoice";
import {
  CreditCard,
  FileText,
  Download,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Receipt,
  RotateCw,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function FacturacionPage() {
  const {t,lang}=useLanguage();
  const [cancelBusy,setCancelBusy]=useState<string|null>(null);
  const [cancelError,setCancelError]=useState("");
  const [paypalOffer,setPaypalOffer]=useState<{id:string;eligible:boolean;remaining:number}|null>(null);
  async function paypalAction(id:string,action:string){setCancelBusy(id);setCancelError("");try{const r=await fetch("/api/customer/paypal-retention",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subscriptionId:id,action})});const d=await r.json();if(!r.ok)throw Error("FAILED");if(d.url){window.location.assign(d.url);return;}if(d.cancelled){setPaypalOffer(null);setSubscriptions(old=>old.map(s=>s.id===id?{...s,cancelAtPeriodEnd:true}:s));return;}setPaypalOffer({id,eligible:d.eligible,remaining:d.remaining});}catch{setCancelError(t("No se pudo gestionar este pago. Contacta con soporte.","Could not manage this payment. Contact support."));}finally{setCancelBusy(null);}}
  async function creemPortal(id:string){setCancelBusy(id);setCancelError("");try{const r=await fetch("/api/customer/creem-portal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subscriptionId:id})});const d=await r.json();if(!r.ok||!d.url)throw Error();location.assign(d.url);}catch{setCancelError(t("No se pudo abrir el portal de Creem.","Could not open Creem portal."));}finally{setCancelBusy(null);}}
  async function cancelSubscription(id:string){setCancelBusy(id);setCancelError("");try{const r=await fetch("/api/stripe/cancel",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subscriptionId:id,locale:lang})});const d=await r.json();if(!r.ok||!d.url){setCancelError(d.error==="NO_STRIPE"?t("Esta suscripción no está vinculada a Stripe. Contacta con soporte para cancelarla.","This subscription is not linked to Stripe. Contact support to cancel it."):t("No se pudo abrir la cancelación. Inténtalo de nuevo o contacta con soporte.","Could not open cancellation. Try again or contact support."));return;}window.location.assign(d.url);}catch{setCancelError(t("Error de conexión. Contacta con soporte si persiste.","Connection error. Contact support if it persists."));}finally{setCancelBusy(null);}}
  const [invoices, setInvoices] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);

  useEffect(() => { fetch("/api/customer/overview", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error("Error"); return r.json(); }).then(d => { setSubscriptions(d.subscriptions || []); setInvoices(d.invoices || []); }).catch(() => console.error("No se pudo cargar la facturación")); }, []);

  const [downloading,setDownloading]=useState<string|null>(null);
  const [downloadError,setDownloadError]=useState("");
  async function download(inv:any){setDownloading(inv.id);setDownloadError("");try{await downloadInvoice(inv.id,inv.invoiceNumber);}catch(e){setDownloadError(e instanceof Error?e.message:"Error de descarga");}finally{setDownloading(null);}}
  const [loadingPortal, setLoadingPortal] = useState(false);

  const handleOpenStripePortal = async () => {
    setLoadingPortal(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (data?.url) {
        window.location.href = data.url;
      } else {
        alert("El portal de Stripe se abrirá cuando configures tu clave STRIPE_SECRET_KEY en el servidor.");
      }
    } catch {
      alert("Portal de Stripe no disponible en modo demostración local sin clave de API.");
    } finally {
      setLoadingPortal(false);
    }
  };

  return (
    <div className="p-6 md:p-10 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-display">
            Facturación y Suscripciones
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Historial de facturas oficiales con IVA desglosado y gestión segura de métodos de pago.
          </p>
        </div>

        <button
          onClick={handleOpenStripePortal}
          disabled={loadingPortal}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 flex items-center gap-2 transition-all self-start sm:self-auto"
        >
          <CreditCard className="w-3.5 h-3.5 text-blue-400" />
          <span>Gestionar tarjetas en Stripe</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </button>
      </div>

      {/* Subscriptions Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-[#111827] border border-slate-800 space-y-5">
        <h2 className="text-lg font-bold text-white font-display flex items-center gap-2">
          <RotateCw className="w-4 h-4 text-blue-400" />
          <span>Suscripciones Recurrentes Activas</span>
        </h2>

        {paypalOffer&&<div className="rounded-xl border border-indigo-500/40 p-5 space-y-3"><h3 className="font-bold">{paypalOffer.eligible?t("¡Quédate con Axyon!","Stay with Axyon!"):t("Gestionar plan PayPal","Manage PayPal plan")}</h3>{paypalOffer.eligible&&<p>{t("50 % de descuento en tus próximas dos mensualidades: 4,50 € cada una. Pago manual por PayPal. Después, 9 € por mes sin cobro automático.","50% off your next two monthly renewals: €4.50 each. Manual PayPal payments. Afterwards, €9 per month without automatic billing.")}</p>}{paypalOffer.remaining>0&&<p>{t("Mensualidades con descuento restantes: ","Discounted renewals remaining: ")}{paypalOffer.remaining}</p>}<div className="flex flex-wrap gap-3">{(paypalOffer.eligible||paypalOffer.remaining>0)&&<button disabled={cancelBusy!==null} className="rounded-lg bg-indigo-600 px-4 py-2" onClick={()=>void paypalAction(paypalOffer.id,paypalOffer.eligible?"accept":"renew")}>{t("Renovar por 4,50 €","Renew for €4.50")}</button>}<button disabled={cancelBusy!==null} className="rounded-lg border border-slate-600 px-4 py-2" onClick={()=>void paypalAction(paypalOffer.id,"cancel")}>{t("No renovar","Do not renew")}</button><button onClick={()=>setPaypalOffer(null)} className="px-3 py-2">{t("Cerrar","Close")}</button></div></div>}
        {cancelError&&<p role="alert" className="text-sm text-red-300">{cancelError}</p>}
        {subscriptions.length > 0 ? (
          <div className="space-y-3">
            {subscriptions.map((sub) => (
              <div
                key={sub.id}
                className="p-4 rounded-2xl bg-[#0B1220] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-bold text-white">{sub.planName}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {sub.statusLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {sub.cancelAtPeriodEnd ? "Finaliza el:" : "Vencimiento del período:"}{" "}
                    <span className="text-slate-200 font-medium">{formatDate(sub.renewalDate)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-base font-extrabold text-white font-display">
                    {formatCurrency(sub.amountCents)} / {sub.interval}
                  </span>

                  <button
                    onClick={()=>void (sub.paymentGateway==="CREEM"?creemPortal(sub.id):sub.paymentGateway==="STRIPE"?cancelSubscription(sub.id):paypalAction(sub.id,"quote"))}
                    disabled={cancelBusy!==null||(sub.paymentGateway!=="CREEM"&&(!sub.isActive||sub.cancelAtPeriodEnd))}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700"
                  >
                    {cancelBusy===sub.id?t("Abriendo…","Opening…"):sub.paymentGateway==="CREEM"?t("Gestionar en Creem","Manage in Creem"):sub.cancelAtPeriodEnd?t("Cancelación programada","Cancellation scheduled"):t("Cancelar suscripción","Cancel subscription")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-[#0B1220] border border-slate-800/80 text-center space-y-2">
            <p className="text-xs text-slate-400">No tienes ninguna suscripción activa actualmente.</p>
            <Link
              href="/#tarifas"
              className="inline-block text-xs text-blue-400 hover:underline font-medium"
            >
              Ver suscripciones para bots (desde 9 €/mes)
            </Link>
          </div>
        )}
      </div>

      {/* Invoices List */}
      <div className="p-6 sm:p-8 rounded-3xl bg-[#111827] border border-slate-800 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white font-display flex items-center gap-2">
            <Receipt className="w-4 h-4 text-blue-400" />
            <span>Facturas Emitidas</span>
          </h2>
          <span className="text-xs text-slate-400">Impuestos según factura</span>
        </div>

        {downloadError&&<p role="alert" className="rounded-xl border border-amber-700 bg-amber-950/30 p-3 text-sm text-amber-300">{downloadError}</p>}
        {invoices.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="pb-3 pl-2">Nº Factura</th>
                  <th className="pb-3">Concepto</th>
                  <th className="pb-3">Fecha</th>
                  <th className="pb-3">Base Imponible</th>
                  <th className="pb-3">IVA</th>
                  <th className="pb-3">Total</th>
                  <th className="pb-3">Estado</th>
                  <th className="pb-3 pr-2 text-right">Descarga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pl-2 font-mono font-bold text-blue-400">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3.5 text-white font-medium">{inv.description}</td>
                    <td className="py-3.5 text-slate-400">{formatDate(inv.createdAt)}</td>
                    <td className="py-3.5 text-slate-300">{formatCurrency(inv.baseAmountCents)}</td>
                    <td className="py-3.5 text-slate-400">{formatCurrency(inv.vatAmountCents)}</td>
                    <td className="py-3.5 font-bold text-white font-display">
                      {formatCurrency(inv.totalAmountCents)}
                    </td>
                    <td className="py-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        {inv.statusLabel}
                      </span>
                    </td>
                    <td className="py-3.5 pr-2 text-right">
                      <button
                        disabled={downloading!==null||!["Pagada","ISSUED","UNCOLLECTIBLE","Emitida","Impagada"].includes(inv.statusLabel)}
                        onClick={() => void download(inv)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                        title="Descargar PDF de Factura" aria-label="Descargar factura"
                      >
                        {downloading===inv.id?<RotateCw className="w-3.5 h-3.5 animate-spin"/>:<Download className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-[#0B1220] border border-slate-800/80 text-center">
            <p className="text-xs text-slate-400">No hay facturas emitidas en tu cuenta.</p>
          </div>
        )}
      </div>
    </div>
  );
}
