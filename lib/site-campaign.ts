import {z} from "zod";
export const campaignKey="site:entry-campaign";
export const campaignCategory="SITE_CAMPAIGN";
const internalLink=z.string().max(500).refine(v=>{
 if(v==="")return true;
 if(!v.startsWith("/")||v.startsWith("//")||/[\\\u0000-\u0020]/.test(v))return false;
 try{const u=new URL(v,"https://www.axyon.es");return u.origin==="https://www.axyon.es"&&!/^\/(api|admin|auth)(\/|$)/i.test(u.pathname);}catch{return false;}
},"Usa un enlace interno válido");
export const campaignSchema=z.object({
 enabled:z.boolean(),kind:z.enum(["NEWS","MARKETING","PROMOTION"]),
 titleEs:z.string().trim().min(1).max(100),titleEn:z.string().trim().min(1).max(100),
 bodyEs:z.string().trim().min(1).max(700),bodyEn:z.string().trim().min(1).max(700),
 ctaEs:z.string().trim().max(60),ctaEn:z.string().trim().max(60),href:internalLink,
 startsAt:z.number().int().min(0).nullable(),endsAt:z.number().int().min(0).nullable(),
}).strict().refine(v=>v.startsAt===null||v.endsAt===null||v.endsAt>v.startsAt,"Fechas incorrectas").refine(v=>!v.href||!!v.ctaEs&&!!v.ctaEn,"Faltan textos del botón");
export type CampaignInput=z.infer<typeof campaignSchema>;
export type SiteCampaign=CampaignInput&{id:string;updatedAt:number};
export const defaultCampaign:CampaignInput={enabled:false,kind:"NEWS",titleEs:"Novedades de Axyon",titleEn:"What's new at Axyon",bodyEs:"Descubre Axyon Premium desde 2,40 € al mes y las novedades de Axyon Control.",bodyEn:"Discover Axyon Premium from €2.40 per month and what's new in Axyon Control.",ctaEs:"Ver planes",ctaEn:"View plans",href:"/#tarifas",startsAt:null,endsAt:null};
export function parseCampaign(raw:string):SiteCampaign|null{try{const {id,updatedAt,...input}=JSON.parse(raw);const p=campaignSchema.safeParse(input);return p.success&&typeof id==="string"&&/^[a-f0-9-]{36}$/.test(id)&&Number.isFinite(updatedAt)?{...p.data,id,updatedAt}:null;}catch{return null;}}
export const campaignActive=(c:SiteCampaign,now=Date.now())=>c.enabled&&(c.startsAt===null||c.startsAt<=now)&&(c.endsAt===null||c.endsAt>now);
