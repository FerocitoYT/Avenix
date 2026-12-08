import {authorizeGuild} from "@/lib/bot-access";
import {authLimit} from "@/lib/auth-rate-limit";
import {maintenanceState} from "@/lib/maintenance";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { encryptSecret, maskToken } from "@/lib/crypto";

export const dynamic = "force-dynamic";
export async function GET(req:Request) {
 const user=await getCurrentUser();
  if(user&&(await maintenanceState()).mode!=="OFF")return NextResponse.json({error:"Panel en mantenimiento"},{status:503});
 if(!user)return NextResponse.json({error:"No autorizado"},{status:401});
 const guildId=new URL(req.url).searchParams.get("guildId");
 const where=user.role==="ADMIN"?(guildId?{guildId}:{}):(guildId?{guildId,userId:user.id}:{userId:user.id});
 const instances=await prisma.customBotInstance.findMany({where,select:{
  id:true,guildId:true,userId:true,applicationId:true,botName:true,tokenMask:true,status:true,
  statusText:true,activityType:true,memoryUsageMb:true,pingMs:true,lastHeartbeat:true
 }});
 return NextResponse.json({success:true,...(guildId?{instance:instances[0]||null}:{instances})});
}
export async function POST(req:Request) {
 const user=await getCurrentUser();
  if(user&&(await maintenanceState()).mode!=="OFF")return NextResponse.json({error:"Panel en mantenimiento"},{status:503});
 if(!user)return NextResponse.json({error:"No autorizado"},{status:401});
 if(!await authLimit("custom-bot-config",user.id,10,900))return NextResponse.json({error:"Demasiadas solicitudes"},{status:429});
 const body=await req.json().catch(()=>null);
 if(!body||typeof body.guildId!=="string"||!/^\d{17,20}$/.test(body.guildId)||
 typeof body.applicationId!=="string"||!/^\d{17,20}$/.test(body.applicationId)||
 typeof body.botName!=="string"||!body.botName.trim()||body.botName.length>100|| (body.statusText!==undefined&&(typeof body.statusText!=="string"||body.statusText.length>128)) || (body.activityType!==undefined&&!["PLAYING","WATCHING","LISTENING","COMPETING","STREAMING"].includes(body.activityType)))
 return NextResponse.json({error:"Datos de configuración inválidos"},{status:400});
 const {guildId,applicationId,botName,botToken,statusText,activityType}=body;
 const guild=await prisma.guild.findUnique({where:{id:guildId}});
 if(!guild)return NextResponse.json({error:"Servidor no registrado"},{status:404});
 const access=await authorizeGuild(guildId);
 if(!access.ok)return NextResponse.json({error:access.error},{status:access.status});
 if("sharedPlan" in access)return NextResponse.json({error:"Instancia gestionada por Axyon"},{status:403});
 if(applicationId==="1574356743125729351")return NextResponse.json({error:"Aplicación reservada"},{status:403});
 const existing=await prisma.customBotInstance.findUnique({where:{guildId}});
 if(existing&&existing.userId!==user.id)return NextResponse.json({error:"Instancia de otro cliente"},{status:403});
 if(botToken!==undefined&&botToken!==""&&(typeof botToken!=="string"||botToken.length<30||botToken.length>300))
 return NextResponse.json({error:"Token inválido"},{status:400});
 const encryptedToken=botToken?encryptSecret(botToken):existing?.encryptedBotToken;
 const tokenMask=botToken?maskToken(botToken):existing?.tokenMask;
 if(!encryptedToken||!tokenMask)return NextResponse.json({error:"Introduce el token del bot"},{status:400});
 const instance=await prisma.customBotInstance.upsert({where:{guildId,userId:user.id},create:{
  guildId,userId:user.id,applicationId,encryptedBotToken:encryptedToken,tokenMask,botName:botName.trim(),
  statusText:typeof statusText==="string"?statusText:"Axyon Control | /help",
  activityType:typeof activityType==="string"?activityType:"WATCHING",status:"STOPPED"
 },update:{applicationId,encryptedBotToken:encryptedToken,tokenMask,botName:botName.trim(),
  statusText:typeof statusText==="string"?statusText:undefined,
  activityType:typeof activityType==="string"?activityType:undefined,status:"STOPPED"
 },select:{id:true,guildId:true,applicationId:true,botName:true,tokenMask:true,status:true}});
 await prisma.auditLog.create({data:{userId:user.id,action:"CUSTOM_BOT_CONFIG_UPDATED",entityType:"BOT",entityId:instance.id}});
 return NextResponse.json({success:true,instance});
}
