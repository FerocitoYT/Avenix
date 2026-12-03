import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {defaultDocs,DocArticle} from "@/lib/bot-docs";
export const dynamic="force-dynamic";
export async function GET(){try{const row=await prisma.botDocumentation.findUnique({where:{id:"bot"}});const articles=row?row.articles as unknown as DocArticle[]:defaultDocs;return NextResponse.json({articles:articles.filter(a=>a.published).sort((a,b)=>a.position-b.position)},{headers:{"Cache-Control":"no-store"}});}catch{return NextResponse.json({error:"Documentación temporalmente no disponible"},{status:503});}}
