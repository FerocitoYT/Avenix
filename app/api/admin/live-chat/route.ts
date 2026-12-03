import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const dynamic="force-dynamic";
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
async function authorized(){try{const u=await requireAdmin();return !!(await prisma.user.findFirst({where:{id:u.id,role:"ADMIN",isActive:true},select:{id:true}}));}catch{return false;}}
export async function GET(req:NextRequest){
 if(!await authorized())return fail(403,"Acceso denegado");
 try{
 const id=req.nextUrl.searchParams.get("id");
 if(id){const chat=await prisma.liveChat.findUnique({where:{id},select:{id:true,closed:true,messages:{orderBy:{createdAt:"desc"},take:200}}});return NextResponse.json({chat});}
 const chats=await prisma.liveChat.findMany({orderBy:{updatedAt:"desc"},take:100,select:{id:true,closed:true,updatedAt:true,messages:{orderBy:{createdAt:"desc"},take:1}}});
 return NextResponse.json({chats});
 }catch{return fail(503,"Chat no disponible");}
}
export async function POST(req:NextRequest){
 if(!await authorized())return fail(403,"Acceso denegado");
 if(req.headers.get("origin")!==req.nextUrl.origin&&req.headers.get("origin")!==process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/,""))return fail(403,"Origen no permitido");
 try{
 const {id,body,closed}=await req.json();
 if(typeof id!=="string")return fail(400,"Conversación inválida");
 if(typeof closed==="boolean"){await prisma.liveChat.update({where:{id},data:{closed}});return NextResponse.json({ok:true});}
 if(typeof body!=="string"||!body.trim()||body.length>2000)return fail(400,"Mensaje inválido");
 const chat=await prisma.liveChat.findUnique({where:{id}});
 if(!chat||chat.closed)return fail(409,"Conversación cerrada o inexistente");
 await prisma.liveChat.update({where:{id},data:{updatedAt:new Date(),messages:{create:{body:body.trim(),staff:true}}}});
 return NextResponse.json({ok:true});
 }catch{return fail(503,"No se pudo guardar");}
}
