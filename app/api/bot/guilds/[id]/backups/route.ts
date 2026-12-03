import {licensedBot} from "@/lib/licensed-bot";
import {NextResponse} from "next/server";
import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {decryptSecret} from "@/lib/crypto";
import {randomUUID,createHmac,timingSafeEqual} from "crypto";
export const dynamic="force-dynamic";
export const maxDuration=60;
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
type Role={id:string;name:string;permissions:string;position:number;managed:boolean;color:number;hoist:boolean;mentionable:boolean};
type Channel={id:string;name:string;type:number;position:number;parent_id?:string|null;topic?:string|null;nsfw?:boolean;rate_limit_per_user?:number;permission_overwrites?:{id:string;type:number;allow:string;deny:string}[]};
type Snapshot={roles:Role[];channels:Channel[];eligibleMembers:number;memberCapture?:string;memberRoles?:{userId:string;roleIds:string[]}[]};
const supported=[0,2,4,5];
async function context(id:string){const instance=await licensedBot(id);if(!instance?.configuration?.tokenSecretRef)throw Error("Configura el token del bot primero");const token=decryptSecret(instance.configuration.tokenSecretRef);return {instance,call:async(path:string,body?:object,method?:string)=>{const r=await fetch("https://discord.com/api/v10"+path,{method:method||(body?"POST":"GET"),headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error("Discord respondió "+r.status);return r.status===204?null:r.json();}};}
async function capture(id:string,call:(path:string,body?:object)=>Promise<any>,includeMembers=false):Promise<Snapshot>{const [roles,channels,eligibleMembers]=await Promise.all([call("/guilds/"+id+"/roles"),call("/guilds/"+id+"/channels"),prisma.verificationRecord.count({where:{guildId:id,method:"OAUTH",revokedAt:null,scopes:{has:"guilds.join"},refreshTokenEncrypted:{not:null}}})]);let memberRoles:Snapshot["memberRoles"];let memberCapture="No solicitado";
if(includeMembers){try{const members:NonNullable<Snapshot["memberRoles"]>=[];let after="0",complete=false;for(let page=0;page<10;page++){const batch=await call("/guilds/"+id+"/members?limit=1000&after="+after) as {user:{id:string;bot?:boolean};roles:string[]}[];if(!Array.isArray(batch))throw Error("Respuesta inválida");members.push(...batch.filter(m=>!m.user.bot).map(m=>({userId:m.user.id,roleIds:m.roles.filter(r=>roles.some((x:Role)=>x.id===r&&!x.managed&&x.id!==id))})));if(batch.length<1000){complete=true;break;}after=batch[batch.length-1].user.id;}if(complete){memberRoles=members;memberCapture="Completo";}else memberCapture="Límite de miembros alcanzado";}catch{memberCapture="No disponible: revisa Server Members Intent y permisos";}}
return {memberRoles,memberCapture,roles:roles.map((r:Role)=>({id:r.id,name:r.name,permissions:r.permissions,position:r.position,managed:r.managed,color:r.color,hoist:r.hoist,mentionable:r.mentionable})),channels:channels.map((c:Channel)=>({id:c.id,name:c.name,type:c.type,position:c.position,parent_id:c.parent_id,topic:c.topic,nsfw:c.nsfw,rate_limit_per_user:c.rate_limit_per_user,permission_overwrites:c.permission_overwrites})),eligibleMembers};}
const prefix=(id:string)=>"bot-backup:"+id+":";
async function store(id:string,snapshot:Snapshot){const key=prefix(id)+randomUUID();await prisma.setting.create({data:{key,value:JSON.stringify(snapshot),category:"BOT_BACKUP",isPublic:false}});return key;}
export async function GET(req:Request,{params}:{params:{id:string}}){const a=await authorizeGuild(params.id);if(!a.ok)return fail(a.status,a.error);try{const rows=await prisma.setting.findMany({where:{key:{startsWith:prefix(params.id)},category:"BOT_BACKUP",isPublic:false},orderBy:{updatedAt:"desc"},take:30});const schedule=await prisma.setting.findUnique({where:{key:'backup:schedule:'+params.id}});const command=await prisma.setting.findUnique({where:{key:"backup:command:"+params.id}});const incident=await prisma.setting.findUnique({where:{key:"backup:incident:"+params.id}});return NextResponse.json({commandRole:command?JSON.parse(command.value).roleId||"":"",incident:incident&&!incident.isPublic?JSON.parse(incident.value):null,schedule:schedule?JSON.parse(schedule.value):{enabled:false,hours:24},backups:rows.map(r=>{const s=JSON.parse(r.value) as Snapshot;return {key:r.key,date:r.updatedAt,channels:s.channels.length,roles:s.roles.length,eligibleMembers:s.eligibleMembers,memberRolesCount:s.memberRoles?.length??null,memberCapture:s.memberCapture||null};})});}catch{return fail(503,"No se pudieron cargar las copias");}}
export async function POST(req:Request,{params}:{params:{id:string}}){const id=params.id;const a=await authorizeGuild(id);if(!a.ok)return fail(a.status,a.error);const origin=req.headers.get("origin");if(!origin||(origin!==new URL(req.url).origin&&origin!==process.env.AXYON_PUBLIC_URL?.replace(/\/$/,"")&&origin!=="https://axyon.es"&&origin!=="https://www.axyon.es"))return fail(403,"Origen no permitido");try{const b=await req.json();if(b.action==="COMMAND_ROLE"){if(typeof b.roleId!=="string"||! /^(\d{17,22})?$/.test(b.roleId)||b.roleId===id)return fail(400,"Selecciona un rol específico");const {call}=await context(id);if(b.roleId){const roles=await call("/guilds/"+id+"/roles") as Role[];if(!roles.some(r=>r.id===b.roleId&&!r.managed))return fail(400,"Rol no disponible");}const key="backup:command:"+id,value=JSON.stringify({roleId:b.roleId});await prisma.setting.upsert({where:{key},create:{key,value,category:"BOT_BACKUP_COMMAND",isPublic:false},update:{value}});return NextResponse.json({ok:true});}if(b.action==="SCHEDULE"){if(typeof b.enabled!=="boolean"||![6,12,24].includes(b.hours))return fail(400,"Horario inválido");const key="backup:schedule:"+id,value=JSON.stringify({enabled:b.enabled,hours:b.hours});await prisma.setting.upsert({where:{key},create:{key,value,category:"BOT_BACKUP_SCHEDULE",isPublic:false},update:{value}});return NextResponse.json({ok:true});}const {call,instance}=await context(id);
const owner=await prisma.service.findUnique({where:{id:instance.serviceId},select:{userId:true}});
if(!owner)return fail(403,"Titular no encontrado");
if(b.action==="IMPORT"){
 const secret=process.env.ENCRYPTION_MASTER_KEY;const file=b.file;
 if(!secret||secret.length<32)return fail(503,"Firma de copias no configurada");
 if(!file||file.format!=="axyon-backup"||file.version!==1||file.guildId!==id||file.ownerId!==owner.userId||typeof file.backupId!=="string"||!/^[a-f0-9-]{36}$/i.test(file.backupId)||typeof file.signature!=="string"||!/^[a-f0-9]{64}$/i.test(file.signature))return fail(400,"Archivo no válido para esta cuenta y servidor");
 const payload={format:file.format,version:file.version,guildId:file.guildId,backupId:file.backupId,ownerId:file.ownerId,snapshot:file.snapshot};
 const expected=createHmac("sha256",secret).update(JSON.stringify(payload)).digest();
 if(!timingSafeEqual(expected,Buffer.from(file.signature,"hex")))return fail(400,"La firma no coincide: archivo modificado o no emitido por Axyon");
 const snap=file.snapshot;if(!snap||!Array.isArray(snap.roles)||!Array.isArray(snap.channels)||snap.roles.length>250||snap.channels.length>500||(snap.memberRoles!==undefined&&(!Array.isArray(snap.memberRoles)||snap.memberRoles.length>10000)))return fail(400,"Estructura de copia inválida");
 if(await prisma.setting.count({where:{key:{startsWith:prefix(id)},category:"BOT_BACKUP"}})>=30)return fail(409,"Límite de 30 copias alcanzado");
 const key=prefix(id)+file.backupId;
 if(await prisma.setting.findUnique({where:{key}}))return fail(409,"Esta copia ya existe");
 await prisma.setting.create({data:{key,value:JSON.stringify({...snap,instanceId:instance.id}),category:"BOT_BACKUP",isPublic:false}});
 return NextResponse.json({ok:true,key});
}
if(b.action==="CREATE"){const count=await prisma.setting.count({where:{key:{startsWith:prefix(id)},category:"BOT_BACKUP"}});if(count>=30)return fail(409,"Límite de 30 copias alcanzado");const key=await store(id,await capture(id,call,b.includeMembers===true));return NextResponse.json({key});}
if(typeof b.key!=="string"||!b.key.startsWith(prefix(id)))return fail(400,"Copia inválida");const row=await prisma.setting.findUnique({where:{key:b.key}});if(!row||row.category!=="BOT_BACKUP"||row.isPublic)return fail(404,"Copia no encontrada");const snapshot=JSON.parse(row.value) as Snapshot;
const mapKey="backup:map:"+row.key;const mapRow=await prisma.setting.findUnique({where:{key:mapKey}});const restored:Record<string,string>=mapRow?JSON.parse(mapRow.value):{};
const record=async(oldId:string,newId:string)=>{restored[oldId]=newId;const value=JSON.stringify(restored);await prisma.setting.upsert({where:{key:mapKey},create:{key:mapKey,value,category:"BOT_BACKUP_MAP",isPublic:false},update:{value}});};
if(b.action==="EXPORT"){const secret=process.env.ENCRYPTION_MASTER_KEY;if(!secret||secret.length<32)return fail(503,"Firma no configurada");const payload={format:"axyon-backup",version:1,guildId:id,backupId:row.key.slice(prefix(id).length),ownerId:owner.userId,snapshot};return NextResponse.json({...payload,signature:createHmac("sha256",secret).update(JSON.stringify(payload)).digest("hex")});}if(b.action==="DELETE"){await prisma.setting.deleteMany({where:{key:{in:[row.key,mapKey]}}});return NextResponse.json({ok:true});}
const current=await capture(id,call);const missingRoles=snapshot.roles.filter(r=>!r.managed&&r.id!==id&&!current.roles.some(x=>x.id===r.id||x.id===restored[r.id]));const missing=snapshot.channels.filter(c=>supported.includes(c.type)&&!current.channels.some(x=>x.id===c.id||x.id===restored[c.id]));const skipped=snapshot.channels.filter(c=>!supported.includes(c.type)).length;
if(b.action==="PREVIEW")return NextResponse.json({missing:missing.map(c=>({id:c.id,name:c.name,type:c.type})),unsupported:skipped,memberRolesCount:snapshot.memberRoles?.length||0,assignmentRoles:snapshot.roles.filter(r=>!r.managed&&r.id!==id&&current.roles.some(x=>x.id===restored[r.id]&&x.permissions===r.permissions)).map(r=>({id:r.id,name:r.name})),permissionRoles:snapshot.roles.filter(r=>!r.managed&&r.id!==id&&current.roles.some(x=>x.id===restored[r.id]&&x.permissions!==r.permissions)).map(r=>({id:r.id,name:r.name})),missingRoles:missingRoles.map(r=>({id:r.id,name:r.name}))});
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
