import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {NextResponse} from "next/server";
import {z} from "zod";
export const dynamic="force-dynamic";
type C={params:{id:string}};
const schema=z.object({id:z.string().cuid().optional(),name:z.string().trim().min(1).max(100),description:z.string().max(400),price:z.number().int().min(1).max(100000000),stock:z.number().int().min(-1).max(100000)});
export async function GET(_req:Request,{params}:C){
 const a=await authorizeGuild(params.id,"economy");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});
 const [items,accounts,totals]=await Promise.all([prisma.economyItem.findMany({where:{guildId:params.id},orderBy:{createdAt:"desc"},take:100}),prisma.economyUser.count({where:{guildId:params.id}}),prisma.economyUser.aggregate({where:{guildId:params.id},_sum:{walletBalance:true,bankBalance:true}})]);
 return NextResponse.json({items,accounts,wallet:totals._sum.walletBalance??0,bank:totals._sum.bankBalance??0},{headers:{"Cache-Control":"private, no-store"}});
}
export async function PUT(req:Request,{params}:C){
 const a=await authorizeGuild(params.id,"economy");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});
 if(![new URL(req.url).origin,"https://axyon.es","https://www.axyon.es"].includes(req.headers.get("origin")||""))return NextResponse.json({error:"Origen no permitido"},{status:403});
 const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)return NextResponse.json({error:"Artículo inválido"},{status:400});
 const {id,...data}=p.data;
 if(id){const result=await prisma.economyItem.updateMany({where:{id,guildId:params.id,roleRewardId:null},data});if(!result.count)return NextResponse.json({error:"Artículo no editable"},{status:404});}
 else{if(await prisma.economyItem.count({where:{guildId:params.id}})>=100)return NextResponse.json({error:"Máximo 100 artículos"},{status:409});await prisma.economyItem.create({data:{...data,guildId:params.id}});}
 return NextResponse.json({success:true});
}
