"use client";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
export type Language="es"|"en";
const Context=createContext({lang:"es" as Language,setLang:(_l:Language|"auto")=>{},automatic:true,t:(es:string,_en:string)=>es});
export function LanguageProvider({children,initialLanguage="es"}:{children:ReactNode;initialLanguage?:Language}){
 const [lang,setLanguage]=useState<Language>(initialLanguage);
 const [automatic,setAutomatic]=useState(true);
 const detect=():Language=>{const preferred=(navigator.languages?.length?navigator.languages:[navigator.language]).map(s=>s.toLowerCase().split("-")[0]).find(s=>s==="es"||s==="en");return preferred==="es"||preferred==="en"?preferred:initialLanguage;};
 useEffect(()=>{try{const saved=localStorage.getItem("axyon:language");if(saved==="es"||saved==="en"){setLanguage(saved);setAutomatic(false)}else{const cookie=document.cookie.match(/(?:^|; )axyon_language=(es|en)(?:;|$)/)?.[1];if(cookie==="es"||cookie==="en"){setLanguage(cookie);setAutomatic(false)}else setLanguage(detect());}}catch{}},[]);
 useEffect(()=>{document.documentElement.lang=lang},[lang]);
 function setLang(l:Language|"auto"){if(l==="auto"){setAutomatic(true);setLanguage(detect());try{localStorage.removeItem("axyon:language");document.cookie="axyon_language=; Path=/; Max-Age=0; SameSite=Lax"}catch{}return;}setAutomatic(false);setLanguage(l);try{localStorage.setItem("axyon:language",l);document.cookie="axyon_language="+l+"; Path=/; Max-Age=31536000; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"")}catch{}}
 return <Context.Provider value={{lang,setLang,automatic,t:(es,en)=>lang==="en"?en:es}}>{children}</Context.Provider>
}
export const useLanguage=()=>useContext(Context);
export function LanguageSelector(){const {lang,setLang,automatic,t}=useLanguage();return <select aria-label="Language / Idioma" value={automatic?"auto":lang} onChange={e=>setLang(e.target.value as Language|"auto")} className="rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs px-2 py-2"><option value="auto">{t("Automático","Automatic")}</option><option value="es">Español</option><option value="en">English</option></select>}
