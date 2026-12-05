import {z} from "zod";
import {revokeSessions} from "@/lib/session-state";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        discordUsername: true,
        companyName: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      clients: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        discordUsername: u.discordUsername || undefined,
        companyName: u.companyName || undefined,
        isActive: u.isActive,
        registeredAt: u.createdAt.toISOString(),
      })),
    });
  } catch (err: any) {
    if (err?.message === "UNAUTHORIZED" || err?.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Acceso no autorizado" }, { status: 403 });
    }
    console.error("Admin clients error:", err);
    return NextResponse.json({ error: "Error al cargar clientes" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const actor=await requireAdmin();
    const p=z.object({userId:z.string().min(1).max(100),role:z.enum(["CLIENT","EMPLOYEE","ADMIN"]).optional(),isActive:z.boolean().optional()}).strict().safeParse(await req.json());
    if(!p.success)return NextResponse.json({error:"Datos inválidos"},{status:400});
    const {userId,role,isActive}=p.data;
    if(userId===actor.id)return NextResponse.json({error:"No puedes modificar tus propios permisos"},{status:409});
    const updated=await prisma.$transaction(async tx=>{
      const target=await tx.user.findUnique({where:{id:userId},select:{role:true,isActive:true}});
      if(!target||target.role==="ADMIN"||role==="ADMIN")return null;
      const result=await tx.user.update({where:{id:userId},data:{role,isActive},select:{id:true,name:true,email:true,role:true,isActive:true}});
      if(target.role!==result.role||target.isActive!==result.isActive)await revokeSessions(tx,userId);
      await tx.auditLog.create({data:{userId:actor.id,action:"ACCOUNT_PERMISSIONS_UPDATED",entityType:"USER",entityId:userId,detailsJson:{previous:target,role:result.role,isActive:result.isActive}}});
      return result;
    });
    if(!updated)return NextResponse.json({error:"Operación administrativa restringida"},{status:403});
    return NextResponse.json({success:true,user:updated});
  } catch (err: any) {
    return NextResponse.json({ error: "Error al actualizar usuario" }, { status: 500 });
  }
}
