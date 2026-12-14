import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validations/schemas";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { isMongoConfigured } from "@/lib/mongodb/client";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { ProfileRow, UserRole } from "@/types/database";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth:login:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many sign-in attempts" }, { status: 429 });
  }

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MongoDB is not configured in .env.local." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid email or password format", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const db = await getDbReady();
    const email = parsed.data.email.trim().toLowerCase();

    const userDoc = await db
      .collection<{ id: string; email: string; password_hash: string; role: UserRole }>(
        MONGO_COLLECTIONS.USERS
      )
      .findOne({ email }, { projection: { _id: 0 } });

    if (!userDoc || !(await verifyPassword(parsed.data.password, userDoc.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const profile = await db
      .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
      .findOne({ id: userDoc.id }, { projection: { _id: 0 } });

    await setSessionCookie({
      id: userDoc.id,
      email: userDoc.email,
      role: userDoc.role,
    });

    return NextResponse.json({
      user: { id: userDoc.id, email: userDoc.email, role: userDoc.role },
      profile: profile ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign in failed" },
      { status: 500 }
    );
  }
}
