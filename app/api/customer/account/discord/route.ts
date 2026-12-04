import {NextResponse} from "next/server";
import {accountLinkContext} from "@/lib/discord-account-link";
import {signVerificationState,verificationRedirectUri} from "@/lib/verification-oauth";
import {randomBytes} from "node:crypto";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const botId=new URL(req.url).searchParams.get("botId")||undefined;
 const ctx=await accountLinkContext(botId);
 if(!ctx)return NextResponse.redirect(new URL("/dashboard/cuenta?discordLink=unavailable",req.url));
 const nonce=randomBytes(24).toString("hex");
 const state=signVerificationState({guildId:ctx.bot.guildId!,mode:"OAUTH",nonce,exp:Date.now()+600000,accountLink:{userId:ctx.user.id,botId:ctx.bot.id}});
 const url=new URL("https://discord.com/oauth2/authorize");url.searchParams.set("client_id",ctx.bot.botClientId!);url.searchParams.set("redirect_uri",verificationRedirectUri());url.searchParams.set("response_type","code");url.searchParams.set("scope","identify");url.searchParams.set("state",state);url.searchParams.set("prompt","consent");
 const res=NextResponse.redirect(url);res.cookies.set("axyon_account_link",nonce,{httpOnly:true,secure:true,sameSite:"lax",maxAge:600,path:"/api/verify/discord/callback"});return res;
}
