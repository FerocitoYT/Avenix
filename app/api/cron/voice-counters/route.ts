import {prisma} from "@/lib/prisma";
import {countersSchema,syncCounters} from "@/lib/voice-counters";
import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:Request){if(!process.env.CRON_SECRET||req.headers.get("authorization")!=="Bearer "+process.env.CRON_SECRET)return NextResponse.json({error:"Acceso denegado"},{status:403});const rows=await prisma.setting.findMany({where:{category:"VOICE_COUNTERS",isPublic:false,key:{startsWith:"voice:counters:"}},orderBy:{updatedAt:"asc"},take:1});for(const row of rows){try{await syncCounters(row.key.slice("voice:counters:".length),countersSchema.parse(JSON.parse(row.value)));}catch{console.error("Voice counter sync failed");}await prisma.setting.update({where:{key:row.key},data:{updatedAt:new Date()}});}return NextResponse.json({processed:rows.length});}
