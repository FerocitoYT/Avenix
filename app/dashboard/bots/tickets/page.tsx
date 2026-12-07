"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import TranscriptAccess from "@/components/dashboard/transcript-access";
import { useSearchParams } from "next/navigation";

type SlaConfig={enabled:boolean;channelId:string;responseMinutes:number;resolutionMinutes:number;idleMinutes:number;hoursEnabled:boolean;timezone:string;days:number[];start:string;end:string;outsideMessage:string};
const defaultSla:SlaConfig={enabled:false,channelId:"",responseMinutes:30,resolutionMinutes:1440,idleMinutes:120,hoursEnabled:false,timezone:"Europe/Madrid",days:[1,2,3,4,5],start:"09:00",end:"18:00",outsideMessage:"Estamos fuera de nuestro horario de atención. Te responderemos lo antes posible."};
type Routing={enabled:boolean;staffIds:string[];maxActive:number;replies:{name:string;text:string}[]};
const defaultRouting:Routing={enabled:false,staffIds:[],maxActive:5,replies:[]};
type Sla={periodDays:number;total:number;capped:boolean;firstResponseMs:number|null;firstResponseCount:number;assignmentMs:number|null;assignmentCount:number;resolutionMs:number|null;resolutionCount:number;staff:{staffId:string;assigned:number;responded:number;resolved:number;firstResponseMs:number|null}[]};
const duration=(ms:number|null)=>{if(ms===null)return "—";const s=Math.floor(ms/1000);return s<60?s+" s":s<3600?Math.floor(s/60)+" min "+s%60+" s":Math.floor(s/3600)+" h "+Math.floor(s%3600/60)+" min";};
type Appearance={content:string;placeholder:string;buttonStyle:"Primary"|"Secondary"|"Success"|"Danger";authorName:string;authorIcon:string;footerIcon:string;titleUrl:string;timestamp:boolean;embedEnabled:boolean};
const appearanceDefault:Appearance={content:"",placeholder:"Elige el tipo de ticket",buttonStyle:"Primary",authorName:"",authorIcon:"",footerIcon:"",titleUrl:"",timestamp:false,embedEnabled:true};
type Panel = { appearance?:Partial<Appearance>; id?: string; channelId:string; title:string; description:string; colorHex:string; imageUrl:string; thumbnailUrl:string; footerText:string; componentType:"BUTTON"|"SELECT"; messageId?:string|null };
type Category = { id?:string; panelId:string|null; name:string; emoji:string; description:string; discordCategoryId:string; supportRoleIds:string[]; maxOpenPerUser:number; welcomeMessage:string; priority:"LOW"|"MEDIUM"|"HIGH"|"URGENT"; formFields:Array<{id:string;label:string;placeholder:string;required:boolean;style:"SHORT"|"PARAGRAPH"}> };
const panelDefault = ():Panel => ({channelId:"",title:"🎫 Centro de soporte",description:"Pulsa una opción para abrir un ticket privado.",colorHex:"#5865F2",imageUrl:"",thumbnailUrl:"",footerText:"",componentType:"BUTTON"});
const categoryDefault = ():Category => ({panelId:null,name:"Soporte",emoji:"📩",description:"Atención a usuarios",discordCategoryId:"",supportRoleIds:[],maxOpenPerUser:1,welcomeMessage:"¡Hola! Describe tu consulta.",priority:"MEDIUM",formFields:[]});
const control="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-100";
const field="block space-y-2 text-xs font-semibold text-slate-300";

export default function TicketSettings(){
 const searchParams=useSearchParams();
 const requestedGuildId=searchParams.get("guildId")||"";
 const [guilds,setGuilds]=useState<Array<{id:string;name:string}>>([]);
 const [guildId,setGuildId]=useState("");
 const [panels,setPanels]=useState<Panel[]>([]);
 const [categories,setCategories]=useState<Category[]>([]);
 const [panel,setPanel]=useState<Panel>(panelDefault);
 const [category,setCategory]=useState<Category>(categoryDefault);
 const [roles,setRoles]=useState("");
 const [saving,setSaving]=useState(false);
 const [slaConfig,setSlaConfig]=useState<SlaConfig>(defaultSla);
 const [routing,setRouting]=useState<Routing>(defaultRouting),[staffInput,setStaffInput]=useState("");
 const [sla,setSla]=useState<Sla|null>(null);
 const [ratingEnabled,setRatingEnabled]=useState(false);
 const [ratingLoaded,setRatingLoaded]=useState(false);
 const [ratings,setRatings]=useState<Array<{ticketId:string;score:number;at:number}>>([]);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 useEffect(()=>{
  void fetch("/api/client/bot-config",{cache:"no-store"}).then(r=>r.json()).then(data=>{
   const all=(data.services||[]).filter((s:any)=>s.subscriptionActive&&s.bot?.guildId).map((s:any)=>({id:s.bot.guildId,name:s.name}));
   setGuilds(all);if(all.length)setGuildId(all.some((g:{id:string})=>g.id===requestedGuildId)?requestedGuildId:all[0].id);
  }).catch(()=>setError("No se han podido cargar tus servidores."));
 },[requestedGuildId]);
 async function load(){
  if(!guildId)return;
  try {
   const response=await fetch(`/api/bot/guilds/${guildId}/tickets`,{cache:"no-store"});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Error cargando tickets");
   setPanels(data.panels||[]);setCategories(data.categories||[]);setRatingEnabled(data.ratingEnabled===true);setRatings(data.ratings||[]);setSla(data.sla||null);setSlaConfig({...defaultSla,...data.slaConfig});setRouting(data.routing||defaultRouting);setStaffInput((data.routing?.staffIds||[]).join(', '));setRatingLoaded(true);
  }catch(e){setError(e instanceof Error?e.message:"Error de conexión")}
 }
 useEffect(()=>{setRatingLoaded(false);setRatings([]);setSla(null);setSlaConfig(defaultSla);setRouting(defaultRouting);setStaffInput('');void load();setPanel(panelDefault());setCategory(categoryDefault());},[guildId]);
 async function save(action:string,payload:any){
  setSaving(true);setError("");setNotice("");
  try {
   const response=await fetch(`/api/bot/guilds/${guildId}/tickets`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...payload})});
   const result=await response.json();
   if(!response.ok){
    const fields=Object.values(result.fields||{}).flat().filter(Boolean).join(". ");
    throw new Error(fields||result.error||"No se pudo guardar");
   }
   setNotice(result.message||"Cambios guardados. El bot actualizará el panel de Discord.");
   if(result.panel?.id)setPanel({...panel,id:result.panel.id,messageId:result.panel.messageId});
   if(result.category?.id)setCategory({...category,id:result.category.id});
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Error guardando los cambios")}
  finally{setSaving(false)}
 }
 const appearance={...appearanceDefault,...panel.appearance};
 const changeAppearance=(patch:Partial<Appearance>)=>setPanel(p=>({...p,appearance:{...appearanceDefault,...p.appearance,...patch}}));
 const buttonColors={Primary:"#5865f2",Secondary:"#4e5058",Success:"#248046",Danger:"#da373c"};
 const changePanel=(patch:Partial<Panel>)=>setPanel(s=>({...s,...patch}));
 const changeCategory=(patch:Partial<Category>)=>setCategory(s=>({...s,...patch}));
 return <main className="mx-auto max-w-6xl space-y-7 p-6 text-white">
  <div><Link href="/dashboard/bots" className="text-indigo-400 text-sm">← Volver al panel</Link><h1 className="mt-3 text-3xl font-bold">🎫 Configuración de tickets</h1><p className="mt-2 text-sm text-slate-400">Personaliza canales, embeds, botones, equipos de soporte, formularios y mensajes de bienvenida. El bot aplicará los cambios desde Neon.</p></div>
  <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 flex items-end gap-4 flex-wrap">
   <label className={field}>Servidor<select value={guildId} onChange={e=>setGuildId(e.target.value)} className={control}>{guilds.length===0&&<option value="">Sin servidor contratado</option>}{guilds.map(g=><option key={g.id} value={g.id}>{g.name} ({g.id})</option>)}</select></label>
   <button className="rounded-lg border border-indigo-500 px-4 py-2 text-sm" onClick={()=>void load()}>Actualizar datos</button>
  </div>
  {error&&<p role="alert" className="rounded-lg bg-red-950 border border-red-700 p-3 text-red-300">{error}</p>}
  {notice&&<p role="status" className="rounded-lg bg-emerald-950 border border-emerald-700 p-3 text-emerald-300">{notice}</p>}
  {guildId&&<TranscriptAccess key={guildId} guildId={guildId}/>}
  {guildId&&<section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"><h2 className="text-lg font-bold">SLA y horarios de atención</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={slaConfig.enabled} onChange={e=>setSlaConfig(s=>({...s,enabled:e.target.checked}))}/> Activar alertas SLA</label><label className={field}>ID del canal privado de alertas del equipo<input className={control} value={slaConfig.channelId} onChange={e=>setSlaConfig(s=>({...s,channelId:e.target.value.trim()}))}/></label><div className="grid gap-3 sm:grid-cols-3">{([{key:"responseMinutes",label:"Primera respuesta",max:10080},{key:"resolutionMinutes",label:"Resolución",max:43200},{key:"idleMinutes",label:"Inactividad",max:10080}] as const).map(x=><label key={x.key} className={field}>{x.label} (minutos)<input className={control} type="number" min={0} max={x.max} value={slaConfig[x.key]} onChange={e=>setSlaConfig(s=>({...s,[x.key]:Number(e.target.value)}))}/></label>)}</div><p className="text-xs text-slate-400">0 desactiva ese objetivo. Se mide tiempo natural transcurrido; las alertas se envían durante el horario de atención si está activado. No se cierran tickets automáticamente.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={slaConfig.hoursEnabled} onChange={e=>setSlaConfig(s=>({...s,hoursEnabled:e.target.checked}))}/> Configurar horario de atención</label>{slaConfig.hoursEnabled&&<><label className={field}>Zona horaria<input className={control} value={slaConfig.timezone} onChange={e=>setSlaConfig(s=>({...s,timezone:e.target.value}))}/></label><div className="flex flex-wrap gap-3">{["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"].map((day,i)=><label key={day} className="text-sm"><input type="checkbox" checked={slaConfig.days.includes(i)} onChange={e=>setSlaConfig(s=>({...s,days:e.target.checked?[...s.days,i]:s.days.filter(d=>d!==i)}))}/> {day}</label>)}</div><div className="grid grid-cols-2 gap-3"><label className={field}>Apertura<input type="time" className={control} value={slaConfig.start} onChange={e=>setSlaConfig(s=>({...s,start:e.target.value}))}/></label><label className={field}>Cierre<input type="time" className={control} value={slaConfig.end} onChange={e=>setSlaConfig(s=>({...s,end:e.target.value}))}/></label></div><label className={field}>Aviso fuera de horario<textarea className={control} rows={3} maxLength={1800} value={slaConfig.outsideMessage} onChange={e=>setSlaConfig(s=>({...s,outsideMessage:e.target.value}))}/></label></>}<button disabled={saving||!ratingLoaded} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm disabled:opacity-50" onClick={()=>void save("SAVE_SLA",{slaConfig})}>Guardar SLA y horarios</button></section>
  {guildId&&<section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"><h2 className="text-lg font-bold">Asignación inteligente y respuestas rápidas</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={routing.enabled} onChange={e=>setRouting(r=>({...r,enabled:e.target.checked}))}/> Activar asignación automática</label><p className="text-sm text-slate-400">Solo se consideran empleados de la lista con cuenta activa vinculada, rol de soporte de la categoría y acceso al ticket. No se comprueba presencia online. Sin candidato, el ticket queda disponible para reclamación manual.</p><label className={field}>IDs de empleados disponibles (máx. 20, separados por comas)<textarea className={control} rows={2} value={staffInput} onChange={e=>setStaffInput(e.target.value)}/></label><label className={field}>Máximo de tickets activos por empleado para asignación automática<input className={control} type="number" min={1} max={50} value={routing.maxActive} onChange={e=>setRouting(r=>({...r,maxActive:Number(e.target.value)}))}/></label><div className="flex justify-between items-center"><h3 className="font-bold">Respuestas predefinidas</h3><button disabled={routing.replies.length>=25} className="text-indigo-400 text-sm" onClick={()=>setRouting(r=>({...r,replies:[...r.replies,{name:"",text:""}]}))}>+ Añadir</button></div><p className="text-xs text-slate-400">Usa /ticket respuesta nombre dentro de un expediente. Para cambiar el responsable, /ticket transferir usuario.</p>{routing.replies.map((reply,i)=><div key={i} className="rounded-xl border border-slate-700 p-3 space-y-2"><input aria-label="Nombre de respuesta" className={control} maxLength={60} placeholder="Nombre de la plantilla" value={reply.name} onChange={e=>setRouting(r=>({...r,replies:r.replies.map((v,j)=>j===i?{...v,name:e.target.value}:v)}))}/><textarea aria-label="Texto de respuesta" className={control} maxLength={1800} rows={3} value={reply.text} onChange={e=>setRouting(r=>({...r,replies:r.replies.map((v,j)=>j===i?{...v,text:e.target.value}:v)}))}/><button className="text-red-400 text-sm" onClick={()=>setRouting(r=>({...r,replies:r.replies.filter((_,j)=>j!==i)}))}>Eliminar</button></div>)}<button disabled={saving||!ratingLoaded} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm disabled:opacity-50" onClick={()=>void save("SAVE_ROUTING",{routing:{...routing,staffIds:staffInput.split(",").map(s=>s.trim()).filter(Boolean)}})}>Guardar gestión del equipo</button></section>}
  {guildId&&sla&&<section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"><h2 className="text-lg font-bold">Rendimiento del soporte</h2><p className="text-sm text-slate-400">Tickets abiertos durante los últimos {sla.periodDays} días: {sla.total}{sla.capped?" (límite de 1.000)":""}. Las medias incluyen únicamente expedientes con la medición disponible; reclamar un ticket no cuenta como respuesta real.</p><div className="grid gap-3 sm:grid-cols-3">{[{label:"Primera respuesta",ms:sla.firstResponseMs,count:sla.firstResponseCount},{label:"Asignación",ms:sla.assignmentMs,count:sla.assignmentCount},{label:"Resolución",ms:sla.resolutionMs,count:sla.resolutionCount}].map(m=><div key={m.label} className="rounded-xl border border-slate-700 p-4"><p className="text-sm text-slate-400">{m.label}</p><p className="text-2xl font-bold">{duration(m.ms)}</p><p className="text-xs text-slate-500">{m.count} expedientes medidos</p></div>)}</div><h3 className="font-bold">Estadísticas del equipo</h3><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs text-slate-400"><tr>{["ID del empleado","Asignados","Primeras respuestas","Cerrados","Respuesta media"].map(l=><th key={l} className="p-2">{l}</th>)}</tr></thead><tbody>{sla.staff.map(s=><tr key={s.staffId} className="border-t border-slate-800"><td className="p-2 font-mono text-xs">{s.staffId}</td><td className="p-2">{s.assigned}</td><td className="p-2">{s.responded}</td><td className="p-2">{s.resolved}</td><td className="p-2">{duration(s.firstResponseMs)}</td></tr>)}</tbody></table></div>{!sla.staff.length&&<p className="text-sm text-slate-400">Todavía no existen mediciones individuales verificadas.</p>}<p className="text-xs text-slate-500">Los cierres realizados por clientes se incluyen en la media general de resolución, no en el contador del personal. Las métricas nuevas se registran desde la actualización del bot.</p></section>}
  {guildId&&<section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
   <h2 className="text-lg font-bold">Valoraciones de soporte</h2>
   <p className="text-sm text-slate-400">Solicita al creador del ticket una puntuación de 1 a 5 estrellas por mensaje privado al cerrar su expediente. Una valoración por ticket.</p>
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!ratingLoaded||saving} checked={ratingEnabled} onChange={e=>setRatingEnabled(e.target.checked)}/> Activar valoraciones</label>
   <button disabled={!ratingLoaded||saving} onClick={()=>void save("SAVE_RATING_CONFIG",{enabled:ratingEnabled})} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm disabled:opacity-50">Guardar valoraciones</button>
   <div className="grid sm:grid-cols-2 gap-3"><div className="rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Satisfacción media</p><p className="text-2xl font-bold">{ratings.length?(ratings.reduce((sum,r)=>sum+r.score,0)/ratings.length).toFixed(2)+" / 5":"—"}</p></div><div className="rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Respuestas (últimas 1000)</p><p className="text-2xl font-bold">{ratings.length}</p></div></div>
   {ratings.slice(0,10).map(r=><div key={r.ticketId} className="flex flex-wrap justify-between gap-2 border-b border-slate-800 pb-2 text-sm"><span className="text-amber-400">{"★".repeat(r.score)}{"☆".repeat(5-r.score)}</span><span className="text-slate-400">AXY-{r.ticketId.toUpperCase()} · {new Date(r.at).toLocaleString("es-ES")}</span></div>)}
  </section>}
  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
   <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
    <div className="flex items-center justify-between"><h2 className="text-lg font-bold">1. Embed y canal del panel</h2><button onClick={()=>setPanel(panelDefault())} className="text-indigo-400 text-sm">+ Nuevo</button></div>
    <label className={field}>Panel a editar<select className={control} value={panel.id||""} onChange={e=>setPanel(panels.find(p=>p.id===e.target.value)||panelDefault())}><option value="">Nuevo panel</option>{panels.map(p=><option key={p.id} value={p.id}>{p.title} · {p.channelId}</option>)}</select></label>
    <label className={field}>Canal donde enviar el panel (ID)<input className={control} value={panel.channelId} onChange={e=>changePanel({channelId:e.target.value})} placeholder="123456789012345678"/></label>
    <label className={field}>Texto fuera del embed<textarea className={control} rows={3} maxLength={2000} value={appearance.content} onChange={e=>changeAppearance({content:e.target.value})} placeholder="Mensaje opcional antes del panel"/></label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={appearance.embedEnabled} onChange={e=>changeAppearance({embedEnabled:e.target.checked})}/> Mostrar embed</label>
    <label className={field}>Título del embed<input className={control} maxLength={256} value={panel.title} onChange={e=>changePanel({title:e.target.value})}/></label>
    <label className={field}>Descripción del embed<textarea className={control} rows={4} maxLength={4000} value={panel.description} onChange={e=>changePanel({description:e.target.value})}/></label>
    <div className="grid grid-cols-2 gap-3">
     <label className={field}>Color<input className={control} type="color" value={panel.colorHex} onChange={e=>changePanel({colorHex:e.target.value})}/></label>
     <label className={field}>Apertura mediante<select className={control} value={panel.componentType} onChange={e=>changePanel({componentType:e.target.value as Panel["componentType"]})}><option value="BUTTON">Botones</option><option value="SELECT">Menú desplegable</option></select></label>
    </div>
    <label className={field}>Imagen del embed (URL https)<input className={control} value={panel.imageUrl||""} onChange={e=>changePanel({imageUrl:e.target.value})}/></label>
    <label className={field}>Miniatura (URL https)<input className={control} value={panel.thumbnailUrl||""} onChange={e=>changePanel({thumbnailUrl:e.target.value})}/></label>
    <label className={field}>Pie de página<input className={control} value={panel.footerText||""} onChange={e=>changePanel({footerText:e.target.value})}/></label>
    <label className={field}>Autor del embed<input className={control} maxLength={256} value={appearance.authorName} onChange={e=>changeAppearance({authorName:e.target.value})}/></label>
    <label className={field}>Icono del autor (URL HTTPS)<input className={control} value={appearance.authorIcon} onChange={e=>changeAppearance({authorIcon:e.target.value})}/></label>
    <label className={field}>Icono del pie (URL HTTPS)<input className={control} value={appearance.footerIcon} onChange={e=>changeAppearance({footerIcon:e.target.value})}/></label>
    <label className={field}>Enlace del título (URL HTTPS)<input className={control} value={appearance.titleUrl} onChange={e=>changeAppearance({titleUrl:e.target.value})}/></label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={appearance.timestamp} onChange={e=>changeAppearance({timestamp:e.target.checked})}/> Mostrar fecha y hora</label>
    {panel.componentType==="SELECT"?<label className={field}>Texto del menú desplegable<input className={control} maxLength={150} value={appearance.placeholder} onChange={e=>changeAppearance({placeholder:e.target.value})}/></label>:<label className={field}>Color de los botones<select className={control} value={appearance.buttonStyle} onChange={e=>changeAppearance({buttonStyle:e.target.value as Appearance["buttonStyle"]})}><option value="Primary">Azul</option><option value="Secondary">Gris</option><option value="Success">Verde</option><option value="Danger">Rojo</option></select></label>}
    <div className="rounded-xl bg-[#313338] p-4 space-y-2"><p className="text-xs text-slate-400">Vista previa del mensaje</p>{appearance.content&&<p className="whitespace-pre-wrap text-sm">{appearance.content}</p>}{appearance.embedEnabled&&<><div className="border-l-4 bg-slate-900 p-4 rounded-r-lg" style={{borderColor:panel.colorHex}}>{appearance.authorName&&<div className="flex items-center gap-2 text-xs mb-2">{appearance.authorIcon&&<img src={appearance.authorIcon} className="w-5 h-5 rounded-full" alt=""/>}{appearance.authorName}</div>}{panel.thumbnailUrl&&<img src={panel.thumbnailUrl} className="float-right w-16 h-16 object-cover rounded ml-2" alt=""/>}<strong>{panel.title}</strong><p className="whitespace-pre-wrap text-sm text-slate-300 mt-2">{panel.description}</p>{panel.imageUrl&&<img src={panel.imageUrl} alt="Vista previa" className="mt-2 rounded max-h-40"/>}<p className="text-xs text-slate-400 mt-3 flex gap-2 items-center">{appearance.footerIcon&&panel.footerText&&<img src={appearance.footerIcon} className="w-4 h-4 rounded-full" alt=""/>}{panel.footerText}{appearance.timestamp&&" · Hoy"}</p></div></>}{panel.componentType==="SELECT"?<select className="w-full rounded-md bg-[#1e1f22] p-2 text-sm" defaultValue=""><option value="">{appearance.placeholder}</option>{categories.filter(c=>c.panelId&&c.panelId===panel.id).map(c=><option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</select>:<div className="flex gap-2 flex-wrap">{categories.filter(c=>c.panelId&&c.panelId===panel.id).map(c=><span key={c.id} style={{background:buttonColors[appearance.buttonStyle]}} className="rounded-md px-3 py-2 text-xs">{c.emoji} {c.name}</span>)}</div>}</div>
    <button disabled={saving||!guildId||!/^\d{17,22}$/.test(panel.channelId)} onClick={()=>void save("SAVE_PANEL",{panel:{...panel,appearance}})} className="w-full rounded-lg bg-indigo-600 p-3 disabled:opacity-50 font-semibold">Guardar panel y sincronizar con Discord</button>
    {panel.id&&<button disabled={saving} onClick={()=>{if(window.confirm("¿Eliminar la configuración del panel?"))void save("DELETE_PANEL",{panelId:panel.id}).then(()=>setPanel(panelDefault()))}} className="text-red-400 text-sm">Eliminar panel de la web</button>}
    {panel.messageId&&<p className="text-xs text-slate-500">Mensaje publicado: {panel.messageId}</p>}
   </section>
   <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
    <div className="flex justify-between"><h2 className="text-lg font-bold">2. Categorías y tickets privados</h2><button className="text-indigo-400 text-sm" onClick={()=>{setCategory(categoryDefault());setRoles("")}}>+ Nueva</button></div>
    <label className={field}>Categoría a editar<select className={control} value={category.id||""} onChange={e=>{const c=categories.find(x=>x.id===e.target.value)||categoryDefault();setCategory({...c,formFields:Array.isArray(c.formFields)?c.formFields:[]});setRoles(c.supportRoleIds.join(", "))}}><option value="">Nueva categoría</option>{categories.map(c=><option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</select></label>
    <label className={field}>Panel asociado<select className={control} value={category.panelId||""} onChange={e=>changeCategory({panelId:e.target.value||null})}><option value="">Sin asociar</option>{panels.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
    <div className="grid grid-cols-4 gap-3"><label className={field}>Emoji<input className={control} value={category.emoji} onChange={e=>changeCategory({emoji:e.target.value})}/></label><label className={field+" col-span-3"}>Nombre del botón<input className={control} value={category.name} onChange={e=>changeCategory({name:e.target.value})}/></label></div>
    <label className={field}>Descripción<input className={control} value={category.description} onChange={e=>changeCategory({description:e.target.value})}/></label>
    <label className={field}>Categoría de Discord donde se crean los canales (ID)<input className={control} value={category.discordCategoryId} onChange={e=>changeCategory({discordCategoryId:e.target.value})}/></label>
    <label className={field}>IDs de roles de soporte (separados por comas)<input className={control} value={roles} onChange={e=>setRoles(e.target.value)} placeholder="123456789012345678, ..."/></label>
    <div className="grid grid-cols-2 gap-3">
     <label className={field}>Máximo de tickets por usuario<input className={control} type="number" min={1} max={20} value={category.maxOpenPerUser} onChange={e=>changeCategory({maxOpenPerUser:Number(e.target.value)})}/></label>
     <label className={field}>Prioridad<select className={control} value={category.priority} onChange={e=>changeCategory({priority:e.target.value as Category["priority"]})}><option value="LOW">Baja</option><option value="MEDIUM">Media</option><option value="HIGH">Alta</option><option value="URGENT">Urgente</option></select></label>
    </div>
    <label className={field}>Mensaje dentro del ticket<textarea className={control} rows={3} value={category.welcomeMessage} onChange={e=>changeCategory({welcomeMessage:e.target.value})}/></label>
    <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="font-bold text-sm">Preguntas de apertura (máx. 5)</h3><button disabled={category.formFields.length>=5} className="text-indigo-400 text-sm disabled:opacity-50" onClick={()=>changeCategory({formFields:[...category.formFields,{id:"q"+Date.now(),label:"Nueva pregunta",placeholder:"Escribe tu respuesta",required:true,style:"PARAGRAPH"}]})}>+ Añadir</button></div>
     {category.formFields.map((q,i)=><div key={q.id} className="border border-slate-700 rounded-lg p-3 space-y-2"><input className={control} value={q.label} maxLength={45} onChange={e=>changeCategory({formFields:category.formFields.map((v,j)=>j===i?{...v,label:e.target.value}:v)})}/><input className={control} value={q.placeholder} placeholder="Texto de ejemplo" onChange={e=>changeCategory({formFields:category.formFields.map((v,j)=>j===i?{...v,placeholder:e.target.value}:v)})}/><div className="flex items-center gap-3 text-xs"><label><input type="checkbox" checked={q.required} onChange={e=>changeCategory({formFields:category.formFields.map((v,j)=>j===i?{...v,required:e.target.checked}:v)})}/> Obligatoria</label><select className="bg-slate-950 rounded p-2" value={q.style} onChange={e=>changeCategory({formFields:category.formFields.map((v,j)=>j===i?{...v,style:e.target.value as "SHORT"|"PARAGRAPH"}:v)})}><option value="SHORT">Respuesta corta</option><option value="PARAGRAPH">Párrafo</option></select><button className="text-red-400" onClick={()=>changeCategory({formFields:category.formFields.filter((_,j)=>j!==i)})}>Eliminar</button></div></div>)}
    </div>
    <button disabled={saving||!guildId||!/^\d{17,22}$/.test(category.discordCategoryId)} onClick={()=>void save("SAVE_CATEGORY",{category:{...category,supportRoleIds:roles.split(",").map(s=>s.trim()).filter(Boolean)}})} className="w-full rounded-lg bg-indigo-600 p-3 disabled:opacity-50 font-semibold">Guardar categoría y opciones de apertura</button>
    {category.id&&<button disabled={saving} onClick={()=>{if(window.confirm("¿Eliminar categoría?"))void save("DELETE_CATEGORY",{categoryId:category.id}).then(()=>setCategory(categoryDefault()))}} className="text-red-400 text-sm">Eliminar categoría</button>}
   </section>
  </div>
  <p className="text-sm text-slate-400">La publicación se confirma cuando el bot está conectado y tiene permisos. Configurar un panel no significa que Discord lo haya publicado todavía.</p>
 </main>;
}
