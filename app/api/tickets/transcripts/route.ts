import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {timingSafeEqual} from "node:crypto";
import {z} from "zod";
import {ticketReference} from "@/lib/ticket-reference";
export const dynamic="force-dynamic";
const schema=z.object({ticketId:z.string().min(1).max(100),guildId:z.string().regex(/^\d{17,22}$/),channelId:z.string().regex(/^\d{17,22}$/),html:z.string().min(1).max(3000000)}).strict();
export async function POST(req:Request){try{
 const secret=process.env.TICKET_TRANSCRIPT_SECRET||"";const provided=req.headers.get("authorization")||"";
 const expected=Buffer.from("Bearer "+secret),actual=Buffer.from(provided);
 if(secret.length<32||expected.length!==actual.length||!timingSafeEqual(expected,actual))return NextResponse.json({error:"Unauthorized"},{status:401});
 const raw=await req.text();if(Buffer.byteLength(raw)>4000000)return NextResponse.json({error:"Transcript too large"},{status:413});
 const p=schema.safeParse(JSON.parse(raw));if(!p.success)return NextResponse.json({error:"Invalid transcript"},{status:400});
 const d=p.data;const ticket=await prisma.ticket.findFirst({where:{id:d.ticketId,guildId:d.guildId,channelId:d.channelId},select:{id:true,status:true}});
 if(!ticket)return NextResponse.json({error:"Ticket not found"},{status:404});
 // An aborted closing attempt may have saved an incomplete snapshot. Refresh only
 // while the ticket is active; a finalized transcript is immutable.
 const saved=await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "Ticket" WHERE id = ${ticket.id} FOR UPDATE`;
  const current=await tx.ticket.findUnique({where:{id:ticket.id},select:{status:true}});
  if(!current)return null;
  if(current.status==="CLOSED"||current.status==="DELETED")return tx.ticketTranscript.findUnique({where:{ticketId:ticket.id}});
  return tx.ticketTranscript.upsert({where:{ticketId:ticket.id},create:{ticketId:ticket.id,htmlContent:d.html,fileSize:Buffer.byteLength(d.html)},update:{htmlContent:d.html,fileSize:Buffer.byteLength(d.html)}});
 });
 if(!saved)return NextResponse.json({error:"Finalized ticket without transcript"},{status:409});
 return NextResponse.json({success:true,reference:ticketReference(ticket.id),url:"https://www.axyon.es/api/tickets/transcripts/"+ticketReference(ticket.id)});
 }catch{return NextResponse.json({error:"Could not save transcript"},{status:500});}}
