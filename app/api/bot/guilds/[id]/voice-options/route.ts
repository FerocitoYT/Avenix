import {authorizeGuild} from "@/lib/bot-access";
import {licensedBot} from "@/lib/licensed-bot";
import {decryptSecret} from "@/lib/crypto";
import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:{id:string}}){
 const a=await authorizeGuild(params.id,"voice");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});
 try{const bot=await licensedBot(params.id,a.user.id);if(!bot)return NextResponse.json({error:"Bot no disponible"},{status:403});
 const token=bot.botClientId==="1574356743125729351"&&!bot.configuration?.tokenSecretRef?process.env.AXYON_OFFICIAL_BOT_TOKEN:bot.configuration?.tokenSecretRef?decryptSecret(bot.configuration.tokenSecretRef):undefined;
 if(!token)return NextResponse.json({error:"Credenciales del bot no disponibles"},{status:503});
 const get=async(path:string)=>{const r=await fetch("https://discord.com/api/v10/guilds/"+params.id+path,{headers:{Authorization:"Bot "+token},cache:"no-store",signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error("Discord: "+r.status);return r.json();};
 const [channels,roles]=await Promise.all([get("/channels"),get("/roles")]);
 return NextResponse.json({channels:channels.filter((c:{type:number})=>[2,4].includes(c.type)).map((c:{id:string;name:string;type:number;parent_id?:string|null})=>({id:c.id,name:c.name,type:c.type,parentId:c.parent_id??null})),roles:roles.map((r:{id:string;name:string})=>({id:r.id,name:r.name}))});
 }catch{return NextResponse.json({error:"No se pudieron consultar los canales y roles del bot"},{status:502});}
}
