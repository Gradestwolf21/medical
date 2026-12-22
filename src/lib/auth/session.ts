import { cookies, headers } from "next/headers";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb/client";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import type { UserRole } from "@/types/database";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  verifySessionToken,
} from "./token";

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
}

async function shouldUseSecureCookie(): Promise<boolean> {
  try {
    const hdrs = await headers();
    const proto = hdrs.get("x-forwarded-proto");
    if (proto) {
      return proto.split(",")[0]?.trim() === "https";
    }
    const origin = hdrs.get("origin") || hdrs.get("referer");
    if (origin) {
      return origin.startsWith("https://");
    }
  } catch {
    // Fallback outside request context
  }
  return Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://"));
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await createSessionToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });
  const [cookieStore, secure] = await Promise.all([cookies(), shouldUseSecureCookie()]);
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const [cookieStore, secure] = await Promise.all([cookies(), shouldUseSecureCookie()]);
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (!isMongoConfigured()) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(token);
  if (!payload) return null;

  try {
    const db = await getMongoDb();
    const userDoc = await db
      .collection(MONGO_COLLECTIONS.USERS)
      .findOne({ id: payload.sub }, { projection: { _id: 0, id: 1, email: 1, role: 1 } });

    if (!userDoc) return null;

    return {
      id: String(userDoc.id),
      email: String(userDoc.email),
      role: (userDoc.role as UserRole) || payload.role,
    };
  } catch {
    return null;
  }
}
