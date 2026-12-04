import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {inspectCreemProduct,creemMode,creemLiveReady,premiumCreemReady} from "@/lib/creem";
export const dynamic="force-dynamic";
export async function GET(){
 const u=await getCurrentUser();if(u?.role!=="ADMIN")return NextResponse.json({error:"AUTH"},{status:403});
 const plans=["price-bot-monthly","price-bot-annual","price-axyon-premium-monthly"];
 const products=await Promise.all(plans.map(async plan=>({plan,...await inspectCreemProduct(plan)})));
 return NextResponse.json({mode:creemMode(),checkoutEnabled:creemLiveReady(),premiumEnabled:premiumCreemReady(),webhookSecretConfigured:!!process.env.CREEM_WEBHOOK_SECRET,products},{headers:{"Cache-Control":"no-store"}});
}
