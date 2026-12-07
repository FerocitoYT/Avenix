import {NextResponse} from "next/server";
import {cookies} from "next/headers";
import {prisma} from "@/lib/prisma";
import {sessionVersion} from "@/lib/session-state";
import {totpEnabled} from "@/lib/totp";
import {signToken,type SessionUser} from "@/lib/auth";
import {verifyVerificationState} from "@/lib/verification-oauth";
export const dynamic="force-dynamic";
const origin="https://www.axyon.es";
const callback=origin+"/api/auth/discord/callback";
export async function GET(req:Request){
 const url=new URL(req.url);
 const redirect=(path:string)=>{const res=NextResponse.redirect(origin+path);res.cookies.set("axyon_discord_login","",{httpOnly:true,secure:true,sameSite:"lax",maxAge:0,path:"/api/auth/discord/callback"});res.headers.set("Cache-Control","no-store");return res;};
 const fail=(status:string)=>redirect("/auth/login?discordLogin="+status);
 if(url.origin!==origin)return fail("expired");
 const state=verifyVerificationState(url.searchParams.get("state")||"");
 if(!state||state.guildId!=="discord-login"||state.mode!=="OAUTH"||state.accountLink||state.migrationId||!state.nonce||cookies().get("axyon_discord_login")?.value!==state.nonce)return fail("expired");
 if(url.searchParams.has("error"))return fail("denied");
 const code=url.searchParams.get("code"),secret=process.env.AXYON_OFFICIAL_OAUTH_CLIENT_SECRET;
 if(!code||!secret)return fail("unavailable");
 try{
 const tokenRes=await fetch("https://discord.com/api/v10/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:"1574356743125729351",client_secret:secret,grant_type:"authorization_code",code,redirect_uri:callback}),cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!tokenRes.ok)return fail("error");
 const token=await tokenRes.json();if(typeof token.access_token!=="string")return fail("error");
 const meRes=await fetch("https://discord.com/api/v10/users/@me",{headers:{Authorization:"Bearer "+token.access_token},cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!meRes.ok)return fail("error");
 const me=await meRes.json();if(typeof me.id!=="string"||!/^\d{17,22}$/.test(me.id)||me.bot)return fail("error");
 // Only a previously verified Discord ID can authenticate an existing account.
 const user=await prisma.user.findUnique({where:{discordId:me.id},select:{id:true,email:true,name:true,role:true,discordId:true,discordUsername:true,companyName:true,isActive:true}});
 if(!user?.isActive)return fail("unlinked");
 const authenticatedVersion=await sessionVersion(user.id);
 if(await totpEnabled(user.id))return fail("totp");
 if(user.role!=="CLIENT"&&process.env.AXYON_ADMIN_TOTP_REQUIRED==="true")return fail("totp");
 const session:SessionUser={id:user.id,email:user.email,name:user.name,role:user.role as SessionUser["role"],discordId:user.discordId,discordUsername:user.discordUsername,companyName:user.companyName};
 const fresh=await prisma.user.findUnique({where:{id:user.id},select:{discordId:true,isActive:true,role:true}});
 if(!fresh?.isActive||fresh.discordId!==me.id||fresh.role!==user.role||authenticatedVersion!==await sessionVersion(user.id))return fail("expired");
 const res=redirect(user.role==="ADMIN"?"/admin":"/dashboard");
 res.cookies.set("avenix_session_token",await signToken(session,authenticatedVersion),{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:604800});
 return res;
 }catch{return fail("error");}
}
