import {NextResponse} from "next/server";
import {flushMail} from "@/lib/transactional-mail";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:Request){const secret=process.env.CRON_SECRET;if(!secret||req.headers.get("authorization")!=="Bearer "+secret)return NextResponse.json({error:"AUTH"},{status:401});return NextResponse.json(await flushMail(8));}
