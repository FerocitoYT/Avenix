import {licensedBot} from "@/lib/licensed-bot";
import {NextResponse} from "next/server";
import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {decryptSecret} from "@/lib/crypto";
import {randomUUID} from "crypto";
export const dynamic="force-dynamic";
export const maxDuration=60;
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
type Role={id:string;name:string;permissions:string;position:number;managed:boolean;color:number;hoist:boolean;mentionable:boolean};
type Channel={id:string;name:string;type:number;position:number;parent_id?:string|null;topic?:string|null;nsfw?:boolean;rate_limit_per_user?:number;permission_overwrites?:{id:string;type:number;allow:string;deny:string}[]};
type Snapshot={roles:Role[];channels:Channel[];eligibleMembers:number;memberRoles?:{userId:string;roleIds:string[]}[]};
const supported=[0,2,4,5];
async function context(id:string){const instance=await licensedBot(id);if(!instance?.configuration?.tokenSecretRef)throw Error("Configura el token del bot primero");const token=decryptSecret(instance.configuration.tokenSecretRef);return {instance,call:async(path:string,body?:object,method?:string)=>{const r=await fetch("https://discord.com/api/v10"+path,{method:method||(body?"POST":"GET"),headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error("Discord respondió "+r.status);return r.status===204?null:r.json();}};}
async function capture(id:string,call:(path:string,body?:object)=>Promise<any>):Promise<Snapshot>{const [roles,channels,eligibleMembers]=await Promise.all([call("/guilds/"+id+"/roles"),call("/guilds/"+id+"/channels"),prisma.verificationRecord.count({where:{guildId:id,method:"OAUTH",revokedAt:null,scopes:{has:"guilds.join"},refreshTokenEncrypted:{not:null}}})]);return {roles:roles.map((r:Role)=>({id:r.id,name:r.name,permissions:r.permissions,position:r.position,managed:r.managed,color:r.color,hoist:r.hoist,mentionable:r.mentionable})),channels:channels.map((c:Channel)=>({id:c.id,name:c.name,type:c.type,position:c.position,parent_id:c.parent_id,topic:c.topic,nsfw:c.nsfw,rate_limit_per_user:c.rate_limit_per_user,permission_overwrites:c.permission_overwrites})),eligibleMembers};}
const prefix=(id:string)=>"bot-backup:"+id+":";
async function store(id:string,snapshot:Snapshot){const key=prefix(id)+randomUUID();await prisma.setting.create({data:{key,value:JSON.stringify(snapshot),category:"BOT_BACKUP",isPublic:false}});return key;}
export async function GET(req:Request,{params}:{params:{id:string}}){const a=await authorizeGuild(params.id);if(!a.ok)return fail(a.status,a.error);try{const rows=await prisma.setting.findMany({where:{key:{startsWith:prefix(params.id)},category:"BOT_BACKUP",isPublic:false},orderBy:{updatedAt:"desc"},take:30});const schedule=await prisma.setting.findUnique({where:{key:'backup:schedule:'+params.id}});const incident=await prisma.setting.findUnique({where:{key:"backup:incident:"+params.id}});return NextResponse.json({incident:incident&&!incident.isPublic?JSON.parse(incident.value):null,schedule:schedule?JSON.parse(schedule.value):{enabled:false,hours:24},backups:rows.map(r=>{const s=JSON.parse(r.value) as Snapshot;return {key:r.key,date:r.updatedAt,channels:s.channels.length,roles:s.roles.length,eligibleMembers:s.eligibleMembers};})});}catch{return fail(503,"No se pudieron cargar las copias");}}
export async function POST(req:Request,{params}:{params:{id:string}}){const id=params.id;const a=await authorizeGuild(id);if(!a.ok)return fail(a.status,a.error);const origin=req.headers.get("origin");if(!origin||(origin!==new URL(req.url).origin&&origin!==process.env.AXYON_PUBLIC_URL?.replace(/\/$/,"")&&origin!=="https://axyon.es"&&origin!=="https://www.axyon.es"))return fail(403,"Origen no permitido");try{const b=await req.json();if(b.action==="SCHEDULE"){if(typeof b.enabled!=="boolean"||![6,12,24].includes(b.hours))return fail(400,"Horario inválido");const key="backup:schedule:"+id,value=JSON.stringify({enabled:b.enabled,hours:b.hours});await prisma.setting.upsert({where:{key},create:{key,value,category:"BOT_BACKUP_SCHEDULE",isPublic:false},update:{value}});return NextResponse.json({ok:true});}const {call,instance}=await context(id);if(b.action==="CREATE"){const count=await prisma.setting.count({where:{key:{startsWith:prefix(id)},category:"BOT_BACKUP"}});if(count>=30)return fail(409,"Límite de 30 copias alcanzado");const key=await store(id,await capture(id,call));return NextResponse.json({key});}
if(typeof b.key!=="string"||!b.key.startsWith(prefix(id)))return fail(400,"Copia inválida");const row=await prisma.setting.findUnique({where:{key:b.key}});if(!row||row.category!=="BOT_BACKUP"||row.isPublic)return fail(404,"Copia no encontrada");const snapshot=JSON.parse(row.value) as Snapshot;
const mapKey="backup:map:"+row.key;const mapRow=await prisma.setting.findUnique({where:{key:mapKey}});const restored:Record<string,string>=mapRow?JSON.parse(mapRow.value):{};
const record=async(oldId:string,newId:string)=>{restored[oldId]=newId;const value=JSON.stringify(restored);await prisma.setting.upsert({where:{key:mapKey},create:{key:mapKey,value,category:"BOT_BACKUP_MAP",isPublic:false},update:{value}});};
if(b.action==="DELETE"){await prisma.setting.deleteMany({where:{key:{in:[row.key,mapKey]}}});return NextResponse.json({ok:true});}
const current=await capture(id,call);const missingRoles=snapshot.roles.filter(r=>!r.managed&&r.id!==id&&!current.roles.some(x=>x.id===r.id||x.id===restored[r.id]));const missing=snapshot.channels.filter(c=>supported.includes(c.type)&&!current.channels.some(x=>x.id===c.id||x.id===restored[c.id]));const skipped=snapshot.channels.filter(c=>!supported.includes(c.type)).length;
if(b.action==="PREVIEW")return NextResponse.json({missing:missing.map(c=>({id:c.id,name:c.name,type:c.type})),unsupported:skipped,memberRolesCount:snapshot.memberRoles?.length||0,permissionRoles:snapshot.roles.filter(r=>!r.managed&&r.id!==id&&current.roles.some(x=>x.id===restored[r.id]&&x.permissions!==r.permissions)).map(r=>({id:r.id,name:r.name})),missingRoles:missingRoles.map(r=>({id:r.id,name:r.name}))});
if(b.action==="RESTORE_PERMISSIONS"||b.action==="RESTORE_MEMBER_ROLES"){
 if(b.confirm!==true||!Array.isArray(b.roleIds)||!b.roleIds.length||b.roleIds.length>5)return fail(400,"Selecciona hasta cinco roles");
 const self=await call("/users/@me");if(instance.botClientId&&self.id!==instance.botClientId)return fail(403,"Identidad del bot incorrecta");
 const me=await call("/guilds/"+id+"/members/"+self.id);
 const own=current.roles.filter(r=>me.roles.includes(r.id)||r.id===id);
 const highest=Math.max(0,...own.map(r=>r.position));
 const botPerm=own.reduce((n,r)=>n|BigInt(r.permissions),BigInt(0));
 const admin=BigInt(8),manageRoles=BigInt(1)<<BigInt(28);
 if(!(botPerm&(admin|manageRoles)))return fail(403,"Falta Gestionar roles");
 // Restore only explicitly selected, non-privileged roles recreated by this backup.
 const safeMask=[6,10,11,12,14,15,16,17,18,20,21,25,26,31,34,35,36,37,38,39,42,45,46,49,50,51].reduce((n,b)=>n|(BigInt(1)<<BigInt(b)),BigInt(0));
 const targets=snapshot.roles.filter(r=>b.roleIds.includes(r.id)&&!r.managed&&r.id!==id).map(r=>({saved:r,live:current.roles.find(x=>x.id===restored[r.id])}));
 if(!targets.length)return fail(400,"No hay roles recreados seleccionados");
 const results:{name:string;ok:boolean;reason?:string}[]=[];
 const count=await prisma.setting.count({where:{key:{startsWith:prefix(id)},category:"BOT_BACKUP"}});if(count>=30)return fail(409,"Libera espacio para la copia preventiva");await store(id,current);
 for(const {saved,live} of targets){try{
 if(!live||live.managed||live.position>=highest||me.roles.includes(live.id))throw Error("Rol no gestionable");
 const permissions=BigInt(saved.permissions);
 if((permissions&~safeMask)!==BigInt(0)||(!(botPerm&admin)&&(permissions&~botPerm)!==BigInt(0)))throw Error("Permisos privilegiados o no disponibles: revisión manual");
 if(b.action==="RESTORE_PERMISSIONS"){await call("/guilds/"+id+"/roles/"+live.id,{permissions:saved.permissions},"PATCH");results.push({name:saved.name,ok:true});continue;}
 if(live.permissions!==saved.permissions)throw Error("Restaura primero los permisos del rol");
 if(!snapshot.memberRoles)throw Error("La copia no incluye asignaciones");
 if(typeof b.memberId!=="string"||!/^\d{17,22}$/.test(b.memberId))throw Error("Indica un miembro concreto");
 const member=snapshot.memberRoles.find(m=>m.userId===b.memberId&&m.roleIds.includes(saved.id));if(!member)throw Error("El miembro no tenía ese rol en la copia");
 const target=await call("/guilds/"+id+"/members/"+member.userId);
 if(target.user.bot||target.user.id===self.id||current.roles.some(r=>target.roles.includes(r.id)&&r.position>=highest))throw Error("Miembro no gestionable");
 await call("/guilds/"+id+"/members/"+member.userId+"/roles/"+live.id,undefined,"PUT");results.push({name:saved.name,ok:true});
 }catch(e){results.push({name:saved.name,ok:false,reason:e instanceof Error?e.message:"Error"});}}
 return NextResponse.json({results});
}
if(b.action==="RESTORE_ROLES"){if(b.confirm!==true||!Array.isArray(b.roleIds)||b.roleIds.length>5)return fail(400,"Selecciona hasta cinco roles");const count=await prisma.setting.count({where:{key:{startsWith:prefix(id)},category:"BOT_BACKUP"}});if(count>=30)return fail(409,"Libera espacio para la copia preventiva");await store(id,current);const results=[];for(const role of missingRoles.filter(r=>b.roleIds.includes(r.id))){try{const created=await call("/guilds/"+id+"/roles",{name:role.name,color:role.color,hoist:role.hoist,mentionable:role.mentionable,permissions:"0"});await record(role.id,created.id);results.push({name:role.name,ok:true,reason:"Creado sin permisos; revisa la jerarquía y asigna permisos manualmente"});}catch(e){results.push({name:role.name,ok:false,reason:e instanceof Error?e.message:"Error"});}}return NextResponse.json({results});}
if(b.action!=="RESTORE"||b.confirm!==true||!Array.isArray(b.channelIds)||b.channelIds.length>5)return fail(400,"Selecciona hasta cinco canales y confirma");
const selected=missing.filter(c=>b.channelIds.includes(c.id)).sort((a,b)=>Number(b.type===4)-Number(a.type===4));if(!selected.length)return fail(409,"No hay canales seleccionados pendientes");
const count=await prisma.setting.count({where:{key:{startsWith:prefix(id)},category:"BOT_BACKUP"}});if(count>=30)return fail(409,"Libera espacio para la copia preventiva");await store(id,current);
const mapped=new Map(current.channels.map(c=>[c.id,c.id]));for(const [oldId,newId] of Object.entries(restored)){if(current.channels.some(c=>c.id===newId))mapped.set(oldId,newId);}const results:{name:string;ok:boolean;reason?:string}[]=[];
for(const c of selected){try{if(c.parent_id&&!mapped.has(c.parent_id))throw Error("Restaura primero la categoría original");const overwrites=(c.permission_overwrites||[]).map(p=>({...p,id:p.type===0?(current.roles.some(r=>r.id===p.id)?p.id:restored[p.id]||p.id):p.id}));if(overwrites.some(p=>p.type===0&&!current.roles.some(r=>r.id===p.id)))throw Error("Faltan roles originales; no se puede restaurar con seguridad");const created=await call("/guilds/"+id+"/channels",{name:c.name,type:c.type,position:c.position,parent_id:c.parent_id?mapped.get(c.parent_id):undefined,permission_overwrites:overwrites,...([0,5].includes(c.type)?{topic:c.topic,nsfw:c.nsfw,rate_limit_per_user:c.rate_limit_per_user}: {})});mapped.set(c.id,created.id);await record(c.id,created.id);results.push({name:c.name,ok:true});}catch(e){results.push({name:c.name,ok:false,reason:e instanceof Error?e.message:"Error"});}}
return NextResponse.json({results});}catch(e){return fail(503,e instanceof Error&&/^Discord respondió \d+$/.test(e.message)?e.message:"No se pudo completar la operación. Revisa las credenciales y permisos del bot.");}}
