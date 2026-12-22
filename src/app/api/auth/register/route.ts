import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/validations/schemas";
import { hashPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { isMongoConfigured } from "@/lib/mongodb/client";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type {
  ConsentRecordRow,
  NotificationPreferencesRow,
  ProfileRow,
} from "@/types/database";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth:register:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many registration attempts" }, { status: 429 });
  }

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MongoDB is not configured in .env.local." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
    return NextResponse.json(
      {
        error: firstIssue || "Invalid registration details",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  try {
    const db = await getDbReady();
    const email = parsed.data.email.trim().toLowerCase();

    const existing = await db
      .collection(MONGO_COLLECTIONS.USERS)
      .findOne({ email }, { projection: { _id: 1, id: 1 } });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const userId = randomUUID();
    const nowIso = new Date().toISOString();
    const passwordHash = await hashPassword(parsed.data.password);

    const profile: ProfileRow = {
      id: userId,
      email,
      full_name: parsed.data.fullName.trim(),
      role: parsed.data.role,
      phone: null,
      avatar_url: null,
      timezone: parsed.data.timezone || "Asia/Kolkata",
      language: "en",
      theme: "system",
      doctor_name: null,
      doctor_phone: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      dpdp_consent_at: parsed.data.dpdpConsent ? nowIso : null,
      data_retention_days: 365,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const defaultPrefs: NotificationPreferencesRow = {
      user_id: userId,
      push_enabled: true,
      in_app_enabled: true,
      email_enabled: true,
      sms_enabled: false,
      whatsapp_enabled: false,
      sms_phone: null,
      whatsapp_phone: null,
      family_notifications_enabled: true,
      low_stock_alerts_enabled: true,
      upcoming_reminder_minutes: 0,
      quiet_hours_start: null,
      quiet_hours_end: null,
      updated_at: nowIso,
    };

    const consent: ConsentRecordRow = {
      id: randomUUID(),
      user_id: userId,
      consent_type: "dpdp_processing",
      granted: true,
      purpose: "Account registration and personal medication reminder tracking",
      created_at: nowIso,
    };

    await db.collection(MONGO_COLLECTIONS.USERS).insertOne({
      id: userId,
      email,
      password_hash: passwordHash,
      role: parsed.data.role,
      email_verified: true,
      created_at: nowIso,
      updated_at: nowIso,
    });

    await Promise.all([
      db.collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES).insertOne({ ...profile }),
      db
        .collection<NotificationPreferencesRow>(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
        .insertOne({ ...defaultPrefs }),
      db.collection<ConsentRecordRow>(MONGO_COLLECTIONS.CONSENT_RECORDS).insertOne({ ...consent }),
    ]);

    await setSessionCookie({
      id: userId,
      email,
      role: parsed.data.role,
    });

    return NextResponse.json(
      {
        user: { id: userId, email, role: parsed.data.role },
        profile,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const code = (err as { code?: number } | null)?.code;
    if (code === 11000) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
