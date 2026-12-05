import {z} from "zod";
export const bannerKey="site:rotating-banners";
export const bannerCategory="SITE_BANNERS";
const href=z.string().max(500).refine(v=>{if(!v)return true;if(!v.startsWith("/")||v.startsWith("//")||/[\\\u0000-\u0020]/.test(v))return false;try{const u=new URL(v,"https://www.axyon.es");return u.origin==="https://www.axyon.es"&&!/^\/(api|admin|auth)(\/|$)/i.test(u.pathname);}catch{return false;}});
export const bannerSchema=z.object({id:z.string().uuid(),enabled:z.boolean(),placement:z.enum(["HOME","DASHBOARD","BOTH"]),kind:z.enum(["NEWS","MARKETING","PROMOTION","NOTICE"]),textEs:z.string().trim().min(1).max(180),textEn:z.string().trim().min(1).max(180),ctaEs:z.string().trim().max(40),ctaEn:z.string().trim().max(40),href,startsAt:z.number().int().nonnegative().nullable(),endsAt:z.number().int().nonnegative().nullable()}).strict().refine(v=>v.startsAt===null||v.endsAt===null||v.endsAt>v.startsAt,"Invalid schedule").refine(v=>!v.href||!!v.ctaEs&&!!v.ctaEn,"Missing button labels");
export const bannersSchema=z.object({enabled:z.boolean(),intervalSeconds:z.number().int().min(5).max(600),items:z.array(bannerSchema).max(30)}).strict().refine(v=>new Set(v.items.map(i=>i.id)).size===v.items.length,"Duplicate IDs");
export type Banner=z.infer<typeof bannerSchema>;
export type Banners=z.infer<typeof bannersSchema>;
export const defaultBanners:Banners={enabled:false,intervalSeconds:30,items:[]};
export function parseBanners(value:string):Banners|null{try{const p=bannersSchema.safeParse(JSON.parse(value));return p.success?p.data:null;}catch{return null;}}
export function activeBanners(config:Banners,placement:"HOME"|"DASHBOARD",now=Date.now()){return config.enabled?config.items.filter(i=>i.enabled&&(i.placement===placement||i.placement==="BOTH")&&(i.startsAt===null||i.startsAt<=now)&&(i.endsAt===null||i.endsAt>now)):[];}
