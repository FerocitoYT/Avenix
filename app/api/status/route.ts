import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {maintenanceState} from "@/lib/maintenance";
export const dynamic="force-dynamic";
export async function GET(){let database="unavailable",dashboard="unknown";try{await prisma.$queryRaw`SELECT 1`;database="operational";const m=await maintenanceState();dashboard=m.mode==="OFF"?"operational":"maintenance";}catch{}
return NextResponse.json({checkedAt:new Date().toISOString(),web:"operational",database,dashboard,bots:"unknown",payments:"unknown"},{headers:{"Cache-Control":"public, max-age=0, s-maxage=30, stale-while-revalidate=30"}});}
