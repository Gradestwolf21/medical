import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { confirmDoseActionInMongo, getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { doseConfirmSchema } from "@/lib/validations/schemas";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type {
  MedicineRow,
  NotificationPreferencesRow,
  ProfileRow,
  PushSubscriptionRow,
} from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`doses:confirm:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = doseConfirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid confirmation payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const rpcResult = await confirmDoseActionInMongo({
      doseId: id,
      ownerId: user.id,
      action: parsed.data.action,
      snoozeMinutes: parsed.data.snooze_minutes ?? 15,
      notes: parsed.data.notes ?? null,
    });

    // Trigger low-stock alert if stock crossed threshold
    if (parsed.data.action === "taken" && rpcResult.low_stock) {
      try {
        const db = await getDbReady();
        const [med, prefs, profile, subs] = await Promise.all([
          db
            .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
            .findOne(
              { id: rpcResult.dose.medicine_id },
              { projection: { _id: 0, id: 1, name: 1, stock_quantity: 1, stock_unit: 1 } }
            ),
          db
            .collection<NotificationPreferencesRow>(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
            .findOne({ user_id: user.id }, { projection: { _id: 0 } }),
          db
            .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
            .findOne({ id: user.id }, { projection: { _id: 0, email: 1 } }),
          db
            .collection<PushSubscriptionRow>(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS)
            .find({ user_id: user.id }, { projection: { _id: 0 } })
            .toArray(),
        ]);

        if (med && prefs?.low_stock_alerts_enabled !== false) {
          const dayBucket = new Date().toISOString().slice(0, 10);
          await dispatchNotification({
            recipientId: user.id,
            recipientEmail: profile?.email,
            medicineId: med.id,
            type: "low_stock",
            title: `Low Stock Refill Reminder: ${med.name}`,
            body: `You have ${med.stock_quantity} ${med.stock_unit} remaining for ${med.name}. Please arrange a refill on time.`,
            url: `/medicines/${med.id}`,
            dedupeKey: `low_stock:${med.id}:${dayBucket}`,
            preferences: prefs,
            pushSubscriptions: subs,
          });
        }
      } catch {
        // Non-fatal: confirmation already succeeded
      }
    }

    return NextResponse.json({ result: rpcResult });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to confirm dose" },
      { status: 400 }
    );
  }
}
