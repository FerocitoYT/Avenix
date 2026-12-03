import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
const cookie = "axyon_live_chat";
const hash = (v:string) => createHash("sha256").update(v).digest("hex");
const select = {id:true,closed:true,messages:{orderBy:{createdAt:"desc" as const},take:200,select:{id:true,staff:true,body:true,createdAt:true}}};
const fail = (status:number,error:string)=>NextResponse.json({error},{status});
export async function GET(req:NextRequest){
 try {
 const token=req.cookies.get(cookie)?.value;
 const chat=token?await prisma.liveChat.findUnique({where:{tokenHash:hash(token)},select}):null;
 return NextResponse.json({chat},{headers:{"Cache-Control":"no-store"}});
 }catch{return fail(503,"Chat no disponible temporalmente");}
}
export async function POST(req:NextRequest){
 try{
 if(req.headers.get("origin")!==req.nextUrl.origin && req.headers.get("origin")!==process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/,""))return fail(403,"Origen no permitido");
 const data=await req.json();const body=typeof data.body==="string"?data.body.trim():"";
 if(!body||body.length>2000)return fail(400,"Escribe entre 1 y 2000 caracteres");
 let token=req.cookies.get(cookie)?.value;
 let chat=token?await prisma.liveChat.findUnique({where:{tokenHash:hash(token)}}):null;
 if(chat?.closed)return fail(409,"Conversación cerrada");
 if(chat){
 const recent=await prisma.liveChatMessage.count({where:{chatId:chat.id,staff:false,createdAt:{gte:new Date(Date.now()-60000)}}});
 if(recent>=10)return fail(429,"Espera un momento antes de enviar más mensajes");
 }else{
 token=randomBytes(32).toString("hex");
 chat=await prisma.liveChat.create({data:{tokenHash:hash(token)}});
 }
 await prisma.liveChat.update({where:{id:chat.id},data:{updatedAt:new Date(),messages:{create:{body}}}});
 const result=await prisma.liveChat.findUnique({where:{id:chat.id},select});
 const res=NextResponse.json({chat:result});
 res.cookies.set(cookie,token!,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:86400*30});
 return res;
 }catch{return fail(503,"No se pudo enviar el mensaje");}
}
