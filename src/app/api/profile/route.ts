import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { resolveStoredFileUrl } from "@/lib/mongodb/storage";
import { profileUpdateSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { ProfileRow } from "@/types/database";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`profile:get:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDbReady();
  const profile = await db
    .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
    .findOne({ id: user.id }, { projection: { _id: 0 } });

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({
    profile,
    avatarSignedUrl: resolveStoredFileUrl(profile.avatar_url),
  });
}

export async function PATCH(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`profile:patch:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile data", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDbReady();
  const updated = await db
    .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
    .findOneAndUpdate(
      { id: user.id },
      {
        $set: {
          full_name: parsed.data.full_name,
          phone: parsed.data.phone ?? null,
          timezone: parsed.data.timezone,
          language: parsed.data.language,
          theme: parsed.data.theme,
          doctor_name: parsed.data.doctor_name ?? null,
          doctor_phone: parsed.data.doctor_phone ?? null,
          emergency_contact_name: parsed.data.emergency_contact_name ?? null,
          emergency_contact_phone: parsed.data.emergency_contact_phone ?? null,
          data_retention_days: parsed.data.data_retention_days,
          updated_at: new Date().toISOString(),
        },
      },
      { returnDocument: "after", projection: { _id: 0 } }
    );

  if (!updated) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({ profile: updated });
}
