import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {authLimit} from "@/lib/auth-rate-limit";
import {reconcileCreemOrder} from "@/lib/creem-reconcile";
import {z} from "zod";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function POST(req:Request){try{
 const u=await getCurrentUser();if(!u)return NextResponse.json({error:"AUTH"},{status:401});
 if(!await authLimit("creem-reconcile",u.id,4,900))return NextResponse.json({error:"RATE_LIMIT"},{status:429});
 const p=z.object({orderId:z.string().min(1).max(100)}).strict().safeParse(await req.json());if(!p.success)return NextResponse.json({error:"INVALID"},{status:400});
 const status=await reconcileCreemOrder(p.data.orderId,u.id);
 return NextResponse.json({status},{status:status==="NOT_FOUND"?404:200});
 }catch{return NextResponse.json({error:"RECONCILIATION_FAILED"},{status:503});}}
