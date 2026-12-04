import {sharedGrantKey,parseSharedGrant,grantActive} from "@/lib/shared-plan";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { decryptSecret,encryptSecret } from "@/lib/crypto";
import { captchaAnswerHash,verificationRedirectUri,verifyVerificationState } from "@/lib/verification-oauth";
import crypto from "crypto";
import {activeMemberMigration} from "@/lib/member-migration";
import {cookies} from "next/headers";
import {getCurrentUser} from "@/lib/auth";
import {accountLinkContext} from "@/lib/discord-account-link";

export const dynamic="force-dynamic";
export async function GET(req:Request){
  const url=new URL(req.url);const code=url.searchParams.get("code");const state=url.searchParams.get("state");
  const parsed=state?verifyVerificationState(state):null;
  const fail=(message:string)=>NextResponse.redirect(new URL(`/verify/discord?status=error&message=${encodeURIComponent(message)}`,url.origin));
  if(parsed?.accountLink&&!code)return NextResponse.redirect(new URL("/dashboard/cuenta?discordLink=denied",url.origin));
  if(!code||!parsed)return fail("Solicitud de verificación inválida o caducada");
  if(parsed.accountLink){
    const redirect=(status:string)=>{const res=NextResponse.redirect(new URL("/dashboard/cuenta?discordLink="+status,url.origin));res.cookies.set("axyon_account_link","",{maxAge:0,path:"/api/verify/discord/callback"});return res;};
    try{
      if(cookies().get("axyon_account_link")?.value!==parsed.nonce)return redirect("session");
      const session=await getCurrentUser();
      const user=session?await prisma.user.findFirst({where:{id:session.id,isActive:true},select:{id:true,discordId:true}}):null;
      if(!user||user.id!==parsed.accountLink.userId)return redirect("session");
      const official=parsed.accountLink.official===true;
      const ctx=official?null:await accountLinkContext(parsed.accountLink.botId);
      if(!official&&(!ctx||ctx.user.id!==user.id||ctx.bot.guildId!==parsed.guildId))return redirect("unavailable");
      const clientId=official?"1574356743125729351":ctx!.bot.botClientId!;
      let clientSecret:string;try{clientSecret=official?process.env.AXYON_OFFICIAL_OAUTH_CLIENT_SECRET||"":decryptSecret(ctx!.bot.configuration!.oauthClientSecretRef!);}catch{return redirect("credentials");}
      if(!clientSecret)return redirect("credentials");
      const redirectUri=verificationRedirectUri();if(parsed.accountLink.redirectUri&&parsed.accountLink.redirectUri!==redirectUri)return redirect("host");
      const tokenRes=await fetch("https://discord.com/api/v10/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:"authorization_code",code,redirect_uri:redirectUri}),signal:AbortSignal.timeout(10000),cache:"no-store"});
      if(!tokenRes.ok){const detail=await tokenRes.json().catch(()=>({}));return redirect(detail.error==="invalid_client"?"credentials":detail.error==="invalid_grant"?"grant":"discord");}const token=await tokenRes.json();if(!token.access_token)return redirect("discord");
      const meRes=await fetch("https://discord.com/api/v10/users/@me",{headers:{Authorization:"Bearer "+token.access_token},signal:AbortSignal.timeout(10000),cache:"no-store"});
      if(!meRes.ok)return redirect("error");const me=await meRes.json();
      if(typeof me.id!=="string"||!/^\d{17,22}$/.test(me.id)||me.bot)return redirect("error");
      if(user.discordId&&user.discordId!==me.id)return redirect("conflict");
      const result=await prisma.user.updateMany({where:{id:user.id,isActive:true,OR:[{discordId:null},{discordId:me.id}]},data:{discordId:me.id,discordUsername:me.username}});
      return redirect(result.count===1?"success":"conflict");
    }catch(e){if(typeof e==="object"&&e!==null&&"code" in e&&e.code==="P2002")return redirect("conflict");return redirect("error");}
  }
  const sharedRow=await prisma.setting.findUnique({where:{key:sharedGrantKey(parsed.guildId)}});
  if(sharedRow){const grant=parseSharedGrant(sharedRow.value);if(sharedRow.isPublic||sharedRow.category!=="BOT_SHARED_GRANT"||!grant||grant.guildId!==parsed.guildId||grant.plan!=="PREMIUM"||!grantActive(grant))return fail("Verificación OAuth no disponible para esta licencia");}
  const migration=parsed.migrationId?await activeMemberMigration(parsed.migrationId).catch(()=>null):null;
  if(parsed.migrationId&&(!migration||migration.data.targetId!==parsed.guildId||cookies().get("axyon_migration_nonce")?.value!==parsed.nonce))return fail("La autorización de migración ha caducado. Abre de nuevo el enlace.");
  const instance=migration?.instance||await prisma.botInstance.findFirst({where:{guildId:parsed.guildId},include:{configuration:true}});
  const config=await prisma.verificationConfig.findUnique({where:{guildId:parsed.guildId}});
  if(!instance?.botClientId||!instance.configuration?.oauthClientSecretRef||!instance.configuration?.tokenSecretRef||(!migration&&(!config?.enabled||config.mode!==parsed.mode)))return fail("Verificación no disponible");
  try{
    const clientSecret=decryptSecret(instance.configuration.oauthClientSecretRef);
    const form=new URLSearchParams({client_id:instance.botClientId,client_secret:clientSecret,grant_type:"authorization_code",code,redirect_uri:verificationRedirectUri()});
    const tokenRes=await fetch("https://discord.com/api/v10/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form,cache:"no-store"});
    const token:any=await tokenRes.json();if(!tokenRes.ok||!token.access_token)throw new Error("Discord no concedió la autorización");
    const meRes=await fetch("https://discord.com/api/v10/users/@me",{headers:{Authorization:`Bearer ${token.access_token}`},cache:"no-store"});
    const me:any=await meRes.json();if(!meRes.ok||!me.id)throw new Error("No se pudo identificar la cuenta de Discord");

    if(parsed.mode==="CAPTCHA"){
      const a=Math.floor(Math.random()*8)+2,b=Math.floor(Math.random()*8)+2;
      const sessionToken=crypto.randomBytes(24).toString("hex");
      await prisma.verificationCaptchaSession.create({data:{
        token:sessionToken,guildId:parsed.guildId,discordUserId:me.id,discordUsername:me.global_name||me.username,discordAvatar:me.avatar||null,
        question:`¿Cuánto es ${a} + ${b}?`,answerHash:captchaAnswerHash(sessionToken,String(a+b)),expiresAt:new Date(Date.now()+10*60*1000)
      }});
      return NextResponse.redirect(new URL(`/verify/captcha?token=${sessionToken}`,url.origin));
    }

    const scopes=String(token.scope||"").split(/\s+/).filter(Boolean);
    if(!scopes.includes("guilds.join")||!token.refresh_token)throw new Error("Falta el permiso guilds.join");
    const botToken=decryptSecret(instance.configuration.tokenSecretRef);
    if(migration){
      const existing=await prisma.verificationRecord.findUnique({where:{guildId_discordUserId:{guildId:migration.data.sourceId,discordUserId:me.id}},select:{id:true}});
      if(!existing){const member=await fetch("https://discord.com/api/v10/guilds/"+migration.data.sourceId+"/members/"+me.id,{headers:{Authorization:"Bot "+botToken},cache:"no-store",signal:AbortSignal.timeout(8000)});if(!member.ok)throw Error("No consta que seas miembro del servidor de origen.");}
      if(!await activeMemberMigration(migration.data.id))throw Error("La licencia ya no permite esta migración.");
    }
    const join=await fetch(`https://discord.com/api/v10/guilds/${parsed.guildId}/members/${me.id}`,{method:"PUT",headers:{Authorization:`Bot ${botToken}`,"Content-Type":"application/json"},body:JSON.stringify({access_token:token.access_token})});
    if(!join.ok&&join.status!==204)throw new Error("No se pudo confirmar la membresía en el servidor");
    if(!migration&&config?.verifiedRoleId){
      const role=await fetch(`https://discord.com/api/v10/guilds/${parsed.guildId}/members/${me.id}/roles/${config.verifiedRoleId}`,{method:"PUT",headers:{Authorization:`Bot ${botToken}`}});
      if(!role.ok&&role.status!==204)throw new Error("Autorizado, pero el bot no pudo asignar el rol verificado");
    }
    await prisma.verificationRecord.upsert({
      where:{guildId_discordUserId:{guildId:parsed.guildId,discordUserId:me.id}},
      create:{guildId:parsed.guildId,discordUserId:me.id,discordUsername:me.global_name||me.username,discordAvatar:me.avatar||null,method:"OAUTH",accessTokenEncrypted:encryptSecret(token.access_token),refreshTokenEncrypted:encryptSecret(token.refresh_token),tokenExpiresAt:new Date(Date.now()+Number(token.expires_in||604800)*1000),scopes,revokedAt:null,lastUsedAt:new Date()},
      update:{discordUsername:me.global_name||me.username,discordAvatar:me.avatar||null,method:"OAUTH",accessTokenEncrypted:encryptSecret(token.access_token),refreshTokenEncrypted:encryptSecret(token.refresh_token),tokenExpiresAt:new Date(Date.now()+Number(token.expires_in||604800)*1000),scopes,revokedAt:null,lastUsedAt:new Date(),verifiedAt:new Date()},
    });
    if(migration){const key="backup:member-joined:"+migration.data.id+":"+me.id;await prisma.setting.upsert({where:{key},create:{key,category:"BOT_MEMBER_MIGRATION_RECEIPT",isPublic:false,value:JSON.stringify({joinedAt:Date.now()})},update:{value:JSON.stringify({joinedAt:Date.now()})}});}
    const response=NextResponse.redirect(new URL("/verify/discord?status=success",url.origin));if(migration)response.cookies.set("axyon_migration_nonce","",{maxAge:0,path:"/api/verify/discord/callback"});return response;
  }catch(error){console.error("[Verification]",error);return fail(error instanceof Error?error.message:"No se pudo completar la verificación")}
}
