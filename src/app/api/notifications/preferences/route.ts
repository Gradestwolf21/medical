import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { notificationPrefsSchema } from "@/lib/validations/schemas";
import type { NotificationPreferencesRow } from "@/types/database";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDbReady();
  const preferences = await db
    .collection<NotificationPreferencesRow>(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
    .findOne({ user_id: user.id }, { projection: { _id: 0 } });

  return NextResponse.json({ preferences: preferences ?? null });
}

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = notificationPrefsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid preferences", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDbReady();
  const preferences: NotificationPreferencesRow = {
    user_id: user.id,
    ...parsed.data,
    sms_phone: parsed.data.sms_phone || null,
    whatsapp_phone: parsed.data.whatsapp_phone || null,
    quiet_hours_start: parsed.data.quiet_hours_start || null,
    quiet_hours_end: parsed.data.quiet_hours_end || null,
    updated_at: new Date().toISOString(),
  };

  await db
    .collection<NotificationPreferencesRow>(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
    .updateOne({ user_id: user.id }, { $set: preferences }, { upsert: true });

  return NextResponse.json({ preferences });
}
