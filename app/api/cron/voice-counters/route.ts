import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(req:Request){if(!process.env.CRON_SECRET||req.headers.get("authorization")!=="Bearer "+process.env.CRON_SECRET)return NextResponse.json({error:"Acceso denegado"},{status:403});return NextResponse.json({processed:0,message:"Sincronización delegada al motor Discord"});}
