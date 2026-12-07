"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Save, Shield, Siren } from "lucide-react";

type Config = {
  antiSpamEnabled:boolean; spamThreshold:number; spamTimeWindowSeconds:number; repeatThreshold:number;
  automodAction:"DELETE"|"WARN"|"TIMEOUT"|"KICK"; automodTimeoutSeconds:number; simulationMode:boolean;
  antiRaidEnabled:boolean; raidThreshold:number; raidWindowSeconds:number; raidAction:"TIMEOUT"|"KICK";
  modLogChannelId:string; blockInviteLinks:boolean; blockAllLinks:boolean; filterRepeatedText:boolean;
  antiMassMentionCount:number; minAccountAgeDays:number; bannedWords:string[]; exemptRoleIds:string[]; exemptChannelIds:string[];
};
const defaults:Config={antiSpamEnabled:true,spamThreshold:6,spamTimeWindowSeconds:5,repeatThreshold:4,automodAction:"TIMEOUT",automodTimeoutSeconds:300,simulationMode:false,antiRaidEnabled:false,raidThreshold:10,raidWindowSeconds:10,raidAction:"TIMEOUT",modLogChannelId:"",blockInviteLinks:true,blockAllLinks:false,filterRepeatedText:true,antiMassMentionCount:5,minAccountAgeDays:3,bannedWords:[],exemptRoleIds:[],exemptChannelIds:[]};

const protections = [["antiNuke","Anti-Nuke"],["antiBot","Anti-Bot"],["antiWebhook","Anti-Webhook"],["antiPermissions","Anti-Permisos"],["antiEscalation","Anti-Escalada de privilegios"],["antiMassKick","Anti-Expulsiones"],["antiMassCreate","Anti-Creación masiva"],["antiGuildUpdate","Anti-Cambios del servidor"],["antiIntegration","Anti-Integraciones"]] as const;
type Rule={enabled:boolean;threshold:number;windowSeconds:number;action:"WARN"|"KICK"|"REMOVE_ROLES"|"QUARANTINE"};
type Advanced={simulationMode:boolean;trustedUsers:string[];trustedRoles:string[];quarantineMinutes:number;priorityAlerts:{enabled:boolean;channelId:string;includeHigh:boolean};antiPhishing:{enabled:boolean;blockedDomains:string[]};attachmentSpam:{enabled:boolean;threshold:number};crossChannelSpam:{enabled:boolean;threshold:number;windowSeconds:number;minChannels:number}}&Record<typeof protections[number][0],Rule>;
const defaultRule:Rule={enabled:false,threshold:3,windowSeconds:30,action:"WARN"};
const advancedDefaults:Advanced={simulationMode:true,trustedUsers:[],trustedRoles:[],antiNuke:defaultRule,antiBot:defaultRule,antiWebhook:defaultRule,antiPermissions:defaultRule,antiEscalation:{...defaultRule,threshold:1},antiMassKick:defaultRule,antiMassCreate:defaultRule,antiGuildUpdate:defaultRule,antiIntegration:defaultRule,quarantineMinutes:60,priorityAlerts:{enabled:false,channelId:'',includeHigh:false},antiPhishing:{enabled:false,blockedDomains:[]},attachmentSpam:{enabled:false,threshold:5},crossChannelSpam:{enabled:false,threshold:6,windowSeconds:10,minChannels:3}};
const ids=(value:string)=>value.split(/[\s,]+/).map(x=>x.trim()).filter(Boolean);
export function BotSecurityPanel({guildId}:{guildId:string}){
  const [config,setConfig]=useState<Config>(defaults);
  const [emergency,setEmergency]=useState<{active:boolean;pending:boolean;result:{report:string;at:number}|null}>({active:false,pending:false,result:null});
  const [emergencyBusy,setEmergencyBusy]=useState(false);
  const [confirmEmergency,setConfirmEmergency]=useState<boolean|null>(null);
  const refreshEmergency=async()=>{const r=await fetch(`/api/bot/guilds/${guildId}/security`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"No se pudo consultar el bloqueo");setEmergency(d.emergency);};
  useEffect(()=>{if(!emergency.pending)return;const timer=setInterval(()=>{void refreshEmergency().catch(()=>{});},5000);return()=>clearInterval(timer)},[guildId,emergency.pending]);
  const requestEmergency=async(activate:boolean)=>{setEmergencyBusy(true);setError("");setConfirmEmergency(null);try{const r=await fetch(`/api/bot/guilds/${guildId}/security`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({activate})});const d=await r.json();if(!r.ok)throw new Error(d.error||"No se pudo solicitar el bloqueo");setEmergency(x=>({...x,pending:true,result:null}));}catch(e){setError(e instanceof Error?e.message:"Error solicitando bloqueo")}finally{setEmergencyBusy(false)}};
  const [advanced,setAdvanced]=useState<Advanced>(advancedDefaults);
  const [blockedDomains,setBlockedDomains]=useState("");
  const [trustedUsers,setTrustedUsers]=useState("");
  const [trustedRoles,setTrustedRoles]=useState("");
  const [loaded,setLoaded]=useState(false);
  const [cases,setCases]=useState<any[]>([]);
  type Diagnostic={at:number;status:"OK"|"ERROR";score?:number;error?:string;checks?:Array<{id:string;label:string;ok:boolean;weight:number}>;riskyRoles?:Array<{id:string;name:string;managed:boolean;editable:boolean;everyone:boolean;permissions:string[]}>;backupAt?:number|null};
  const [diagnostic,setDiagnostic]=useState<{pending:boolean;result:Diagnostic|null}>({pending:false,result:null});
  const [scanBusy,setScanBusy]=useState(false);
  const refreshDiagnostic=async()=>{const r=await fetch(`/api/bot/guilds/${guildId}/security`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Error consultando diagnóstico");setDiagnostic(d.diagnostic||{pending:false,result:null});};
  useEffect(()=>{if(!diagnostic.pending)return;const timer=setInterval(()=>void refreshDiagnostic().catch(()=>{}),5000);return()=>clearInterval(timer)},[guildId,diagnostic.pending]);
  const requestDiagnostic=async()=>{setScanBusy(true);setError("");try{const r=await fetch(`/api/bot/guilds/${guildId}/security`,{method:"PATCH"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Error solicitando diagnóstico");setDiagnostic(x=>({...x,pending:true}));}catch(e){setError(e instanceof Error?e.message:"Error solicitando diagnóstico")}finally{setScanBusy(false)}};
  type Timing={count:number;p50:number|null;p95:number|null};
  const [runtime,setRuntime]=useState<{at:number;gatewayPing:number|null;interactions:Timing;messages:Timing;acknowledgements?:Timing}|null>(null);
  type Containment={at:number;userId:string;roleIds:string[];roleDetails?:Array<{id:string;name:string;permissions:string}>;status:string;reason:string;pending:boolean;error?:string|null;restoredAt?:number};
  const [containment,setContainment]=useState<Containment[]>([]);
  const [canRestore,setCanRestore]=useState(false);
  const [restoreSelection,setRestoreSelection]=useState<Record<string,string[]>>({});
  const [restoreBusy,setRestoreBusy]=useState(false);
  const refreshContainment=async()=>{const r=await fetch(`/api/bot/guilds/${guildId}/security`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Error consultando contención");setContainment(d.containment||[]);setCanRestore(d.canRestoreContainment===true);};
  const hasPendingRestore=containment.some(item=>item.pending);
  useEffect(()=>{setRestoreSelection({});setCanRestore(false);setContainment([])},[guildId]);
  useEffect(()=>{if(!hasPendingRestore)return;const timer=setInterval(()=>void refreshContainment().catch(()=>{}),5000);return()=>clearInterval(timer)},[guildId,hasPendingRestore]);
  const requestRestore=async(item:Containment)=>{
    const selected=restoreSelection[item.userId+":"+item.at]||[];
    if(!canRestore||!selected.length||!window.confirm("¿Confirmas devolver los roles seleccionados? Pueden conceder privilegios administrativos."))return;
    setRestoreBusy(true);setError("");
    try{const r=await fetch(`/api/bot/guilds/${guildId}/security`,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({userId:item.userId,snapshotAt:item.at,roleIds:selected,confirm:true})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Error solicitando restauración");setContainment(old=>old.map(x=>x.userId===item.userId&&x.at===item.at?{...x,pending:true}:x));setRestoreSelection({});}catch(e){setError(e instanceof Error?e.message:"Error de restauración")}finally{setRestoreBusy(false)}
  };
  const [severityFilter,setSeverityFilter]=useState('ALL');
  const [incidents,setIncidents]=useState<Array<{id:string;at:number;rule:string;executorId:string;targetId?:string|null;auditAction?:number;severity?:'CRITICAL'|'HIGH'|'MEDIUM';events:number;action:string;simulation:boolean}>>([]);
  const [banned,setBanned]=useState("");
  const [roles,setRoles]=useState("");
  const [channels,setChannels]=useState("");
  const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");const [message,setMessage]=useState("");

  useEffect(()=>{let alive=true;setLoading(true);setLoaded(false);(async()=>{try{
    const r=await fetch(`/api/bot/guilds/${guildId}/security`,{cache:"no-store"});const d=await r.json();
    if(!r.ok)throw new Error(d.error||"No se pudo cargar Seguridad");
    if(!alive)return;const x=d.config||{};
    setConfig({...defaults,...x,antiSpamEnabled:x.antispamEnabled??true,antiRaidEnabled:x.antiraidEnabled??false,raidThreshold:x.antiraidJoinThreshold??x.raidThreshold??10,modLogChannelId:x.logChannelId||""});
    setBanned((x.bannedWords||[]).join(", "));setRoles((x.exemptRoleIds||[]).join(", "));setChannels((x.exemptChannelIds||[]).join(", "));
    setEmergency(d.emergency||{active:false,pending:false,result:null});setConfirmEmergency(null);
    setCases(d.recentCases||[]);setContainment(d.containment||[]);setCanRestore(d.canRestoreContainment===true);setRuntime(d.runtime||null);setDiagnostic(d.diagnostic||{pending:false,result:null});setIncidents(d.incidents||[]);const a=d.advanced||advancedDefaults;setAdvanced({...advancedDefaults,...a});setBlockedDomains((a.antiPhishing?.blockedDomains||[]).join('\n'));setTrustedUsers(a.trustedUsers.join(', '));setTrustedRoles(a.trustedRoles.join(', '));setLoaded(true);
  }catch(e){if(alive)setError(e instanceof Error?e.message:"Error cargando Seguridad")}finally{if(alive)setLoading(false)}})();return()=>{alive=false}},[guildId]);

  const save=async()=>{setSaving(true);setError("");setMessage("");try{
    const payload={...config,advanced:{...advanced,antiPhishing:{...advanced.antiPhishing,blockedDomains:Array.from(new Set(ids(blockedDomains).map(d=>d.toLowerCase())))},trustedUsers:ids(trustedUsers),trustedRoles:ids(trustedRoles)},bannedWords:banned.split(",").map(x=>x.trim()).filter(Boolean),exemptRoleIds:ids(roles),exemptChannelIds:ids(channels)};
    const r=await fetch(`/api/bot/guilds/${guildId}/security`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const d=await r.json();if(!r.ok){const detail=d.fields?Object.values(d.fields as Record<string,string[]>).flat().filter(Boolean).join(". "):"";throw new Error(detail||d.error||"No se pudo guardar")}
    setMessage("Seguridad actualizada. El bot aplicará los cambios sin reiniciar.");
  }catch(e){setError(e instanceof Error?e.message:"Error guardando Seguridad")}finally{setSaving(false)}};

  if(loading)return <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6 text-sm text-slate-400">Cargando Seguridad…</div>;
  return <div className="space-y-5">
    {error&&<div className="rounded-xl border border-red-800 bg-red-950/30 p-4 text-sm text-red-300">{error}</div>}
    {message&&<div className="flex items-center gap-2 rounded-xl border border-emerald-800 bg-emerald-950/30 p-4 text-sm text-emerald-300"><CheckCircle2 className="w-4 h-4"/>{message}</div>}
    <div className="grid lg:grid-cols-2 gap-5">
      <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4">
        <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Shield className="w-5 h-5 text-blue-400"/><h3 className="font-bold">Anti-Spam y AutoMod</h3></div><input type="checkbox" checked={config.antiSpamEnabled} onChange={e=>setConfig({...config,antiSpamEnabled:e.target.checked})}/></div>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-xs text-slate-400">Mensajes<input type="number" min={3} max={30} value={config.spamThreshold} onChange={e=>setConfig({...config,spamThreshold:+e.target.value})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
          <label className="text-xs text-slate-400">Ventana (s)<input type="number" min={2} max={60} value={config.spamTimeWindowSeconds} onChange={e=>setConfig({...config,spamTimeWindowSeconds:+e.target.value})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
          <label className="text-xs text-slate-400">Repeticiones<input type="number" min={2} max={20} value={config.repeatThreshold} onChange={e=>setConfig({...config,repeatThreshold:+e.target.value})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-xs text-slate-400">Acción<select value={config.automodAction} onChange={e=>setConfig({...config,automodAction:e.target.value as Config["automodAction"]})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"><option value="DELETE">Solo eliminar</option><option value="WARN">Advertir</option><option value="TIMEOUT">Timeout</option><option value="KICK">Expulsar</option></select></label>
          <label className="text-xs text-slate-400">Timeout (segundos)<input type="number" min={10} max={604800} value={config.automodTimeoutSeconds} onChange={e=>setConfig({...config,automodTimeoutSeconds:+e.target.value})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={config.blockInviteLinks} onChange={e=>setConfig({...config,blockInviteLinks:e.target.checked})}/>Bloquear invitaciones Discord</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={config.blockAllLinks} onChange={e=>setConfig({...config,blockAllLinks:e.target.checked})}/>Bloquear todos los enlaces</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={config.filterRepeatedText} onChange={e=>setConfig({...config,filterRepeatedText:e.target.checked})}/>Filtrar texto repetido</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={config.simulationMode} onChange={e=>setConfig({...config,simulationMode:e.target.checked})}/>Modo simulación</label>
        </div>
        <label className="block text-xs text-slate-400">Menciones masivas desde<input type="number" min={2} max={50} value={config.antiMassMentionCount} onChange={e=>setConfig({...config,antiMassMentionCount:+e.target.value})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4">
        <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Siren className="w-5 h-5 text-red-400"/><h3 className="font-bold">Anti-Raid</h3></div><input type="checkbox" checked={config.antiRaidEnabled} onChange={e=>setConfig({...config,antiRaidEnabled:e.target.checked})}/></div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-xs text-slate-400">Entradas máximas<input type="number" min={2} max={100} value={config.raidThreshold} onChange={e=>setConfig({...config,raidThreshold:+e.target.value})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
          <label className="text-xs text-slate-400">Ventana (s)<input type="number" min={2} max={300} value={config.raidWindowSeconds} onChange={e=>setConfig({...config,raidWindowSeconds:+e.target.value})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
          <label className="text-xs text-slate-400">Edad mínima cuenta (días)<input type="number" min={0} max={3650} value={config.minAccountAgeDays} onChange={e=>setConfig({...config,minAccountAgeDays:+e.target.value})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
          <label className="text-xs text-slate-400">Acción<select value={config.raidAction} onChange={e=>setConfig({...config,raidAction:e.target.value as Config["raidAction"]})} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"><option value="TIMEOUT">Timeout</option><option value="KICK">Expulsar</option></select></label>
        </div>
        <div className="text-xs text-slate-400">Los registros de seguridad se configuran en el módulo Logs de moderación.</div>
        <label className="block text-xs text-slate-400">Palabras bloqueadas (separadas por coma)<textarea rows={3} value={banned} onChange={e=>setBanned(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/></label>
        <label className="block text-xs text-slate-400">Roles exentos (IDs)<textarea rows={2} value={roles} onChange={e=>setRoles(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono"/></label>
        <label className="block text-xs text-slate-400">Canales exentos (IDs)<textarea rows={2} value={channels} onChange={e=>setChannels(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono"/></label>
      </section>
    </div>
    <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold flex items-center gap-2"><Shield className="w-5 h-5 text-blue-400"/>Diagnóstico de seguridad</h3><div className="flex gap-2"><button type="button" disabled={!loaded||scanBusy||diagnostic.pending} onClick={()=>void requestDiagnostic()} className="rounded-lg bg-blue-600 px-4 py-2 text-sm disabled:opacity-40">Analizar servidor</button><button type="button" onClick={()=>void refreshDiagnostic().catch(e=>setError(e.message))} className="rounded-lg border border-slate-700 px-3 py-2 text-sm">Actualizar</button></div></div>
      <p className="text-sm text-slate-400">Análisis de solo lectura solicitado por el propietario. La puntuación orientativa mide seis controles y no garantiza que el servidor esté libre de vulnerabilidades.</p>
      {diagnostic.pending&&<p className="text-sm text-amber-400">Solicitud pendiente de procesamiento por el bot.</p>}
      {diagnostic.result&&<><p className="text-xs text-slate-500">Último análisis: {new Date(diagnostic.result.at).toLocaleString("es-ES")}</p>{diagnostic.result.status==="ERROR"?<p className="text-sm text-red-400">{diagnostic.result.error}</p>:<>
        <div className="rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Puntuación orientativa</p><p className="text-3xl font-bold">{diagnostic.result.score}/100</p><div className="mt-3 h-2 rounded-full bg-slate-800"><div className="h-full rounded-full bg-blue-500" style={{width:(diagnostic.result.score||0)+"%"}}/></div></div>
        <div className="space-y-2">{diagnostic.result.checks?.map(c=><div key={c.id} className="flex justify-between gap-2 text-sm"><span>{c.label}</span><span className={c.ok?"text-emerald-400":"text-amber-400"}>{c.ok?"Correcto":"Revisar"} · {c.weight} pt</span></div>)}</div>
        <h4 className="font-semibold">Roles con permisos sensibles ({diagnostic.result.riskyRoles?.length||0})</h4>
        <p className="text-xs text-slate-400">Estos permisos pueden ser legítimos para el equipo de administración. Revisa cada rol; el diagnóstico no elimina ni modifica permisos.</p>
        <div className="max-h-80 overflow-y-auto space-y-2">{diagnostic.result.riskyRoles?.map(r=><div key={r.id} className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-xs"><strong>{r.name} · {r.id}</strong><p className="text-amber-300">{r.permissions.join(", ")}</p><p className="text-slate-400">{r.managed?"Gestionado por integración":r.editable?"Gestionable por el bot":"No gestionable por el bot"}</p></div>)}</div>
      </>}</>}
      {!diagnostic.result&&!diagnostic.pending&&<p className="text-sm text-slate-500">Todavía no se ha realizado ningún análisis.</p>}
    </section>
    <section className="rounded-2xl border border-red-900/60 bg-[#111827] p-6 space-y-4">
      <div className="flex items-center justify-between gap-3"><h3 className="font-bold flex items-center gap-2"><Siren className="w-5 h-5 text-red-400"/>Bloqueo de emergencia</h3><span className="text-xs text-slate-300">{emergency.pending?"Solicitud pendiente":emergency.active?"Restauración disponible":"Sin bloqueo registrado"}</span></div>
      <p className="text-sm text-slate-400">Restringe el envío de mensajes de @everyone en canales de texto y anuncios. Los permisos explícitos de otros roles pueden permitir escribir. Solo el propietario puede ejecutar esta operación.</p>
      <div className="flex flex-wrap gap-3">
      <button type="button" disabled={!loaded||emergencyBusy||emergency.pending||emergency.active} onClick={()=>setConfirmEmergency(true)} className="rounded-xl bg-red-700 px-4 py-3 text-sm font-semibold disabled:opacity-40">Activar bloqueo</button>
      <button type="button" disabled={!loaded||emergencyBusy||emergency.pending||!emergency.active} onClick={()=>setConfirmEmergency(false)} className="rounded-xl border border-slate-600 px-4 py-3 text-sm font-semibold disabled:opacity-40">Restaurar permisos</button>
      <button type="button" onClick={()=>void refreshEmergency().catch(e=>setError(e.message))} className="rounded-xl border border-slate-700 px-4 py-3 text-sm">Actualizar estado</button></div>
      {confirmEmergency!==null&&<div className="rounded-xl border border-amber-700 p-4 space-y-3"><p className="text-sm">{confirmEmergency?"¿Confirmas el bloqueo de los canales de texto?":"¿Confirmas la restauración de los permisos anteriores?"}</p><div className="flex gap-3"><button type="button" onClick={()=>void requestEmergency(confirmEmergency)} className="rounded-lg bg-blue-600 px-4 py-2">Confirmar</button><button type="button" onClick={()=>setConfirmEmergency(null)} className="rounded-lg border border-slate-600 px-4 py-2">Cancelar</button></div></div>}
      {emergency.pending&&<p className="text-sm text-amber-400">Esperando respuesta del bot. No cierres ni modifiques los permisos manualmente durante la operación.</p>}
      {emergency.result&&<p className="text-sm text-slate-300">{emergency.result.report} · {new Date(emergency.result.at).toLocaleString("es-ES")}</p>}
    </section>
    <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4">
      <h3 className="font-bold">Seguridad avanzada</h3>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={advanced.simulationMode} onChange={e=>setAdvanced(a=>({...a,simulationMode:e.target.checked}))}/>Modo simulación (sin sanciones)</label>
      {!advanced.simulationMode&&<p className="text-amber-400 text-sm">Las sanciones seleccionadas se aplicarán realmente. Revisa las excepciones.</p>}
      <div className="grid lg:grid-cols-2 gap-4">{protections.map(([key,label])=><div key={key} className="rounded-xl border border-slate-700 p-4 space-y-3">
      <label className="flex justify-between font-semibold">{label}<input type="checkbox" checked={advanced[key].enabled} onChange={e=>setAdvanced(a=>({...a,[key]:{...a[key],enabled:e.target.checked}}))}/></label>
      <div className="grid grid-cols-2 gap-3">{(["threshold","windowSeconds"] as const).map(field=><label key={field} className="text-xs text-slate-400">{field==="threshold"?"Eventos":"Ventana (segundos)"}<input className="mt-2 w-full rounded-xl bg-slate-950 p-3" type="number" min={field==="threshold"?1:5} max={field==="threshold"?50:300} value={advanced[key][field]} onChange={e=>setAdvanced(a=>({...a,[key]:{...a[key],[field]:+e.target.value}}))}/></label>)}</div>
      <label className="text-xs text-slate-400">Acción<select className="mt-2 w-full rounded-xl bg-slate-950 p-3" value={advanced[key].action} onChange={e=>setAdvanced(a=>({...a,[key]:{...a[key],action:e.target.value as Rule["action"]}}))}><option value="WARN">Solo aviso</option><option value="KICK">Expulsar</option><option value="REMOVE_ROLES">Retirar roles peligrosos</option><option value="QUARANTINE">Aislamiento temporal (timeout)</option></select></label></div>)}</div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-700 p-4 space-y-3">
          <label className="flex justify-between font-semibold">Antiphishing · dominios bloqueados<input type="checkbox" checked={advanced.antiPhishing.enabled} onChange={e=>setAdvanced(a=>({...a,antiPhishing:{...a.antiPhishing,enabled:e.target.checked}}))}/></label>
          <p className="text-xs text-slate-400">Bloquea los dominios de tu lista y sus subdominios. Introduce nombres de dominio sin protocolo ni ruta, separados por líneas o comas. No es un servicio de reputación externo.</p>
          <textarea aria-label="Dominios bloqueados" className="w-full rounded-xl bg-slate-950 p-3" rows={4} value={blockedDomains} onChange={e=>setBlockedDomains(e.target.value)}/>
        </div>
        <div className="rounded-xl border border-slate-700 p-4 space-y-3">
          <div className="space-y-2"><label className="flex gap-2"><input type="checkbox" checked={advanced.attachmentSpam.enabled} onChange={e=>setAdvanced(a=>({...a,attachmentSpam:{...a.attachmentSpam,enabled:e.target.checked}}))}/>Filtro de exceso de adjuntos</label><label className="block text-xs text-slate-400">Umbral de adjuntos por mensaje (2–10)<input type="number" min={2} max={10} value={advanced.attachmentSpam.threshold} onChange={e=>setAdvanced(a=>({...a,attachmentSpam:{...a.attachmentSpam,threshold:Number(e.target.value)}}))} className="mt-1 w-full rounded-xl bg-slate-950 p-2"/></label><p className="text-xs text-slate-400">Respeta la simulación y las excepciones de seguridad.</p></div><label className="flex justify-between font-semibold">Antispam multicanal<input type="checkbox" checked={advanced.crossChannelSpam.enabled} onChange={e=>setAdvanced(a=>({...a,crossChannelSpam:{...a.crossChannelSpam,enabled:e.target.checked}}))}/></label>
          <p className="text-xs text-slate-400">Detecta ráfagas de mensajes de una misma cuenta en diferentes canales del servidor.</p>
          {([{key:"threshold",label:"Mensajes",min:3,max:30},{key:"windowSeconds",label:"Ventana (segundos)",min:2,max:60},{key:"minChannels",label:"Canales distintos",min:2,max:10}] as const).map(field=><label key={field.key} className="block text-xs text-slate-400">{field.label}<input type="number" min={field.min} max={field.max} value={advanced.crossChannelSpam[field.key]} onChange={e=>setAdvanced(a=>({...a,crossChannelSpam:{...a.crossChannelSpam,[field.key]:+e.target.value}}))} className="mt-1 w-full rounded-xl bg-slate-950 p-2"/></label>)}
        </div>
      </div>
      <p className="text-xs text-slate-400">Las protecciones de mensajes registran las detecciones en simulación. Fuera de simulación eliminan el mensaje detectado; respetan las excepciones de AutoMod y la lista de confianza.</p>
      <div className="rounded-xl border border-slate-700 p-4 space-y-3">
        <label className="flex justify-between font-semibold">Alertas prioritarias<input type="checkbox" checked={advanced.priorityAlerts.enabled} onChange={e=>setAdvanced(a=>({...a,priorityAlerts:{...a.priorityAlerts,enabled:e.target.checked}}))}/></label>
        <label className="block text-xs text-slate-400">ID del canal de alertas<input value={advanced.priorityAlerts.channelId} onChange={e=>setAdvanced(a=>({...a,priorityAlerts:{...a.priorityAlerts,channelId:e.target.value.trim()}}))} className="mt-1 w-full rounded-xl bg-slate-950 p-2"/></label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={advanced.priorityAlerts.includeHigh} onChange={e=>setAdvanced(a=>({...a,priorityAlerts:{...a.priorityAlerts,includeHigh:e.target.checked}}))}/> Incluir incidentes de gravedad alta</label>
        <p className="text-xs text-slate-400">Los incidentes críticos generan una alerta fuera de simulación. Máximo un intento de envío cada 30 segundos por servidor; todos los incidentes siguen registrándose. No se envían menciones.</p>
      </div>
      <label className="block text-xs text-slate-400">Duración del aislamiento (minutos)<input type="number" min={1} max={1440} value={advanced.quarantineMinutes} onChange={e=>setAdvanced(a=>({...a,quarantineMinutes:+e.target.value}))} className="mt-2 w-full rounded-xl bg-slate-950 p-3"/></label>
      <p className="text-xs text-slate-400">El aislamiento utiliza el timeout de Discord: no retira roles ni puede aplicarse a administradores. Para contener una cuenta con permisos peligrosos, revisa la jerarquía y considera retirar roles. Prueba las reglas nuevas en simulación antes de aplicar sanciones.</p>
      <label className="block text-xs text-slate-400">Usuarios de confianza (IDs)<textarea className="mt-2 w-full rounded-xl bg-slate-950 p-3" value={trustedUsers} onChange={e=>setTrustedUsers(e.target.value)}/></label>
      <label className="block text-xs text-slate-400">Roles de confianza (IDs)<textarea className="mt-2 w-full rounded-xl bg-slate-950 p-3" value={trustedRoles} onChange={e=>setTrustedRoles(e.target.value)}/></label>
    </section>
    <button onClick={()=>void save()} disabled={saving||!loaded} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500 disabled:opacity-50"><Save className="w-4 h-4"/>{saving?"Guardando…":"Guardar Seguridad"}</button>

    <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-3">
      <div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold">Rendimiento del bot</h3><button type="button" className="text-sm text-blue-400" onClick={()=>void fetch(`/api/bot/guilds/${guildId}/security`,{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Error");setRuntime(d.runtime||null)}).catch(e=>setError(e.message))}>Actualizar métricas</button></div>
      {runtime?<><p className="text-xs text-slate-400">Última muestra: {new Date(runtime.at).toLocaleString("es-ES")} {Date.now()-runtime.at>180000?"· Datos antiguos":""}</p>
      <div className="grid sm:grid-cols-3 gap-3"><div className="rounded-xl border border-slate-700 p-3"><p className="text-xs text-slate-400">Ping Gateway</p><p className="text-2xl font-bold">{runtime.gatewayPing===null?"—":runtime.gatewayPing+" ms"}</p></div>{([{label:"Interacciones",data:runtime.interactions},{label:"Mensajes",data:runtime.messages},{label:"Primera confirmación",data:runtime.acknowledgements||{count:0,p50:null,p95:null}}]).map(m=><div key={m.label} className="rounded-xl border border-slate-700 p-3"><p className="text-xs text-slate-400">{m.label} · P95</p><p className="text-2xl font-bold">{m.data.p95===null?"—":m.data.p95+" ms"}</p><p className="text-xs text-slate-400">Mediana: {m.data.p50===null?"—":m.data.p50+" ms"} · {m.data.count} muestras</p></div>)}</div></>:<p className="text-sm text-slate-400">Sin muestras todavía. Se necesitan eventos procesados por el bot.</p>}
      <p className="text-xs text-slate-400">Hasta 256 eventos recientes de cada tipo por intervalo de publicación de 60 segundos. La primera confirmación mide desde la recepción del evento hasta que Discord acepta la primera respuesta, aplazamiento o apertura de formulario; no mide el tiempo hasta el resultado final visible. Las muestras anteriores pueden no incluir este indicador.</p>
    </section>
    <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-3">
      <div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold">Contención y restauración de roles</h3><button type="button" className="text-sm text-blue-400" onClick={()=>void refreshContainment().catch(e=>setError(e.message))}>Actualizar</button></div>
      <p className="text-xs text-slate-400">Solo el propietario puede solicitar la devolución de roles. El bot comprueba que los permisos guardados no hayan cambiado. Los registros antiguos sin copia de permisos requieren revisión manual.</p>
      {!containment.length&&<p className="text-sm text-slate-500">Sin contenciones registradas.</p>}
      {containment.map(item=>{const key=item.userId+":"+item.at;const selected=restoreSelection[key]||[];const eligible=canRestore&&!item.pending&&!restoreBusy&&(item.status==="ACTIVE"||item.status==="REVIEW")&&!!item.roleDetails?.length;return <div key={key} className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-2"><div className="flex flex-wrap justify-between gap-2"><strong>Usuario {item.userId}</strong><span className="text-xs text-amber-400">{item.pending?"Restauración solicitada":item.status==="RESTORED"?"Restaurado":item.status==="ACTIVE"?"Roles retirados":item.status==="REVIEW"?"Revisión necesaria":"Operación pendiente"}</span></div><p className="text-xs text-slate-400">{new Date(item.at).toLocaleString("es-ES")} · {item.reason}</p>{item.error&&<p className="text-xs text-red-400">{item.error}</p>}{item.roleIds.map(id=>{const detail=item.roleDetails?.find(r=>r.id===id);return <label key={id} className="flex gap-2 text-sm"><input type="checkbox" disabled={!eligible||!detail} checked={selected.includes(id)} onChange={e=>setRestoreSelection(old=>({...old,[key]:e.target.checked?[...(old[key]||[]),id]:(old[key]||[]).filter(v=>v!==id)}))}/>{detail?.name||id} · {id}</label>})}{item.roleIds.length>0&&<button type="button" disabled={!eligible||!selected.length} onClick={()=>void requestRestore(item)} className="rounded-lg border border-amber-700 px-3 py-2 text-sm disabled:opacity-40">Solicitar restauración de {selected.length} roles</button>}</div>})}
    </section>
    <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-3">
      <div className="flex items-center justify-between"><h3 className="font-bold">Incidentes de seguridad avanzada</h3><button type="button" className="text-sm text-blue-400" onClick={()=>void fetch(`/api/bot/guilds/${guildId}/security`,{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Error");setIncidents(d.incidents||[]);setRuntime(d.runtime||null)}).catch(e=>setError(e.message))}>Actualizar</button></div>
      <p className="text-xs text-slate-400">Últimos 50 incidentes. Incluye simulaciones y acciones que no pudieron ejecutarse. El bot necesita permiso para ver el registro de auditoría.</p>
      <label className="block text-xs text-slate-400">Filtrar gravedad<select value={severityFilter} onChange={e=>setSeverityFilter(e.target.value)} className="ml-2 rounded-lg bg-slate-950 p-2"><option value="ALL">Todas</option><option value="CRITICAL">Crítica</option><option value="HIGH">Alta</option><option value="MEDIUM">Media</option><option value="UNKNOWN">Sin clasificar</option></select></label>
      {incidents.filter(i=>severityFilter==='ALL'||(i.severity||'UNKNOWN')===severityFilter).length===0?<p className="text-sm text-slate-500">Sin incidentes registrados.</p>:incidents.filter(i=>severityFilter==='ALL'||(i.severity||'UNKNOWN')===severityFilter).map(i=><div key={i.id} className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{protections.find(p=>p[0]===i.rule)?.[1]||i.rule} · {i.events} eventos</strong><span className="text-xs text-slate-400">{new Date(i.at).toLocaleString("es-ES")}</span></div><span className={i.severity==='CRITICAL'?'text-red-400 text-xs':i.severity==='HIGH'?'text-amber-400 text-xs':'text-slate-400 text-xs'}>{i.severity==='CRITICAL'?'Crítica':i.severity==='HIGH'?'Alta':i.severity==='MEDIUM'?'Media':'Sin clasificar'}</span><p className="text-slate-300">{i.action} {i.simulation?"· Simulación":""}</p><p className="text-xs text-slate-500">Usuario: {i.executorId}{i.targetId?` · Objetivo: ${i.targetId}`:""}{i.auditAction!==undefined?` · Evento: ${i.auditAction}`:""}</p></div>)}
    </section>
    <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
      <h3 className="font-bold">Expedientes recientes</h3>
      {cases.length===0?<p className="mt-3 text-sm text-slate-500">No hay sanciones registradas.</p>:<div className="mt-4 space-y-2">{cases.map(c=><div key={c.id} className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs"><div className="flex justify-between gap-3"><span className="font-bold text-white">#{c.caseNumber} · {c.action}</span><span className="text-slate-500">{new Date(c.createdAt).toLocaleString("es-ES")}</span></div><p className="mt-1 text-slate-400">{c.targetTag} · {c.reason}</p></div>)}</div>}
    </section>
  </div>;
}
