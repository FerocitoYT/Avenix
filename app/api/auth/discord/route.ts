import {NextResponse} from "next/server";
import {randomBytes} from "node:crypto";
import {signVerificationState} from "@/lib/verification-oauth";
export const dynamic="force-dynamic";
const origin="https://www.axyon.es";
const callback=origin+"/api/auth/discord/callback";
export async function GET(req:Request){
 if(new URL(req.url).origin!==origin)return NextResponse.redirect(origin+"/api/auth/discord");
 if(!process.env.AXYON_OFFICIAL_OAUTH_CLIENT_SECRET||!(process.env.AUTH_SECRET||process.env.NEXTAUTH_SECRET||process.env.ENCRYPTION_MASTER_KEY))return NextResponse.redirect(origin+"/auth/login?discordLogin=unavailable");
 const nonce=randomBytes(32).toString("hex");
 const state=signVerificationState({guildId:"discord-login",nonce,exp:Date.now()+600000,mode:"OAUTH"});
 const url=new URL("https://discord.com/oauth2/authorize");
 url.search=new URLSearchParams({client_id:"1574356743125729351",response_type:"code",redirect_uri:callback,scope:"identify",state}).toString();
 const res=NextResponse.redirect(url);
 res.cookies.set("axyon_discord_login",nonce,{httpOnly:true,secure:true,sameSite:"lax",maxAge:600,path:"/api/auth/discord/callback"});
 res.headers.set("Cache-Control","no-store");return res;
}
