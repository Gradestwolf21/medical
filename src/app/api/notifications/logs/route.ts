import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import type { NotificationLogRow } from "@/types/database";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDbReady();
  const logs = await db
    .collection<NotificationLogRow>(MONGO_COLLECTIONS.NOTIFICATION_LOGS)
    .find({ recipient_id: user.id }, { projection: { _id: 0 } })
    .sort({ created_at: -1 })
    .limit(50)
    .toArray();

  return NextResponse.json({ logs });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const id = body?.id as string | undefined;

  const db = await getDbReady();
  if (id) {
    await db
      .collection(MONGO_COLLECTIONS.NOTIFICATION_LOGS)
      .updateOne({ id, recipient_id: user.id }, { $set: { status: "read" } });
  } else {
    await db
      .collection(MONGO_COLLECTIONS.NOTIFICATION_LOGS)
      .updateMany(
        { recipient_id: user.id, channel: "in_app", status: { $ne: "read" } },
        { $set: { status: "read" } }
      );
  }

  return NextResponse.json({ ok: true });
}
