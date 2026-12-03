import {licensedBot} from "@/lib/licensed-bot";
import {maintenanceState} from "@/lib/maintenance";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Authorize a guild using the authenticated user's actual Discord membership or bot ownership. */
export async function authorizeGuild(guildId: string) {
 const user = await getCurrentUser();
 if (!user) return { ok: false as const, status: 401, error: "Inicia sesión" };
 if((await maintenanceState()).mode!=="OFF")return {ok:false as const,status:503,error:"Panel en mantenimiento"};
 if (user.role === "ADMIN") {
  const guild = await prisma.guild.findUnique({ where: { id: guildId }, select: { id: true } });
  return guild ? { ok: true as const, user } : { ok: false as const, status: 404, error: "Servidor no encontrado" };
 }
 const managedBot = await licensedBot(guildId,user.id);
 if (!managedBot) return { ok: false as const, status: 403, error: "No tienes acceso a este servidor" };
 const guild = await prisma.guild.findUnique({where:{id:guildId},select:{id:true}});
 if(!guild)return {ok:false as const,status:404,error:"Servidor no encontrado"};
 return { ok: true as const, user };
}
