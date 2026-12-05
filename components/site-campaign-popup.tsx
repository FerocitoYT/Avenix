"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import {useLanguage} from "@/components/language-provider";
import {AvenixLogoIcon} from "@/components/brand/logo";
import {Megaphone,Gift,Sparkles,X,ArrowRight} from "lucide-react";
import type {SiteCampaign} from "@/lib/site-campaign";
type PublicCampaign=Pick<SiteCampaign,"id"|"kind"|"titleEs"|"titleEn"|"bodyEs"|"bodyEn"|"ctaEs"|"ctaEn"|"href"|"endsAt">;
const publicPath=(p:string)=>["/","/precios","/servicios","/documentacion"].includes(p);
export function SiteCampaignPopup(){
 const {t,lang}=useLanguage();const path=usePathname();
 const [campaign,setCampaign]=useState<PublicCampaign|null>(null);
 const [remember,setRemember]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);const dismissed=useRef(new Set<string>());
 useEffect(()=>{if(!publicPath(path)){setCampaign(null);return;}const c=new AbortController();
 fetch("/api/site-campaign",{cache:"no-store",signal:c.signal}).then(r=>r.ok?r.json():null).then(d=>{
 const v=d?.campaign as PublicCampaign|undefined;if(!v||c.signal.aborted||dismissed.current.has(v.id))return;
 try{if(localStorage.getItem("axyon:campaign:"+v.id)==="hidden"||sessionStorage.getItem("axyon:campaign:"+v.id)==="closed")return;}catch{}
 setRemember(false);setCampaign(v);
 }).catch(()=>{});return()=>c.abort();},[path]);
 useEffect(()=>{const el=dialog.current;if(campaign&&publicPath(path)&&el&&!el.open){el.showModal();return()=>{if(el.open)el.close();};}},[campaign,path]);
 function close(){if(campaign){dismissed.current.add(campaign.id);try{(remember?localStorage:sessionStorage).setItem("axyon:campaign:"+campaign.id,remember?"hidden":"closed");}catch{}}setCampaign(null);}
 if(!campaign||!publicPath(path))return null;
 const Icon=campaign.kind==="PROMOTION"?Gift:campaign.kind==="MARKETING"?Sparkles:Megaphone;
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();close();}} aria-labelledby="axyon-campaign-title" onClick={e=>{if(e.target===e.currentTarget)close();}} className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[85dvh] overflow-y-auto rounded-3xl border border-indigo-400/40 bg-[#111827] text-slate-100 p-0 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"><div className="relative overflow-hidden"><div className="flex items-center justify-between bg-gradient-to-r from-blue-950 via-indigo-950 to-slate-900 p-6"><AvenixLogoIcon size="lg"/><button autoFocus type="button" onClick={close} aria-label={t("Cerrar anuncio","Close announcement")} className="rounded-full bg-slate-800 p-2 hover:bg-slate-700"><X className="h-5 w-5"/></button></div><div className="p-6 sm:p-8 space-y-4"><div className="flex items-center gap-2 text-sm font-bold text-indigo-300"><Icon className="h-5 w-5"/>{campaign.kind==="PROMOTION"?t("Promoción","Promotion"):campaign.kind==="MARKETING"?t("Descubre Axyon","Discover Axyon"):t("Novedades","News")}</div><h2 id="axyon-campaign-title" className="text-2xl sm:text-3xl font-bold break-words">{lang==="en"?campaign.titleEn:campaign.titleEs}</h2><p className="whitespace-pre-wrap break-words text-slate-300 text-sm leading-relaxed">{lang==="en"?campaign.bodyEn:campaign.bodyEs}</p>{campaign.href&&<a href={campaign.href} onClick={close} className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 p-3 font-semibold">{lang==="en"?campaign.ctaEn:campaign.ctaEs}<ArrowRight className="h-4 w-4"/></a>}<label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>{t("No volver a mostrar este anuncio","Don't show this announcement again")}</label><button onClick={close} className="w-full text-center text-sm text-slate-400 hover:text-white py-2">{t("Continuar navegando","Continue browsing")}</button></div></div></dialog>;
}
