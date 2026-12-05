export const turnstileEnabled=()=>process.env.NEXT_PUBLIC_AXYON_TURNSTILE_ENABLED==="true";
export async function verifyTurnstile(token:string|undefined,action:string){
 if(!turnstileEnabled())return true;
 const secret=process.env.TURNSTILE_SECRET_KEY;if(!secret||!token||token.length>2048)return false;
 try{const r=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret,response:token}),signal:AbortSignal.timeout(6000),cache:"no-store"});
 if(!r.ok)return false;const d=await r.json();return d.success===true&&d.action===action&&["www.axyon.es","axyon.es"].includes(d.hostname);
 }catch{return false;}
}
