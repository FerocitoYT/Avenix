import {NextRequest,NextResponse} from "next/server";
export function middleware(req:NextRequest){
 const path=req.nextUrl.pathname;
 if(!["GET","HEAD","OPTIONS"].includes(req.method)&&!/^\/api\/(webhooks\/|stripe\/webhook$|cron\/)/.test(path)){
 const origin=req.headers.get("origin"),site=req.headers.get("sec-fetch-site");
 const allowed=["https://www.axyon.es","https://axyon.es",...(process.env.NODE_ENV==="development"?["http://localhost:3000"]:[])];
 if((origin&&!allowed.includes(origin))||site==="cross-site")return NextResponse.json({error:"ORIGIN"},{status:403});
 if(req.cookies.has("avenix_session_token")&&!origin&&site!=="same-origin")return NextResponse.json({error:"ORIGIN_REQUIRED"},{status:403});
 }
 return NextResponse.next();
}
export const config={matcher:"/api/:path*"};
