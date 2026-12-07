import {withBotChange} from "@/lib/bot-change-signal";
import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {NextResponse} from "next/server";
import {z} from "zod";
export const dynamic="force-dynamic";
const snow=z.string().regex(/^\d{17,22}$/);
const actionSchema=z.object({type:z.enum(["SEND_CHANNEL_MESSAGE","SEND_DM","ADD_ROLE","REMOVE_ROLE"]),targetId:snow.optional(),payload:z.object({content:z.string().max(1800)}).optional()});
const schema=z.object({id:z.string().optional(),name:z.string().trim().min(1).max(100),enabled:z.boolean(),event:z.enum(["MEMBER_JOIN","MESSAGE_SENT","MEMBER_LEAVE"]),conditions:z.array(z.object({field:z.enum(["user.id","user.tag","user.accountAgeDays","message.content","message.channelId","member"]),operator:z.enum(["EQUALS","NOT_EQUALS","CONTAINS","STARTS_WITH","ENDS_WITH","GREATER_THAN","LESS_THAN","HAS_ROLE"]),value:z.string().min(1).max(500)})).max(10),actions:z.array(actionSchema).min(1).max(5),elseActions:z.array(actionSchema).max(5).default([]),conditionMode:z.enum(["ALL","ANY"]).default("ALL"),cooldownSeconds:z.number().int().min(5).max(3600).default(5)});
type C={params:{id:string}};
export async function GET(_r:Request,{params}:C){const a=await authorizeGuild(params.id,"automations");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});return NextResponse.json({flows:await prisma.automationFlow.findMany({where:{guildId:params.id},orderBy:{createdAt:"desc"},take:100})});}
async function handlePUT(r:Request,{params}:C){const a=await authorizeGuild(params.id,"automations");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});const p=schema.safeParse(await r.json().catch(()=>null));if(!p.success)return NextResponse.json({error:"Flujo inválido"},{status:400});const {id,conditions,elseActions,conditionMode,cooldownSeconds,...base}=p.data;const data={...base,conditions:{version:2,rules:conditions,mode:conditionMode,elseActions,cooldownSeconds}};const allActions=[...base.actions,...elseActions];
if(allActions.some(x=>x.type!=="SEND_DM"&&!x.targetId||x.type.startsWith("SEND_")&&!x.payload?.content.trim())||conditions.some(x=>(x.field==="member")!==(x.operator==="HAS_ROLE")||x.operator==="HAS_ROLE"&&!snow.safeParse(x.value).success||data.event!=="MESSAGE_SENT"&&x.field.startsWith("message.")||data.event==="MEMBER_LEAVE"&&x.field==="member")||data.event==="MEMBER_LEAVE"&&allActions.some(x=>x.type!=="SEND_CHANNEL_MESSAGE"))return NextResponse.json({error:"Condición o acción incompatible con el evento"},{status:400});
if(elseActions.length&&!conditions.length)return NextResponse.json({error:"La rama alternativa requiere condiciones."},{status:400});
if(id){const result=await prisma.automationFlow.updateMany({where:{id,guildId:params.id},data});if(!result.count)return NextResponse.json({error:"Flujo no encontrado"},{status:404});}else{if(await prisma.automationFlow.count({where:{guildId:params.id}})>=50)return NextResponse.json({error:"Límite de 50 flujos"},{status:409});await prisma.automationFlow.create({data:{...data,guildId:params.id}});}return NextResponse.json({success:true});}
async function handleDELETE(r:Request,{params}:C){const a=await authorizeGuild(params.id,"automations");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});const id=new URL(r.url).searchParams.get("id");if(!id)return NextResponse.json({error:"Falta ID"},{status:400});await prisma.automationFlow.deleteMany({where:{id,guildId:params.id}});return NextResponse.json({success:true});}

export const PUT=withBotChange("automations",handlePUT);
export const DELETE=withBotChange("automations",handleDELETE);
