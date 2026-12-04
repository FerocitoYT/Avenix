import {NextResponse} from "next/server";
import {creemLiveReady,creemMode,creemProduct,premiumCreemReady} from "@/lib/creem";
export const dynamic="force-dynamic";
export async function GET(){
 const ready=creemLiveReady();
 return NextResponse.json({creem:{configured:process.env.CREEM_ENABLED==="true"&&creemMode()==="live",ready,monthly:ready&&!!creemProduct("price-bot-monthly"),annual:ready&&!!creemProduct("price-bot-annual"),premium:premiumCreemReady()}},{headers:{"Cache-Control":"no-store"}});
}
