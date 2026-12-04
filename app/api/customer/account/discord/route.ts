import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {accountLinkContext} from "@/lib/discord-account-link";
import {signVerificationState,verificationRedirectUri} from "@/lib/verification-oauth";
import {randomBytes} from "node:crypto";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const origin=new URL(req.url).origin;
 const redirectUri=verificationRedirectUri();
 const redirectOrigin=new URL(redirectUri).origin;
 // Start on the callback host so session and nonce cookies are not lost across domains.
 if(origin!==redirectOrigin)return NextResponse.redirect(new URL("/dashboard/cuenta?discordLink=host",redirectOrigin));
 const session=await getCurrentUser();
 const user=session?await prisma.user.findFirst({where:{id:session.id,isActive:true},select:{id:true}}):null;
 if(!user)return NextResponse.redirect(new URL("/dashboard/cuenta?discordLink=session",origin));
 const official=!!process.env.AXYON_OFFICIAL_OAUTH_CLIENT_SECRET;
 const botId=new URL(req.url).searchParams.get("botId")||undefined;
 const ctx=official?null:await accountLinkContext(botId);
 if(!official&&!ctx)return NextResponse.redirect(new URL("/dashboard/cuenta?discordLink=unavailable",origin));
 const nonce=randomBytes(24).toString("hex");
 const state=signVerificationState({guildId:official?"account":ctx!.bot.guildId!,mode:"OAUTH",nonce,exp:Date.now()+600000,accountLink:{userId:user.id,botId:official?"official":ctx!.bot.id,official,redirectUri}});
 const url=new URL("https://discord.com/oauth2/authorize");url.searchParams.set("client_id",official?"1574356743125729351":ctx!.bot.botClientId!);url.searchParams.set("redirect_uri",redirectUri);url.searchParams.set("response_type","code");url.searchParams.set("scope","identify");url.searchParams.set("state",state);url.searchParams.set("prompt","consent");
 const res=NextResponse.redirect(url);res.cookies.set("axyon_account_link",nonce,{httpOnly:true,secure:true,sameSite:"lax",maxAge:600,path:"/api/verify/discord/callback"});return res;
}
