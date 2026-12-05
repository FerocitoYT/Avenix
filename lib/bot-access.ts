import {parseSharedGrant,grantActive,permits,sharedGrantKey} from "@/lib/shared-plan";
import {licensedBot} from "@/lib/licensed-bot";
import {maintenanceState} from "@/lib/maintenance";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Authorize a guild using the authenticated user's actual Discord membership or bot ownership. */
export async function authorizeGuild(guildId: string, module?: string) {
 const user = await getCurrentUser();
 if (!user) return { ok: false as const, status: 401, error: "Inicia sesión" };
 if((await maintenanceState()).mode!=="OFF")return {ok:false as const,status:503,error:"Panel en mantenimiento"};
 const row=await prisma.setting.findUnique({where:{key:sharedGrantKey(guildId)}});
 if(row){
  const grant=row.category==="BOT_SHARED_GRANT"&&!row.isPublic?parseSharedGrant(row.value):null;
  if(!grant||grant.guildId!==guildId||!grantActive(grant)||grant.userId!==user.id)return {ok:false as const,status:403,error:"Licencia compartida no autorizada"};
  if(!module||!permits(grant,module))return {ok:false as const,status:403,error:"Este módulo no está habilitado para tu licencia"};
  const account=await prisma.user.findFirst({where:{id:user.id,isActive:true},select:{id:true}});
  const instance=await prisma.botInstance.findFirst({where:{id:grant.botId,guildId,botClientId:grant.applicationId,service:{userId:user.id,status:"ACTIVE"}},select:{id:true}});
  if(!account||!instance||!await licensedBot(guildId,user.id))return {ok:false as const,status:403,error:"Instancia compartida no disponible"};
  return {ok:true as const,user,sharedPlan:grant.plan};
 }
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
