"use client";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {MessageCircle,X,Send} from "lucide-react";
type Chat={id:string;closed:boolean;messages:{id:string;staff:boolean;body:string}[]};
export function LiveChat(){
 const path=usePathname();const [open,setOpen]=useState(false);const [chat,setChat]=useState<Chat|null>(null);const [body,setBody]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);
 const hidden=path.startsWith("/admin")||path.startsWith("/dashboard")||path.startsWith("/checkout");
 useEffect(()=>{if(!open||hidden)return;let active=true;const load=async()=>{try{const r=await fetch("/api/live-chat",{cache:"no-store"});if(!r.ok)throw Error();const d=await r.json();if(active)setChat(d.chat);}catch{if(active)setError("No se pudo conectar al chat.");}};void load();const timer=setInterval(load,3000);return()=>{active=false;clearInterval(timer);};},[open,hidden]);
 if(hidden)return null;
 async function send(e:React.FormEvent){e.preventDefault();if(busy||!body.trim())return;setBusy(true);setError("");try{const r=await fetch("/api/live-chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body})});const d=await r.json();if(!r.ok)throw Error(d.error);setChat(d.chat);setBody("");}catch(e){setError(e instanceof Error?e.message:"Error de conexión");}finally{setBusy(false);}}
 return <div className="fixed bottom-5 right-5 z-[90] flex flex-col items-end gap-3">
 {open&&<section aria-label="Chat de soporte" className="w-[min(360px,calc(100vw-40px))] rounded-2xl border border-slate-700 bg-[#111827] shadow-2xl overflow-hidden">
 <header className="bg-blue-600 p-4 flex justify-between items-center"><div><h2 className="font-bold text-white">Soporte Axyon</h2><p className="text-xs text-blue-100">Déjanos tu mensaje</p></div><button aria-label="Cerrar chat" onClick={()=>setOpen(false)}><X/></button></header>
 <div role="log" className="h-64 overflow-y-auto p-4 space-y-3"><p className="text-sm text-slate-300">¡Hola! ¿En qué podemos ayudarte? No compartas contraseñas ni datos de pago.</p>{[...(chat?.messages||[])].reverse().map(m=><div key={m.id} className={`rounded-xl p-3 text-sm whitespace-pre-wrap break-words ${m.staff?"bg-slate-800 mr-6":"bg-blue-700 ml-6"}`}>{m.body}</div>)}</div>
 {error&&<p role="alert" className="px-4 text-xs text-red-300">{error}</p>}
 {chat?.closed?<p className="p-4 text-sm text-slate-400">Conversación cerrada por soporte.</p>:<form onSubmit={send} className="flex gap-2 p-3 border-t border-slate-700"><input aria-label="Mensaje" maxLength={2000} value={body} onChange={e=>setBody(e.target.value)} placeholder="Escribe un mensaje..." className="min-w-0 flex-1 rounded-lg bg-slate-900 p-3 text-sm"/><button disabled={busy||!body.trim()} aria-label="Enviar mensaje" className="rounded-lg bg-blue-600 px-3 disabled:opacity-50"><Send size={18}/></button></form>}
 <a href="/legal/privacidad" className="block px-4 pb-3 text-xs text-slate-400 underline">Privacidad</a></section>}
 <button aria-label={open?"Cerrar soporte":"Abrir soporte"} aria-expanded={open} onClick={()=>setOpen(!open)} className="rounded-full bg-blue-600 p-4 text-white shadow-xl hover:bg-blue-500">{open?<X/>:<MessageCircle/>}</button></div>;
}
