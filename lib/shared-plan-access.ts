import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
import {maintenanceState} from "@/lib/maintenance";
import {parseSharedGrant,grantActive,permits,sharedGrantKey} from "@/lib/shared-plan";
export async function authorizeSharedModule(guildId:string,module:string){
 const user=await getCurrentUser();
 if(!user)return {ok:false as const,status:401,error:"Inicia sesión"};
 if((await maintenanceState()).mode!=="OFF")return {ok:false as const,status:503,error:"Panel en mantenimiento"};
 const row=await prisma.setting.findUnique({where:{key:sharedGrantKey(guildId)}});
 const grant=row&&row.category==="BOT_SHARED_GRANT"&&!row.isPublic?parseSharedGrant(row.value):null;
 if(!grant||grant.guildId!==guildId||grant.userId!==user.id||!grantActive(grant))return {ok:false as const,status:403,error:"No tienes una licencia compartida activa"};
 if(!permits(grant,module))return {ok:false as const,status:403,error:"Este módulo requiere Axyon Premium"};
 const account=await prisma.user.findFirst({where:{id:user.id,isActive:true},select:{id:true}});
 if(!account)return {ok:false as const,status:403,error:"Cuenta no activa"};
 return {ok:true as const,user,grant};
}
