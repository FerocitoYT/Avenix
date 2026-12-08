import { cookies } from "next/headers";
import {sessionVersion} from "./session-state";
import {randomUUID,createHash} from "node:crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { OFFICIAL_CATALOG } from "./catalog";

export type Role = "CLIENT" | "EMPLOYEE" | "ADMIN";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  discordId?: string | null;
  discordUsername?: string | null;
  companyName?: string | null;
}

function sessionSecret():string {
 const key=process.env.JWT_SECRET||process.env.AUTH_SECRET;
 if(!key||key.trim().length<32||/^(cambia-esto|change-me|placeholder)/i.test(key)||key==="avenix-secure-jwt-key-2026-production")throw Error("SESSION_SECRET_NOT_CONFIGURED");
 return key;
}
const COOKIE_NAME = "avenix_session_token";

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signToken(payload: SessionUser, authenticatedVersion?: string): Promise<string> {
  const version=authenticatedVersion ?? await sessionVersion(payload.id);
  return jwt.sign({id:payload.id,version,jti:randomUUID()}, sessionSecret(), {
    algorithm:"HS256",
    expiresIn: "7d",
  });
}

export function verifyToken(token: string): (SessionUser & {version?:string;jti?:string}) | null {
  try {
    const p=jwt.verify(token, sessionSecret(), {algorithms:["HS256"]});
    if(typeof p==="string" || typeof p.id!=="string" || !p.id || typeof p.version!=="string" || typeof p.jti!=="string" || !p.jti || typeof p.exp!=="number")return null;
    return p as SessionUser & {version:string;jti:string};
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  try {
    const cookieStore = cookies();
    cookieStore.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
  } catch (e) {
    // May happen in certain serverless environments where response cookies are used
    console.warn("Session cookie could not be set");
  }
}

export async function clearSessionCookie() {
  const cookieStore = cookies();
  const token=cookieStore.get(COOKIE_NAME)?.value;
  if(token){const p=verifyToken(token);if(p?.jti){const key="security:revoked:"+createHash("sha256").update(p.jti).digest("hex");await prisma.setting.upsert({where:{key},create:{key,category:"SESSION_REVOKED",isPublic:false,value:"1"},update:{}});}}
  cookieStore.delete(COOKIE_NAME);
}


export async function getCurrentUser(allowUnverified=false,allowStaffEnrollment=false): Promise<SessionUser | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = verifyToken(token);
    if (!payload?.id) return null;

    // Verify against DB if DB is accessible
    try {
      if(payload.version!==await sessionVersion(payload.id))return null;
      if(payload.jti&&await prisma.setting.findUnique({where:{key:"security:revoked:"+createHash("sha256").update(payload.jti).digest("hex")}}))return null;
      if(!allowUnverified){const state=await prisma.setting.findUnique({where:{key:"email:verify:"+payload.id}});if(state?.category==="EMAIL_VERIFY"&&!state.isPublic)return null;}
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          discordId: true,
          discordUsername: true,
          companyName: true,
          isActive: true,
        },
      });

      if (!user || !user.isActive) {
        return null;
      }

      if(user.role!=="CLIENT"&&process.env.AXYON_ADMIN_TOTP_REQUIRED==="true"&&!allowStaffEnrollment){const factor=await prisma.setting.findUnique({where:{key:"security:totp:"+user.id}});if(!factor||factor.category!=="TOTP_ACTIVE"||factor.isPublic)return null;}
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as Role,
        discordId: user.discordId,
        discordUsername: user.discordUsername,
        companyName: user.companyName,
      };
    } catch {
      // Never authorize from stale claims when the database is unavailable.
      return null;
    }
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export async function requireStaff(): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== "ADMIN" && user.role !== "EMPLOYEE") {
    throw new Error("FORBIDDEN");
  }
  return user;
}

// Helper to seed initial catalog in Prisma if empty
export async function ensureCatalogInitialized() {
  try {
    const count = await prisma.product.count();
    if (count === 0) {
      for (const prod of OFFICIAL_CATALOG) {
        const created = await prisma.product.create({
          data: {
            id: prod.id,
            slug: prod.slug,
            name: prod.name,
            tagline: prod.tagline,
            description: prod.description,
            category: prod.category,
            features: prod.features,
            badge: prod.badge,
            isAvailable: prod.isAvailable,
            isFeatured: prod.isFeatured ?? false,
          },
        });

        for (const price of prod.prices) {
          await prisma.productPrice.create({
            data: {
              id: price.id,
              productId: created.id,
              name: price.name,
              billingType: price.billingType,
              interval: price.interval,
              priceCents: price.priceCents,
              currency: "EUR",
              vatIncluded: price.vatIncluded,
              vatRatePercent: price.vatRatePercent,
              isPopular: price.isPopular ?? false,
              isAvailable: price.isAvailable,
            },
          });
        }
      }
    }
  } catch (err) {
    // If DB is offline, handled gracefully
    console.warn("Could not check or seed catalog in DB:", err);
  }
}
