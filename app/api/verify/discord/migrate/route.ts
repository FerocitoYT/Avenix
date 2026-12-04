import {NextResponse} from "next/server";
import {activeMemberMigration} from "@/lib/member-migration";
import {signVerificationState,verificationRedirectUri} from "@/lib/verification-oauth";
import {randomBytes} from "node:crypto";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const id=new URL(req.url).searchParams.get("migrationId")||"";
 const migration=await activeMemberMigration(id).catch(()=>null);
 if(!migration)return NextResponse.json({error:"Migración no disponible"},{status:404});
 const nonce=randomBytes(24).toString("hex");
 const state=signVerificationState({guildId:migration.data.targetId,mode:"OAUTH",nonce,exp:Date.now()+600000,migrationId:id});
 const url=new URL("https://discord.com/oauth2/authorize");
 url.searchParams.set("client_id",migration.data.applicationId);url.searchParams.set("redirect_uri",verificationRedirectUri());url.searchParams.set("response_type","code");url.searchParams.set("scope","identify guilds.join");url.searchParams.set("state",state);url.searchParams.set("prompt","consent");
 const response=NextResponse.redirect(url);response.cookies.set("axyon_migration_nonce",nonce,{httpOnly:true,secure:true,sameSite:"lax",maxAge:600,path:"/api/verify/discord/callback"});return response;
}
