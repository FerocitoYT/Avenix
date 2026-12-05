import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {reconcileCreemOrder} from "@/lib/creem-reconcile";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET;if(!secret||req.headers.get("authorization")!=="Bearer "+secret)return NextResponse.json({error:"AUTH"},{status:401});
 if(process.env.AXYON_CREEM_RECONCILE_ENABLED!=="true")return NextResponse.json({enabled:false});
 const rows=await prisma.order.findMany({where:{status:"PENDING",orderNumber:{startsWith:"AVX-C-"},createdAt:{gte:new Date(Date.now()-7*86400000),lte:new Date(Date.now()-120000)}},select:{id:true},orderBy:{updatedAt:"asc"},take:3});
 const results:Record<string,number>={};const started=Date.now();
 for(const row of rows){if(Date.now()-started>30000)break;let status:string;try{status=await reconcileCreemOrder(row.id);}catch{status="ERROR";}
 results[status]=(results[status]||0)+1;
 await prisma.order.updateMany({where:{id:row.id,status:"PENDING"},data:{updatedAt:new Date()}});
 }
 return NextResponse.json({enabled:true,results});
}
