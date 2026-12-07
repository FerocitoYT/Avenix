import {withBotChange} from "@/lib/bot-change-signal";
import { authorizeGuild } from "@/lib/bot-access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export const dynamic = "force-dynamic";

const snowflake = z.string().regex(/^\d{17,22}$/);
const action = z.enum(["DELETE","WARN","TIMEOUT","KICK"]);
const rule = z.object({ enabled:z.boolean(), threshold:z.number().int().min(1).max(50), windowSeconds:z.number().int().min(5).max(300), action:z.enum(["WARN","KICK","REMOVE_ROLES","QUARANTINE"]) });
const defaultRule = { enabled:false, threshold:3, windowSeconds:30, action:"WARN" as const };
const advancedSchema = z.object({ simulationMode:z.boolean(), trustedUsers:z.array(snowflake).max(100), trustedRoles:z.array(snowflake).max(100), antiNuke:rule, antiBot:rule, antiWebhook:rule, antiPermissions:rule,antiEscalation:rule.default({...defaultRule,threshold:1}), antiMassKick:rule.default(defaultRule), antiMassCreate:rule.default(defaultRule), antiGuildUpdate:rule.default(defaultRule), antiIntegration:rule.default(defaultRule), quarantineMinutes:z.number().int().min(1).max(1440).default(60), priorityAlerts:z.object({enabled:z.boolean(),channelId:z.union([snowflake,z.literal('')]),includeHigh:z.boolean()}).default({enabled:false,channelId:'',includeHigh:false}), antiPhishing:z.object({enabled:z.boolean(),blockedDomains:z.array(z.string().trim().toLowerCase().regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/).max(253)).max(500)}).default({enabled:false,blockedDomains:[]}), attachmentSpam:z.object({enabled:z.boolean(),threshold:z.number().int().min(2).max(10)}).default({enabled:false,threshold:5}),crossChannelSpam:z.object({enabled:z.boolean(),threshold:z.number().int().min(3).max(30),windowSeconds:z.number().int().min(2).max(60),minChannels:z.number().int().min(2).max(10)}).default({enabled:false,threshold:6,windowSeconds:10,minChannels:3}) });
const advancedDefaults = { simulationMode:true, trustedUsers:[], trustedRoles:[], antiNuke:defaultRule, antiBot:defaultRule, antiWebhook:defaultRule, antiPermissions:defaultRule,antiEscalation:{...defaultRule,threshold:1}, antiMassKick:defaultRule, antiMassCreate:defaultRule, antiGuildUpdate:defaultRule, antiIntegration:defaultRule, quarantineMinutes:60, priorityAlerts:{enabled:false,channelId:'',includeHigh:false}, antiPhishing:{enabled:false,blockedDomains:[]}, attachmentSpam:{enabled:false,threshold:5},crossChannelSpam:{enabled:false,threshold:6,windowSeconds:10,minChannels:3} };
const schema = z.object({
  advanced: advancedSchema.optional(),
  antiSpamEnabled: z.boolean().optional(),
  spamThreshold: z.number().int().min(3).max(30).optional(),
  spamTimeWindowSeconds: z.number().int().min(2).max(60).optional(),
  repeatThreshold: z.number().int().min(2).max(20).optional(),
  automodAction: action.optional(),
  automodTimeoutSeconds: z.number().int().min(10).max(604800).optional(),
  simulationMode: z.boolean().optional(),
  antiRaidEnabled: z.boolean().optional(),
  raidThreshold: z.number().int().min(2).max(100).optional(),
  raidWindowSeconds: z.number().int().min(2).max(300).optional(),
  raidAction: z.enum(["TIMEOUT","KICK"]).optional(),
  modLogChannelId: z.union([snowflake, z.literal(""), z.null()]).optional(),
  blockInviteLinks: z.boolean().optional(),
  blockAllLinks: z.boolean().optional(),
  filterRepeatedText: z.boolean().optional(),
  antiMassMentionCount: z.number().int().min(2).max(50).optional(),
  minAccountAgeDays: z.number().int().min(0).max(3650).optional(),
  bannedWords: z.array(z.string().trim().min(1).max(100)).max(200).optional(),
  exemptRoleIds: z.array(snowflake).max(100).optional(),
  exemptChannelIds: z.array(snowflake).max(100).optional(),
});

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const access = await authorizeGuild(params.id,"security");
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  const [config, recentCases, advancedSetting, lockdown, lockdownRequest, lockdownResult, logConfig, scanRequest, scanResult, incidentRows, runtimeRow, containmentRows, restoreRows, guildOwner] = await Promise.all([
    prisma.securityConfig.findUnique({ where: { guildId: params.id } }),
    prisma.modCase.findMany({ where: { guildId: params.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.setting.findUnique({where:{key:'security:advanced:'+params.id}}),
    prisma.setting.findUnique({where:{key:'security:lockdown:'+params.id}}),
    prisma.setting.findUnique({where:{key:'security:lockdown-request:'+params.id}}),
    prisma.setting.findUnique({where:{key:'security:lockdown-result:'+params.id}}),
    prisma.guildLogConfig.findUnique({where:{guildId:params.id}}),
    prisma.setting.findUnique({where:{key:'security:scan-request:'+params.id}}),
    prisma.setting.findUnique({where:{key:'security:scan-result:'+params.id}}),
    prisma.setting.findMany({where:{key:{startsWith:'security:incident:'+params.id+':'},isPublic:false},orderBy:{updatedAt:'desc'},take:50}),
    prisma.setting.findUnique({where:{key:'security:runtime:'+params.id}}),
    prisma.setting.findMany({where:{key:{startsWith:'security:containment:'+params.id+':'},isPublic:false},orderBy:{updatedAt:'desc'},take:200}),
    prisma.setting.findMany({where:{key:{startsWith:'security:restore-request:'+params.id+':'},isPublic:false},take:200}),
    prisma.guild.findUnique({where:{id:params.id},select:{ownerId:true}}),
  ]);
  return NextResponse.json({
    success: true,
    config: {...(config ?? {
      antispamEnabled: true, spamThreshold: 6, spamTimeWindowSeconds: 5, repeatThreshold: 4,
      automodAction: "TIMEOUT", automodTimeoutSeconds: 300, simulationMode: false,
      antiraidEnabled: false, antiraidJoinThreshold: 10, raidWindowSeconds: 10, raidAction: "TIMEOUT",
      antiMassMentionCount: 5, blockInviteLinks: true, blockAllLinks: false, filterRepeatedText: true,
      minAccountAgeDays: 3, bannedWords: [], exemptRoleIds: [], exemptChannelIds: [], logChannelId: null,
    }),logChannelId:logConfig?logConfig.moderationChannelId:config?.logChannelId??null},
    recentCases,
    containment:containmentRows.flatMap(row=>{try{const saved=JSON.parse(row.value);return [{...saved,pending:restoreRows.some(r=>r.key==='security:restore-request:'+params.id+':'+saved.userId)}]}catch{return []}}),
    canRestoreContainment:!!access.user.discordId&&guildOwner?.ownerId===access.user.discordId,
    runtime:runtimeRow?JSON.parse(runtimeRow.value):null,
    diagnostic:{pending:!!scanRequest,result:scanResult?JSON.parse(scanResult.value):null},
    incidents: incidentRows.flatMap(row=>{try{return [{id:row.key,...JSON.parse(row.value)}]}catch{return []}}),
    emergency:{active:!!lockdown,pending:!!lockdownRequest,result:lockdownResult?JSON.parse(lockdownResult.value):null},
    advanced: advancedSetting ? advancedSchema.parse(JSON.parse(advancedSetting.value)) : advancedDefaults,
  });
}

async function handlePOST(req: Request, { params }: { params: { id: string } }) {
  const access = await authorizeGuild(params.id,"security");
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Configuración de seguridad inválida", fields: parsed.error.flatten().fieldErrors }, { status: 400 });
  const d = parsed.data;
  if(d.advanced?.priorityAlerts.enabled&&!d.advanced.priorityAlerts.channelId)return NextResponse.json({error:'Selecciona un canal para las alertas prioritarias.'},{status:400});
  if(d.advanced?.trustedRoles.includes(params.id)) return NextResponse.json({error:'El rol @everyone no puede incluirse en la lista de confianza.'},{status:400});
  const data = {
    ...(d.antiSpamEnabled !== undefined ? { antispamEnabled: d.antiSpamEnabled } : {}),
    ...(d.spamThreshold !== undefined ? { spamThreshold: d.spamThreshold } : {}),
    ...(d.spamTimeWindowSeconds !== undefined ? { spamTimeWindowSeconds: d.spamTimeWindowSeconds } : {}),
    ...(d.repeatThreshold !== undefined ? { repeatThreshold: d.repeatThreshold } : {}),
    ...(d.automodAction !== undefined ? { automodAction: d.automodAction } : {}),
    ...(d.automodTimeoutSeconds !== undefined ? { automodTimeoutSeconds: d.automodTimeoutSeconds } : {}),
    ...(d.simulationMode !== undefined ? { simulationMode: d.simulationMode } : {}),
    ...(d.antiRaidEnabled !== undefined ? { antiraidEnabled: d.antiRaidEnabled } : {}),
    ...(d.raidThreshold !== undefined ? { antiraidJoinThreshold: d.raidThreshold } : {}),
    ...(d.raidWindowSeconds !== undefined ? { raidWindowSeconds: d.raidWindowSeconds } : {}),
    ...(d.raidAction !== undefined ? { raidAction: d.raidAction } : {}),

    ...(d.blockInviteLinks !== undefined ? { blockInviteLinks: d.blockInviteLinks } : {}),
    ...(d.blockAllLinks !== undefined ? { blockAllLinks: d.blockAllLinks } : {}),
    ...(d.filterRepeatedText !== undefined ? { filterRepeatedText: d.filterRepeatedText } : {}),
    ...(d.antiMassMentionCount !== undefined ? { antiMassMentionCount: d.antiMassMentionCount } : {}),
    ...(d.minAccountAgeDays !== undefined ? { minAccountAgeDays: d.minAccountAgeDays } : {}),
    ...(d.bannedWords !== undefined ? { bannedWords: d.bannedWords } : {}),
    ...(d.exemptRoleIds !== undefined ? { exemptRoleIds: d.exemptRoleIds } : {}),
    ...(d.exemptChannelIds !== undefined ? { exemptChannelIds: d.exemptChannelIds } : {}),
  };
  try {
    const config = await prisma.$transaction(async tx => {
    const config = await tx.securityConfig.upsert({
      where: { guildId: params.id },
      create: { guildId: params.id, ...data },
      update: data,
    });
    if(d.advanced){const key='security:advanced:'+params.id;const value=JSON.stringify(d.advanced);await tx.setting.upsert({where:{key},create:{key,value,category:'SECURITY',isPublic:false},update:{value}});}
    return config;
    });
    return NextResponse.json({ success: true, config, message: "Configuración de seguridad actualizada" });
  } catch (error) {
    console.error("[Security] Error guardando configuración", error);
    return NextResponse.json({ error: "No se pudo guardar la configuración de seguridad" }, { status: 500 });
  }
}

async function handlePUT(req: Request, {params}: {params:{id:string}}) {
  const access=await authorizeGuild(params.id,"security");
  if(!access.ok)return NextResponse.json({error:access.error},{status:access.status});
  const guild=await prisma.guild.findUnique({where:{id:params.id},select:{ownerId:true}});
  if(!access.user.discordId || guild?.ownerId!==access.user.discordId)return NextResponse.json({error:"Solo el propietario del servidor puede gestionar el bloqueo"}, {status:403});
  const parsed=z.object({activate:z.boolean()}).safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:"Acción inválida"},{status:400});
  const key='security:lockdown-request:'+params.id;
  try {
    await prisma.setting.create({data:{key,value:JSON.stringify({activate:parsed.data.activate,requestedBy:access.user.discordId,requestedAt:Date.now()}),category:'SECURITY',isPublic:false}});
    return NextResponse.json({success:true,pending:true},{status:202});
  } catch {return NextResponse.json({error:"No se pudo registrar la solicitud o ya existe una pendiente"},{status:409});}
}

async function handlePATCH(_req:Request,{params}:{params:{id:string}}){
  const access=await authorizeGuild(params.id,"security");
  if(!access.ok)return NextResponse.json({error:access.error},{status:access.status});
  const guild=await prisma.guild.findUnique({where:{id:params.id},select:{ownerId:true}});
  if(!access.user.discordId||guild?.ownerId!==access.user.discordId)return NextResponse.json({error:'Solo el propietario puede solicitar un diagnóstico.'},{status:403});
  const key='security:scan-request:'+params.id;
  const existing=await prisma.setting.findUnique({where:{key}});
  if(existing&&Date.now()-existing.updatedAt.getTime()<600000)return NextResponse.json({error:'Ya existe un diagnóstico pendiente.'},{status:409});
  const value=JSON.stringify({requestedBy:access.user.discordId,at:Date.now()});
  await prisma.setting.upsert({where:{key},create:{key,value,category:'SECURITY',isPublic:false},update:{value}});
  return NextResponse.json({success:true,pending:true},{status:202});
}
async function handleRestore(req:Request,{params}:{params:{id:string}}){
  const access=await authorizeGuild(params.id,"security");
  if(!access.ok)return NextResponse.json({error:access.error},{status:access.status});
  const guild=await prisma.guild.findUnique({where:{id:params.id},select:{ownerId:true}});
  if(!access.user.discordId||guild?.ownerId!==access.user.discordId)return NextResponse.json({error:'Solo el propietario puede restaurar roles.'},{status:403});
  const parsed=z.object({userId:snowflake,roleIds:z.array(snowflake).min(1).max(250),snapshotAt:z.number().int().positive(),confirm:z.literal(true)}).safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:'Solicitud de restauración inválida.'},{status:400});
  const {userId,snapshotAt}=parsed.data,roleIds=Array.from(new Set(parsed.data.roleIds));
  const snapshot=await prisma.setting.findUnique({where:{key:'security:containment:'+params.id+':'+userId}});
  if(!snapshot)return NextResponse.json({error:'No existe una contención registrada.'},{status:404});
  const saved=JSON.parse(snapshot.value);
  if(saved.at!==snapshotAt||saved.userId!==userId||!['ACTIVE','REVIEW'].includes(saved.status)||!Array.isArray(saved.roleIds)||!Array.isArray(saved.roleDetails)||roleIds.some(id=>!saved.roleIds.includes(id)||!saved.roleDetails.some((r:{id:string})=>r.id===id)))return NextResponse.json({error:'La contención ha cambiado o los roles requieren revisión manual.'},{status:409});
  const key='security:restore-request:'+params.id+':'+userId;
  const value=JSON.stringify({userId,roleIds,snapshotAt,requestedBy:access.user.discordId,at:Date.now()});
  try{await prisma.setting.create({data:{key,value,category:'SECURITY',isPublic:false}});}
  catch{return NextResponse.json({error:'No se pudo registrar la solicitud o ya hay una pendiente.'},{status:409});}
  return NextResponse.json({success:true,pending:true},{status:202});
}
export const PATCH=withBotChange('security',handlePATCH);
export const DELETE=withBotChange('security',handleRestore);

export const POST=withBotChange("security",handlePOST);
export const PUT=withBotChange("security",handlePUT);
