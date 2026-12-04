// Shared plan policy. Never derive entitlement from a display name or a browser parameter.
export const BETA_MODULES = ["tickets","welcome","moderation_basic","giveaways","polls","reviews","verification_reaction"] as const;
export type SharedPlan = "BETA" | "PREMIUM";
export type SharedGrant = {botId:string;userId:string;guildId:string;applicationId:string;plan:SharedPlan;status:"ACTIVE"|"SUSPENDED";expiresAt:number|null;test:boolean};
export function parseSharedGrant(value:string):SharedGrant|null{
 try{
 const v=JSON.parse(value);
 if(!v||typeof v.botId!=="string"||!v.botId||typeof v.userId!=="string"||!v.userId||!/^\d{17,22}$/.test(v.guildId)||!/^\d{17,22}$/.test(v.applicationId)||!["BETA","PREMIUM"].includes(v.plan)||!["ACTIVE","SUSPENDED"].includes(v.status)||typeof v.test!=="boolean")return null;
 if(v.plan==="BETA"?v.expiresAt!==null:(!Number.isFinite(v.expiresAt)||v.expiresAt<=0))return null;
 return v;
 }catch{return null;}
}
export function grantActive(v:SharedGrant,now=Date.now()){return v.status==="ACTIVE"&&(v.expiresAt===null||v.expiresAt>now);}
export function permits(v:SharedGrant,module:string){return grantActive(v)&&(module==="overview"||module==="general"||v.plan==="PREMIUM"||(BETA_MODULES as readonly string[]).includes(module));}
export const sharedGrantKey=(guildId:string)=>"axyon:shared:grant:"+guildId;
