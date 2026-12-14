import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import type { PushSubscriptionRow } from "@/types/database";

const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid push subscription" }, { status: 400 });
  }

  const db = await getDbReady();
  const nowIso = new Date().toISOString();

  await db.collection<PushSubscriptionRow>(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS).updateOne(
    { endpoint: parsed.data.endpoint },
    {
      $set: {
        user_id: user.id,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        user_agent: request.headers.get("user-agent") ?? null,
      },
      $setOnInsert: {
        id: randomUUID(),
        created_at: nowIso,
      },
    },
    { upsert: true }
  );

  return NextResponse.json({ subscribed: true });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const endpoint = body?.endpoint;
  if (!endpoint) return NextResponse.json({ error: "Endpoint required" }, { status: 400 });

  const db = await getDbReady();
  await db
    .collection(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS)
    .deleteOne({ user_id: user.id, endpoint });

  return NextResponse.json({ unsubscribed: true });
}
