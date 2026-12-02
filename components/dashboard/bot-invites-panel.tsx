"use client";


import {getDashboardLocale} from "@/lib/utils";import {TranslateTree} from "@/components/language-provider";import {useEffect,useState} from "react";
type Config={enabled:boolean;logChannelId:string};
type Event={memberId:string;inviterId:string|null;code:string|null;at:number};
type Ranking={userId:string;count:number};
export function BotInvitesPanel({guildId}:{guildId:string}){
 const url="/api/bot/guilds/"+guildId+"/invites";
 const [config,setConfig]=useState<Config>({enabled:false,logChannelId:""});const [events,setEvents]=useState<Event[]>([]);const [ranking,setRanking]=useState<Ranking[]>([]);const [sample,setSample]=useState(0);const [loaded,setLoaded]=useState(false);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 async function load(initial=false){const r=await fetch(url,{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error||"Error de carga");if(initial)setConfig(d.config);setEvents(d.events||[]);setRanking(d.ranking||[]);setSample(d.sampleSize||0);setLoaded(true)}
 useEffect(()=>{setLoaded(false);setEvents([]);setRanking([]);void load(true).catch(e=>setMessage(e.message))},[url]);
 async function save(){setBusy(true);setMessage("");try{const r=await fetch(url,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(config)});const d=await r.json();if(!r.ok)throw Error(d.error||"No se pudo guardar");setMessage("Configuración guardada. El bot actualizará la detección automáticamente.");}catch(e){setMessage(e instanceof Error?e.message:"Error")}finally{setBusy(false)}}
 const section="rounded-2xl border border-slate-800 bg-[#111827] p-5 space-y-4";
 return <TranslateTree><div className="space-y-5">{message&&<p role="status" className="rounded-xl border border-slate-700 p-3">{message}</p>}
 <section className={section}><h3 className="font-bold">Seguimiento de invitaciones</h3><label className="flex gap-2"><input type="checkbox" checked={config.enabled} onChange={e=>setConfig({...config,enabled:e.target.checked})}/>Activar seguimiento</label><label className="block">Canal de registros (ID)<input className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3" value={config.logChannelId} onChange={e=>setConfig({...config,logChannelId:e.target.value})}/></label><p className="text-xs text-slate-400">El bot necesita acceso a las invitaciones y el intent de miembros. Las entradas ambiguas se registran sin atribuirlas a un invitador.</p><button disabled={!loaded||busy} onClick={()=>void save()} className="rounded-xl bg-blue-600 px-4 py-3 disabled:opacity-40">Guardar configuración</button></section>
 <section className={section}><div className="flex justify-between gap-3"><h3 className="font-bold">Clasificación de invitadores</h3><button onClick={()=>void load().catch(e=>setMessage(e.message))}>Actualizar</button></div><p className="text-xs text-slate-400">Clasificación basada en las últimas {sample} entradas registradas (máximo 1000).</p>{ranking.length?ranking.map((r,i)=><div key={r.userId} className="flex justify-between gap-3 border-b border-slate-800 py-2"><span>#{i+1} · {r.userId}</span><strong>{r.count}</strong></div>):<p className="text-slate-400">No hay invitaciones atribuidas.</p>}</section>
 <section className={section}><h3 className="font-bold">Últimas entradas</h3>{events.length?events.map((e,i)=><div key={e.memberId+":"+e.at+":"+i} className="border-b border-slate-800 py-3 text-sm"><p>Miembro: {e.memberId}</p><p className="text-slate-400">Invitador: {e.inviterId||"No determinado"} · Código: {e.code||"—"}</p><p className="text-xs text-slate-500">{new Date(e.at).toLocaleString(getDashboardLocale())}</p></div>):<p className="text-slate-400">No hay entradas registradas.</p>}</section></div></TranslateTree>
}
