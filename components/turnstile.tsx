"use client";
import {useEffect,useRef,useState} from "react";
import Script from "next/script";
import {useLanguage} from "@/components/language-provider";
type WidgetApi={render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void;reset:(id:string)=>void};
const api=()=> (window as unknown as {turnstile?:WidgetApi}).turnstile;
export const turnstileClientEnabled=process.env.NEXT_PUBLIC_AXYON_TURNSTILE_ENABLED==="true";
export function Turnstile({action,onToken,reset}:{action:string;onToken:(s:string)=>void;reset:number}){
 const {t}=useLanguage();const el=useRef<HTMLDivElement>(null),widget=useRef<string|null>(null);const [ready,setReady]=useState(false),[error,setError]=useState(false);
 const callback=useRef(onToken);callback.current=onToken;
 useEffect(()=>{if(!turnstileClientEnabled||!ready||!el.current||!api())return;const key=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;if(!key){setError(true);return;}try{widget.current=api()!.render(el.current,{sitekey:key,action,theme:"dark",size:"flexible",callback:(token:string)=>{setError(false);callback.current(token);},"expired-callback":()=>callback.current(""),"error-callback":()=>{callback.current("");setError(true);}});}catch{setError(true);}return()=>{if(widget.current!==null)api()?.remove(widget.current);widget.current=null;};},[ready,action]);
 useEffect(()=>{callback.current("");if(widget.current!==null)api()?.reset(widget.current);},[reset]);
 if(!turnstileClientEnabled)return null;
 return <div className="space-y-2"><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={()=>setReady(true)} onError={()=>setError(true)}/><div ref={el}/>{error&&<p role="alert" className="text-xs text-red-300">{t("No se pudo cargar la verificación. Recarga la página.","Could not load verification. Reload the page.")}</p>}</div>;
}
