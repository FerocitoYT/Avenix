"use client";

import {useEffect,useRef,useState,type DragEvent as ReactDragEvent,type PointerEvent as ReactPointerEvent} from "react";
import Link from "next/link";
import {ArrowRight,CheckCircle2,Code2,Eye,Filter,Globe,GripVertical,MessageSquare,Pencil,PlugZap,Send,ShoppingBag,Trash2,UserMinus,UserPlus,Webhook,Zap} from "lucide-react";
import {TranslateTree} from "@/components/language-provider";

type Condition={field:string;operator:string;value:string};
type Action={type:string;targetId?:string;payload?:{content:string}};
type Flow={id?:string;name:string;enabled:boolean;event:string;conditions:Condition[];actions:Action[];executionCount?:number};
type BlockKind="trigger"|"condition"|"action";
type CanvasBlock={id:string;kind:BlockKind;x:number;y:number;event?:string;condition?:Condition;action?:Action};
type Edge={from:string;to:string};
type PaletteItem={kind:BlockKind;label:string;event?:string;actionType?:string;condition?:Condition;icon:typeof MessageSquare};
const empty=():Flow=>({name:"",enabled:false,event:"MESSAGE_SENT",conditions:[],actions:[{type:"SEND_CHANNEL_MESSAGE",targetId:"",payload:{content:""}}]});
const conditionDefault=():Condition=>({field:"message.content",operator:"CONTAINS",value:""});
const actionDefault=(type="SEND_CHANNEL_MESSAGE"):Action=>({type,targetId:"",payload:{content:""}});
const palette:PaletteItem[]=[
 {kind:"trigger",label:"Al escribir un mensaje",event:"MESSAGE_SENT",icon:MessageSquare},
 {kind:"trigger",label:"Al unirse un miembro",event:"MEMBER_JOIN",icon:UserPlus},
 {kind:"trigger",label:"Al salir un miembro",event:"MEMBER_LEAVE",icon:UserMinus},
 {kind:"condition",label:"Condición personalizada",icon:Filter},
 {kind:"condition",label:"Mensaje contiene una palabra",condition:{field:"message.content",operator:"CONTAINS",value:""},icon:MessageSquare},
 {kind:"condition",label:"Mensaje empieza por comando (/...)",condition:{field:"message.content",operator:"STARTS_WITH",value:"/"},icon:Code2},
 {kind:"condition",label:"Mensaje en un canal",condition:{field:"message.channelId",operator:"EQUALS",value:""},icon:Globe},
 {kind:"condition",label:"Usuario concreto",condition:{field:"user.id",operator:"EQUALS",value:""},icon:UserPlus},
 {kind:"condition",label:"Usuario tiene un rol",condition:{field:"member",operator:"HAS_ROLE",value:""},icon:Filter},
 {kind:"condition",label:"Antigüedad de cuenta",condition:{field:"user.accountAgeDays",operator:"GREATER_THAN",value:"30"},icon:Filter},
 {kind:"action",label:"Enviar mensaje a un canal",actionType:"SEND_CHANNEL_MESSAGE",icon:Send},
 {kind:"action",label:"Enviar mensaje privado",actionType:"SEND_DM",icon:MessageSquare},
 {kind:"action",label:"Añadir un rol",actionType:"ADD_ROLE",icon:UserPlus},
 {kind:"action",label:"Quitar un rol",actionType:"REMOVE_ROLE",icon:UserMinus},
];
function makeCanvas(flow:Flow,width=1000){
 const x=Math.max(20,(width-320)/2);
 const blocks:CanvasBlock[]=[{id:"trigger-0",kind:"trigger",event:flow.event||"MESSAGE_SENT",x,y:32}];
 for(let i=0;i<flow.conditions.length;i++)blocks.push({id:"condition-"+i,kind:"condition",condition:{...flow.conditions[i]},x,y:332+i*300});
 for(let i=0;i<flow.actions.length;i++)blocks.push({id:"action-"+i,kind:"action",action:{...flow.actions[i]},x,y:332+(flow.conditions.length+i)*300});
 return{blocks,edges:blocks.slice(1).map((block,i)=>({from:blocks[i].id,to:block.id})) as Edge[]};
}
function orderedFlow(draft:Flow,blocks:CanvasBlock[],edges:Edge[]){
 const triggers=blocks.filter(block=>block.kind==="trigger");
 if(triggers.length!==1)return{flow:null,error:"El flujo necesita exactamente un bloque desencadenante."};
 const incoming=new Map(edges.map(edge=>[edge.to,edge.from]));
 const outgoing=new Map(edges.map(edge=>[edge.from,edge.to]));
 if(incoming.has(triggers[0].id))return{flow:null,error:"El bloque desencadenante no puede tener una entrada."};
 const ordered:CanvasBlock[]=[];let current:CanvasBlock|undefined=triggers[0];const visited=new Set<string>();
 while(current&&!visited.has(current.id)){ordered.push(current);visited.add(current.id);const nextId=outgoing.get(current.id);current=nextId?blocks.find(block=>block.id===nextId):undefined}
 if(visited.size!==blocks.length)return{flow:null,error:"Conecta todos los bloques en una sola secuencia para guardar."};
 const conditions=ordered.filter(block=>block.kind==="condition").map(block=>block.condition||conditionDefault());
 const actions=ordered.filter(block=>block.kind==="action").map(block=>block.action||actionDefault());
 if(!actions.length)return{flow:null,error:"Añade y conecta al menos un bloque de acción."};
 if(ordered.findIndex(block=>block.kind==="action")<ordered.findIndex(block=>block.kind==="condition")&&conditions.length)return{flow:null,error:"Conecta las condiciones antes de las acciones."};
 if(actions.some(action=>action.type!=="SEND_DM"&&!action.targetId?.trim()))return{flow:null,error:"Completa el canal o rol de cada acción."};
 return{flow:{...draft,event:triggers[0].event||"MESSAGE_SENT",conditions,actions},error:""};
}
export function BotAutomationsPanel({guildId,botId}:{guildId:string;botId:string}){
 const url="/api/bot/guilds/"+encodeURIComponent(guildId)+"/automations";
 const [flows,setFlows]=useState<Flow[]>([]);
 const [draft,setDraft]=useState<Flow>(empty);
 const [canvasWidth,setCanvasWidth]=useState(850);
 const initialCanvas=makeCanvas(empty(),canvasWidth);
 const [blocks,setBlocks]=useState<CanvasBlock[]>(initialCanvas.blocks);
 const [edges,setEdges]=useState<Edge[]>(initialCanvas.edges);
 const [storeCount,setStoreCount]=useState<number|null>(null);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [loaded,setLoaded]=useState(false);
 const [pendingFrom,setPendingFrom]=useState<string|null>(null);
 const [activeBlockId,setActiveBlockId]=useState<string|null>(null);
 const blockRefs=useRef(new Map<string,HTMLElement>());
 const [linePaths,setLinePaths]=useState<Array<{id:string;d:string}>>([]);
 const [canvasHeight,setCanvasHeight]=useState(720);
 const canvasRef=useRef<HTMLDivElement>(null);
 const canvasViewportRef=useRef<HTMLDivElement>(null);
 const portRefs=useRef(new Map<string,HTMLButtonElement>());
 const dragRef=useRef<{id:string;dx:number;dy:number}|null>(null);
 const counterRef=useRef(0);
 const storeHref="/dashboard/bots/integraciones?botId="+encodeURIComponent(botId);
 const apiHref="/dashboard/bots/integraciones/api?botId="+encodeURIComponent(botId);

 async function loadFlows(){
  const response=await fetch(url,{cache:"no-store"});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||"No se pudieron cargar las automatizaciones");
  const next=(data.flows||[]) as Flow[];
  setFlows(next);setLoaded(true);return next;
 }
 useEffect(()=>{
  let active=true;setLoaded(false);
  void loadFlows().catch(error=>{if(active)setMessage(error instanceof Error?error.message:"Error cargando automatizaciones")});
  fetch("/api/bots/"+encodeURIComponent(botId)+"/integrations/woocommerce",{cache:"no-store"})
   .then(response=>response.ok?response.json():null)
   .then(data=>{if(active)setStoreCount(Array.isArray(data?.stores)?data.stores.filter((store:any)=>store.enabled).length:0)})
   .catch(()=>{if(active)setStoreCount(null)});
  return()=>{active=false};
 },[url,botId]);

 useEffect(()=>{
  const viewport=canvasViewportRef.current;if(!viewport)return;
  const measure=()=>setCanvasWidth(Math.max(720,viewport.clientWidth));
  measure();const observer=new ResizeObserver(measure);observer.observe(viewport);
  return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  const widest=blocks.reduce((max,block)=>Math.max(max,block.y+600),720);
  setCanvasHeight(widest);
 },[blocks]);
 useEffect(()=>{
  let frame=0;
  const measure=()=>{
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const rect=canvas.getBoundingClientRect();
    const paths=edges.flatMap(edge=>{
     const from=portRefs.current.get(edge.from+":out"),to=portRefs.current.get(edge.to+":in");
     if(!from||!to)return[];
     const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
     const sx=a.left+a.width/2-rect.left,sy=a.top+a.height/2-rect.top;
     const ex=b.left+b.width/2-rect.left,ey=b.top+b.height/2-rect.top;
     const bend=Math.max(50,Math.abs(ey-sy)*.45);
     return[{id:edge.from+"-"+edge.to,d:"M "+sx+" "+sy+" C "+sx+" "+(sy+bend)+", "+ex+" "+(ey-bend)+", "+ex+" "+ey}];
    });
    setLinePaths(paths);
   });
  };
  measure();window.addEventListener("resize",measure);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener("resize",measure)};
 },[blocks,edges,canvasHeight]);

 function startNew(){
  const flow=empty(),canvas=makeCanvas(flow,canvasWidth);setDraft(flow);setBlocks(canvas.blocks);setEdges(canvas.edges);setPendingFrom(null);setMessage("");
 }
 function chooseFlow(flow:Flow){
  const canvas=makeCanvas(flow,canvasWidth);setDraft(flow);setBlocks(canvas.blocks);setEdges(canvas.edges);setPendingFrom(null);setMessage("");
 }
 function addBlock(item:PaletteItem,x?:number,y?:number){
  if(item.kind==="trigger"&&blocks.some(block=>block.kind==="trigger")){setMessage("Solo puede haber un bloque desencadenante.");return}
  const index=blocks.length;
  const next:CanvasBlock={id:"block-"+Date.now()+"-"+counterRef.current++,kind:item.kind,x:x??Math.max(20,(canvasWidth-320)/2),y:y??(32+index*300)};
  if(item.kind==="trigger")next.event=item.event||"MESSAGE_SENT";
  if(item.kind==="condition")next.condition=item.condition?{...item.condition}:conditionDefault();
  if(item.kind==="action")next.action=actionDefault(item.actionType);
  setBlocks(current=>[...current,next]);setMessage("");
 }
 function handlePaletteDrag(event:ReactDragEvent<HTMLButtonElement>,item:PaletteItem){
  event.dataTransfer.setData("application/x-avenix-block",JSON.stringify(item));event.dataTransfer.effectAllowed="copy";
 }
 function handleCanvasDrop(event:ReactDragEvent<HTMLDivElement>){
  event.preventDefault();const raw=event.dataTransfer.getData("application/x-avenix-block");if(!raw)return;
  try{const item=JSON.parse(raw) as PaletteItem;const rect=canvasRef.current?.getBoundingClientRect();if(!rect)return;addBlock(item,Math.max(20,event.clientX-rect.left-150),Math.max(20,event.clientY-rect.top-40))}catch{setMessage("No se pudo añadir el bloque.")}
 }
 function beginMove(event:ReactPointerEvent<HTMLDivElement>,block:CanvasBlock){
  if((event.target as HTMLElement).closest("button,input,select,textarea"))return;
  const rect=canvasRef.current?.getBoundingClientRect();if(!rect)return;
  dragRef.current={id:block.id,dx:event.clientX-rect.left-block.x,dy:event.clientY-rect.top-block.y};
  event.currentTarget.setPointerCapture(event.pointerId);
 }
 function moveBlock(event:ReactPointerEvent<HTMLDivElement>){
  const drag=dragRef.current,rect=canvasRef.current?.getBoundingClientRect();if(!drag||!rect)return;
  const x=Math.max(12,Math.min(Math.max(12,canvasWidth-340),event.clientX-rect.left-drag.dx));
  const y=Math.max(12,event.clientY-rect.top-drag.dy);
  setBlocks(current=>current.map(block=>block.id===drag.id?{...block,x,y}:block));
 }
 function stopMove(){dragRef.current=null}
 function setPortRef(key:string,element:HTMLButtonElement|null){if(element)portRefs.current.set(key,element);else portRefs.current.delete(key)}
 function connectTo(targetId:string){
  if(!pendingFrom){setMessage("Selecciona primero la salida de un bloque.");return}
  if(pendingFrom===targetId){setMessage("No puedes conectar un bloque consigo mismo.");setPendingFrom(null);return}
  const source=blocks.find(block=>block.id===pendingFrom),target=blocks.find(block=>block.id===targetId);
  if(!source||!target){setPendingFrom(null);return}
  if(target.kind==="trigger"){setMessage("El bloque desencadenante debe ser el inicio del flujo.");setPendingFrom(null);return}
  if(source.kind==="action"&&target.kind==="condition"){setMessage("Conecta las condiciones antes de las acciones.");setPendingFrom(null);return}
  if(edges.some(edge=>edge.from===source.id)||edges.some(edge=>edge.to===target.id)){setMessage("Cada bloque solo puede tener una conexión de entrada y salida.");setPendingFrom(null);return}
  let cursor=target.id;const nextBySource=new Map(edges.map(edge=>[edge.from,edge.to]));while(nextBySource.has(cursor)){cursor=nextBySource.get(cursor)!;if(cursor===source.id){setMessage("Esa conexión crearía un ciclo.");setPendingFrom(null);return}}
  setEdges(current=>[...current,{from:source.id,to:target.id}]);setPendingFrom(null);setMessage("Conexión creada. Puedes seguir uniendo bloques.");
 }
 function updateBlock(id:string,patch:Partial<CanvasBlock>){
  setBlocks(current=>current.map(block=>block.id===id?{...block,...patch}:block));
 }
 function removeBlock(id:string){
  setBlocks(current=>current.filter(block=>block.id!==id));setEdges(current=>current.filter(edge=>edge.from!==id&&edge.to!==id));setPendingFrom(null);setActiveBlockId(null);setMessage("");
 }
 function locateBlock(id:string,edit=false){
  const element=blockRefs.current.get(id);if(!element)return;
  setActiveBlockId(id);element.scrollIntoView({behavior:"smooth",block:"center",inline:"center"});
  if(edit)window.setTimeout(()=>element.querySelector<HTMLElement>("select,input,textarea")?.focus(),250);
 }
 const graph=orderedFlow(draft,blocks,edges);
 async function save(){
  if(!graph.flow){setMessage(graph.error);return}
  setBusy(true);
  try{
   const response=await fetch(url,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(graph.flow)});
   const data=await response.json();if(!response.ok)throw Error(data.error||"No se pudo guardar la automatización");
   const refreshed=await loadFlows();
   const saved=refreshed.find(flow=>flow.id===draft.id)||refreshed.find(flow=>flow.name===draft.name);
   if(saved)chooseFlow(saved);else setDraft({...graph.flow,...(data.flow||{})});
   setMessage("Automatización guardada");
  }catch(error){setMessage(error instanceof Error?error.message:"Error guardando la automatización")}
  finally{setBusy(false)}
 }
 async function remove(){
  if(!draft.id||!confirm("¿Eliminar esta automatización?"))return;
  setBusy(true);
  try{const response=await fetch(url+"?id="+encodeURIComponent(draft.id),{method:"DELETE"});if(!response.ok)throw Error("No se pudo eliminar la automatización");await loadFlows();startNew();setMessage("Automatización eliminada")}
  catch(error){setMessage(error instanceof Error?error.message:"Error eliminando automatización")}
  finally{setBusy(false)}
 }
 const eventName=(event?:string)=>event==="MEMBER_JOIN"?"Al unirse un miembro":event==="MEMBER_LEAVE"?"Al salir un miembro":"Al escribir un mensaje";
 const actionName=(type?:string)=>({SEND_CHANNEL_MESSAGE:"Enviar mensaje a un canal",SEND_DM:"Enviar mensaje privado",ADD_ROLE:"Añadir un rol",REMOVE_ROLE:"Quitar un rol"} as Record<string,string>)[type||""]||"Acción";
 const titleFor=(block:CanvasBlock)=>block.kind==="trigger"?eventName(block.event):block.kind==="condition"?"Condición":actionName(block.action?.type);
 const blockDetail=(block:CanvasBlock)=>block.kind==="trigger"?eventName(block.event):block.kind==="condition"?`${block.condition?.field||"Campo"} · ${block.condition?.operator||"Operador"} · ${block.condition?.value||"Sin valor"}`:`${actionName(block.action?.type)} · ${block.action?.targetId||"Sin destino"}`;
 const selectedCount=(kind:BlockKind)=>blocks.filter(block=>block.kind===kind).length;
 
 return <TranslateTree>
  <div className="space-y-6">
   <header className="rounded-2xl border border-slate-800 bg-gradient-to-br from-indigo-950/60 via-[#111827] to-[#111827] p-6 md:p-8">
    <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300"><PlugZap className="h-4 w-4"/>Conectores y automatizaciones</div>
    <h2 className="text-2xl font-bold text-white md:text-3xl">Conecta herramientas y crea tus propios flujos</h2>
    <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">Elige un desencadenante, añade condiciones y decide qué debe hacer el bot. Personaliza cada flujo para tu comunidad.</p>
   </header>

   <section className="grid gap-4 xl:grid-cols-2" aria-label="Conectores disponibles">
    <article className="rounded-2xl border border-emerald-500/25 bg-[#111827] p-5">
     <div className="flex items-start justify-between gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/10 text-purple-300"><ShoppingBag className="h-5 w-5"/></div><span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">Disponible</span></div>
     <h3 className="mt-4 text-lg font-bold text-white">WooCommerce</h3>
     <p className="mt-1 text-sm leading-6 text-slate-400">Conecta tu tienda y envía a Discord avisos de pedidos creados, actualizados o cancelados.</p>
     <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-800 pt-4"><span className="text-xs text-slate-400">{storeCount===null?"Conector de tienda":<>{storeCount} {storeCount===1?"tienda conectada":"tiendas conectadas"}</>}</span><Link href={storeHref} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">Configurar tienda<ArrowRight className="h-4 w-4"/></Link></div>
    </article>
    <article className="rounded-2xl border border-blue-500/25 bg-[#111827] p-5">
     <div className="flex items-start justify-between gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><Webhook className="h-5 w-5"/></div><span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">Disponible</span></div>
     <h3 className="mt-4 text-lg font-bold text-white">Webhook y API personalizada</h3>
     <p className="mt-1 text-sm leading-6 text-slate-400">Conecta Shopify, PrestaShop, Magento, CRM o una tienda propia cuando pueda enviar webhooks o peticiones HTTP.</p>
     <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-800 pt-4"><span className="text-xs text-slate-400">Eventos propios con firma segura</span><Link href={apiHref} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500">Configurar conector<ArrowRight className="h-4 w-4"/></Link></div>
    </article>
   </section>

   <section className="rounded-2xl border border-slate-800 bg-[#111827] p-5 md:p-6">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
     <div><div className="flex items-center gap-2 text-indigo-300"><Zap className="h-4 w-4"/><span className="text-xs font-semibold uppercase tracking-wider">Editor por bloques</span></div><h3 className="mt-2 text-xl font-bold text-white">Diseña el flujo uniendo bloques</h3><p className="mt-1 text-sm text-slate-400">Arrastra bloques al lienzo, colócalos donde quieras y conecta la salida de uno con la entrada del siguiente.</p></div>
     <button onClick={startNew} className="shrink-0 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500">+ Nueva automatización</button>
    </div>

    <div className="mt-5 flex flex-wrap items-center gap-2">
     {flows.map(flow=><button key={flow.id} onClick={()=>chooseFlow(flow)} className={"rounded-xl border px-3 py-2 text-sm "+(draft.id===flow.id?"border-indigo-500 bg-indigo-500/15 text-indigo-200":"border-slate-700 bg-slate-950 text-slate-300")}>{flow.name||"Sin nombre"} · {flow.enabled?"Activa":"Pausada"} · {flow.executionCount||0} ejecuciones</button>)}
     {flows.length===0&&loaded&&<p className="text-sm text-slate-500">Aún no tienes automatizaciones. Crea la primera con el botón.</p>}
    </div>

    <div className="mt-5 flex flex-wrap items-end gap-3">
     <label className="min-w-[240px] flex-1 text-sm text-slate-300">Nombre del flujo<input className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3" value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})} placeholder="Ej. Moderar enlaces"/></label>
     <label className="flex items-center gap-2 rounded-xl border border-slate-800 px-4 py-3 text-sm text-slate-300"><input type="checkbox" checked={draft.enabled} onChange={event=>setDraft({...draft,enabled:event.target.checked})}/>Activar esta automatización</label>
    </div>

    <div className="mt-5 grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
     <aside className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <h4 className="font-bold text-white">Bloques disponibles</h4>
      <p className="mt-1 text-xs leading-5 text-slate-500">Arrastra un bloque a la pantalla o pulsa para añadirlo.</p>
      <div className="mt-4 space-y-2">
       {palette.map((item,index)=>{const Icon=item.icon;return <button key={item.kind+"-"+index} draggable onDragStart={event=>handlePaletteDrag(event,item)} onClick={()=>addBlock(item)} className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-[#111827] p-3 text-left text-sm text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-900">
        <span className="rounded-lg bg-indigo-500/10 p-2 text-indigo-300"><Icon className="h-4 w-4"/></span><span className="flex-1">{item.label}</span><GripVertical className="h-4 w-4 text-slate-600"/>
       </button>})}
      </div>
      <div className="mt-4 space-y-1 border-t border-slate-800 pt-4 text-xs text-slate-500"><p>{selectedCount("trigger")} <span>{selectedCount("trigger")===1?"desencadenante":"desencadenantes"}</span></p><p>{selectedCount("condition")} <span>{selectedCount("condition")===1?"condición":"condiciones"}</span></p><p>{selectedCount("action")} <span>{selectedCount("action")===1?"acción":"acciones"}</span></p></div>
     </aside>

     <div className="min-w-0">
      <p className="mb-2 text-xs text-slate-400">Pulsa la salida de un bloque y después la entrada del siguiente para unirlos. Arrastra el encabezado para mover los bloques.</p>
      <div ref={canvasViewportRef} className="overflow-auto rounded-xl border border-slate-800 bg-[#0b1322]">
       <div ref={canvasRef} onDragOver={event=>event.preventDefault()} onDrop={handleCanvasDrop} className="relative min-h-[560px] bg-[radial-gradient(#334155_1px,transparent_1px)] bg-[size:22px_22px]" style={{width:canvasWidth,height:canvasHeight}}>
        <svg className="pointer-events-none absolute inset-0 z-0" width={canvasWidth} height={canvasHeight} aria-hidden="true"><defs><marker id="automation-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,6 L9,3 z" fill="#818cf8"/></marker></defs>{linePaths.map(path=><path key={path.id} d={path.d} fill="none" stroke="#818cf8" strokeWidth="3" markerEnd="url(#automation-arrow)"/>)}</svg>
        {blocks.map((block,index)=>{
         const Icon=block.kind==="trigger"?(block.event==="MEMBER_JOIN"?UserPlus:MessageSquare):block.kind==="condition"?Filter:block.action?.type==="ADD_ROLE"?UserPlus:block.action?.type==="REMOVE_ROLE"?UserMinus:Send;
         const border=block.kind==="trigger"?"border-indigo-500/50":block.kind==="condition"?"border-amber-500/50":"border-emerald-500/50";
         return <article key={block.id} id={"automation-block-"+block.id} ref={element=>{if(element)blockRefs.current.set(block.id,element);else blockRefs.current.delete(block.id)}} style={{left:block.x,top:block.y,width:320}} className={"absolute z-10 rounded-2xl border bg-[#111827] shadow-xl "+border+(activeBlockId===block.id?" ring-2 ring-indigo-400 ring-offset-2 ring-offset-[#0b1322]":"")}>
          <button ref={element=>setPortRef(block.id+":in",element)} onClick={()=>connectTo(block.id)} aria-label="Entrada del bloque" className={"absolute -top-3 left-1/2 z-20 h-6 w-6 -translate-x-1/2 rounded-full border-2 border-slate-900 "+(pendingFrom?"bg-indigo-400 ring-4 ring-indigo-400/20":"bg-slate-500 hover:bg-indigo-400")}/>
          <div onPointerDown={event=>beginMove(event,block)} onPointerMove={moveBlock} onPointerUp={stopMove} className="flex cursor-grab touch-none items-center gap-2 rounded-t-2xl border-b border-slate-800 bg-slate-900/80 px-3 py-3 active:cursor-grabbing">
           <GripVertical className="h-4 w-4 shrink-0 text-slate-500"/><span className="rounded-lg bg-slate-800 p-1.5 text-indigo-300"><Icon className="h-4 w-4"/></span><span className="flex-1 truncate text-sm font-semibold text-white">{index+1}. {titleFor(block)}</span><button aria-label="Eliminar bloque" onClick={()=>removeBlock(block.id)} className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-300"><Trash2 className="h-4 w-4"/></button>
          </div>
          <div className="space-y-3 p-4">
           {block.kind==="trigger"&&<><label className="block text-xs text-slate-400">Desencadenante<select className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-sm text-white" value={block.event} onChange={event=>updateBlock(block.id,{event:event.target.value})}><option value="MESSAGE_SENT">Al escribir un mensaje</option><option value="MEMBER_JOIN">Al unirse un miembro</option><option value="MEMBER_LEAVE">Al salir un miembro</option></select></label><p className="text-xs leading-5 text-slate-500">El flujo empieza cuando sucede este evento en Discord.</p></>}
           {block.kind==="condition"&&<><label className="block text-xs text-slate-400">Campo<select className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-sm text-white" value={block.condition?.field} onChange={event=>updateBlock(block.id,{condition:{...(block.condition||conditionDefault()),field:event.target.value}})}><option value="message.content">Contenido del mensaje</option><option value="message.channelId">Canal de Discord</option><option value="user.id">ID del usuario</option><option value="user.tag">Nombre del usuario</option><option value="user.accountAgeDays">Antigüedad de la cuenta (días)</option><option value="member">Miembro</option></select></label><label className="block text-xs text-slate-400">Operador<select className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-sm text-white" value={block.condition?.operator} onChange={event=>updateBlock(block.id,{condition:{...(block.condition||conditionDefault()),operator:event.target.value}})}><option value="EQUALS">Es igual a</option><option value="NOT_EQUALS">No es igual a</option><option value="CONTAINS">Contiene</option><option value="STARTS_WITH">Empieza por</option><option value="ENDS_WITH">Termina en</option><option value="GREATER_THAN">Es mayor que</option><option value="LESS_THAN">Es menor que</option><option value="HAS_ROLE">Tiene el rol</option></select></label><label className="block text-xs text-slate-400">Valor<input className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-sm text-white" value={block.condition?.value||""} onChange={event=>updateBlock(block.id,{condition:{...(block.condition||conditionDefault()),value:event.target.value}})} placeholder="Escribe el valor"/></label></>}
           {block.kind==="action"&&<><label className="block text-xs text-slate-400">Acción<select className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-sm text-white" value={block.action?.type} onChange={event=>updateBlock(block.id,{action:{...(block.action||actionDefault()),type:event.target.value}})}><option value="SEND_CHANNEL_MESSAGE">Enviar mensaje a un canal</option><option value="SEND_DM">Enviar mensaje privado</option><option value="ADD_ROLE">Añadir un rol</option><option value="REMOVE_ROLE">Quitar un rol</option></select></label>{block.action?.type!=="SEND_DM"&&<label className="block text-xs text-slate-400">{block.action?.type==="SEND_CHANNEL_MESSAGE"?"ID del canal":"ID del rol"}<input className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-sm text-white" value={block.action?.targetId||""} onChange={event=>updateBlock(block.id,{action:{...(block.action||actionDefault()),targetId:event.target.value}})} placeholder={block.action?.type==="SEND_CHANNEL_MESSAGE"?"ID del canal de Discord":"ID del rol de Discord"}/></label>}{block.action?.type?.startsWith("SEND_")&&<label className="block text-xs text-slate-400">Mensaje personalizado<textarea className="mt-2 min-h-24 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-sm text-white" value={block.action?.payload?.content||""} onChange={event=>updateBlock(block.id,{action:{...(block.action||actionDefault()),payload:{content:event.target.value}}})} placeholder="Escribe el mensaje. Variables: {user.tag}, {message.content}"/></label>}</>}
          </div>
          <button ref={element=>setPortRef(block.id+":out",element)} onClick={()=>{setPendingFrom(block.id);setMessage("Selecciona la entrada del siguiente bloque.")}} aria-label="Salida del bloque" className={"absolute -bottom-3 left-1/2 z-20 h-6 w-6 -translate-x-1/2 rounded-full border-2 border-slate-900 bg-indigo-400 hover:ring-4 hover:ring-indigo-400/20 "+(pendingFrom===block.id?"ring-4 ring-indigo-400/40":"")}/>
         </article>
        })}
       </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">Las condiciones se evalúan en orden y deben cumplirse todas. Los bloques de acción se ejecutan según la secuencia conectada.</p>
     </div>
    </div>

    <section className="mt-5 rounded-xl border border-slate-800 bg-slate-950/40 p-4 md:p-5" aria-labelledby="created-blocks-heading">
     <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between"><div><h4 id="created-blocks-heading" className="font-bold text-white">Bloques ya creados</h4><p className="mt-1 text-sm text-slate-400">Consulta, edita o elimina los bloques de este flujo.</p></div><span className="text-xs text-slate-500">{blocks.length} {blocks.length===1?"bloque":"bloques"}</span></div>
     <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {blocks.map((block,index)=><article key={block.id} className={"min-w-0 rounded-xl border p-4 "+(activeBlockId===block.id?"border-indigo-500 bg-indigo-500/10":"border-slate-800 bg-[#111827]")}>
       <p className="text-sm font-semibold text-slate-100">{index+1}. {titleFor(block)}</p><p className="mt-1 line-clamp-2 break-words text-xs text-slate-400" title={blockDetail(block)}>{blockDetail(block)}</p>
       <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={()=>locateBlock(block.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-indigo-500" aria-label={"Ver bloque "+(index+1)}><Eye className="h-3.5 w-3.5"/>Ver</button>
        <button type="button" onClick={()=>locateBlock(block.id,true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-indigo-500" aria-label={"Editar bloque "+(index+1)}><Pencil className="h-3.5 w-3.5"/>Editar</button>
        <button type="button" onClick={()=>removeBlock(block.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-900/70 px-3 py-2 text-xs text-red-300 hover:bg-red-500/10" aria-label={"Borrar bloque "+(index+1)}><Trash2 className="h-3.5 w-3.5"/>Borrar</button>
       </div>
      </article>)}
      {blocks.length===0&&<p className="rounded-lg border border-dashed border-slate-800 p-4 text-sm text-slate-500">Todavía no hay bloques en este flujo.</p>}
     </div>
    </section>

    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-5">
     <button disabled={!loaded||busy||!draft.name.trim()||!graph.flow} onClick={()=>void save()} className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">{busy?"Guardando…":"Guardar automatización"}</button>
     {draft.id&&<button disabled={busy} onClick={()=>void remove()} className="rounded-xl border border-red-800 px-4 py-3 text-sm text-red-300 disabled:opacity-40">Eliminar</button>}
     {message&&<p role="status" className="text-sm text-slate-300">{message}</p>}
     {!loaded&&!message&&<p className="text-sm text-slate-500">Cargando flujos…</p>}
     {loaded&&!graph.flow&&<p className="text-sm text-amber-300">{graph.error}</p>}
    </div>
   </section>
  </div>
 </TranslateTree>;
}
