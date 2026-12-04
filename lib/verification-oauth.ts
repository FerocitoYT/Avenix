import crypto from "crypto";

const secret=()=>{const s=process.env.AUTH_SECRET||process.env.NEXTAUTH_SECRET||process.env.ENCRYPTION_MASTER_KEY||"";return s.trim().length>=32&&!/^(cambia-esto|change-me|placeholder)/i.test(s)?s:"";};
export function signVerificationState(payload:{guildId:string;nonce:string;exp:number;mode:"CAPTCHA"|"OAUTH";migrationId?:string;accountLink?:{userId:string;botId:string;official?:boolean;redirectUri?:string}}){
  if(!secret())throw Error("OAUTH_STATE_SECRET_NOT_CONFIGURED");
  const raw=Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig=crypto.createHmac("sha256",secret()).update(raw).digest("base64url");
  return `${raw}.${sig}`;
}
export function verifyVerificationState(state:string){
  if(state.length>8192||state.split(".").length!==2)return null;
  const [raw,sig]=state.split(".");
  if(!raw||!sig||!secret())return null;
  const expected=crypto.createHmac("sha256",secret()).update(raw).digest("base64url");
  if(sig.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))return null;
  try{
    const value=JSON.parse(Buffer.from(raw,"base64url").toString("utf8"));
    if(!value.guildId||!value.exp||Date.now()>value.exp||!["CAPTCHA","OAUTH"].includes(value.mode))return null;
    return value as {guildId:string;nonce:string;exp:number;mode:"CAPTCHA"|"OAUTH";migrationId?:string;accountLink?:{userId:string;botId:string;official?:boolean;redirectUri?:string}};
  }catch{return null}
}
export const verificationRedirectUri=()=>`${(process.env.AXYON_PUBLIC_URL||"https://www.axyon.es").replace(/\/+$/,"")}/api/verify/discord/callback`;
export function captchaAnswerHash(token:string,answer:string){
  if(!secret())throw Error("OAUTH_STATE_SECRET_NOT_CONFIGURED");
  return crypto.createHash("sha256").update(`${token}:${answer}:${secret()}`).digest("hex");
}
