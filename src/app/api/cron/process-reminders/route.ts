import { NextResponse } from "next/server";
import {
  enrichDoseLogs,
  getDbReady,
  materializeDosesForAllActive,
} from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { evaluateDoseEscalation } from "@/lib/reminders/escalation";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { FAMILY_ALERT_TEMPLATE, REMINDER_PROMPT_TITLE } from "@/lib/security/safety";
import type {
  DoseLogRow,
  FamilyConnectionRow,
  NotificationPreferencesRow,
  ProfileRow,
  PushSubscriptionRow,
} from "@/types/database";

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return true;
  const xCron = request.headers.get("x-cron-secret");
  return xCron === secret;
}

export async function POST(request: Request) {
  return handleCron(request);
}

export async function GET(request: Request) {
  return handleCron(request);
}

async function handleCron(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
  }

  const db = await getDbReady();
  const now = new Date();

  // 1. Materialize today's dose logs for active schedules
  await materializeDosesForAllActive(2, now);

  // 2. Fetch unresolved due doses within last 24 hours
  const sinceIso = new Date(now.getTime() - 24 * 60 * 60_000).toISOString();
  const rawDueDoses = await db
    .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
    .find(
      {
        status: { $in: ["pending", "reminded", "snoozed"] },
        scheduled_for: { $gte: sinceIso, $lte: now.toISOString() },
      },
      { projection: { _id: 0 } }
    )
    .toArray();

  const dueDoses = await enrichDoseLogs(rawDueDoses);

  const summary = {
    processed: 0,
    initialReminders: 0,
    snoozedReminders: 0,
    followUps: 0,
    familyEscalations: 0,
    markedUnconfirmed: 0,
  };

  for (const dose of dueDoses) {
    summary.processed += 1;

    const [patientProfile, patientPrefs, patientPushSubs, activeConns] = await Promise.all([
      db
        .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
        .findOne({ id: dose.owner_id }, { projection: { _id: 0, id: 1, email: 1, full_name: 1 } }),
      db
        .collection<NotificationPreferencesRow>(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
        .findOne({ user_id: dose.owner_id }, { projection: { _id: 0 } }),
      db
        .collection<PushSubscriptionRow>(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS)
        .find({ user_id: dose.owner_id }, { projection: { _id: 0 } })
        .toArray(),
      db
        .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
        .find(
          {
            patient_id: dose.owner_id,
            status: "accepted",
            consent_given: true,
            receive_alerts: true,
          },
          { projection: { _id: 0 } }
        )
        .toArray(),
    ]);

    const minFollowUp =
      activeConns.length > 0
        ? Math.min(...activeConns.map((c) => c.follow_up_minutes || 15))
        : 15;
    const minFamilyWait =
      activeConns.length > 0
        ? Math.min(...activeConns.map((c) => c.waiting_period_minutes || 30))
        : 30;

    const familyEnabled =
      patientPrefs?.family_notifications_enabled !== false && activeConns.length > 0;

    const action = evaluateDoseEscalation(dose, now, {
      followUpMinutes: minFollowUp,
      familyWaitingMinutes: minFamilyWait,
      unconfirmedCutoffMinutes: Math.max(120, minFamilyWait + 60),
      familyNotificationsEnabled: familyEnabled,
    });

    const medLabel = dose.medicines
      ? `${dose.medicines.name} (${dose.medicines.prescribed_dosage})`
      : "your scheduled medicine";

    if (action === "send_initial_reminder" || action === "send_snoozed_reminder") {
      await dispatchNotification({
        recipientId: dose.owner_id,
        recipientEmail: patientProfile?.email,
        doseLogId: dose.id,
        medicineId: dose.medicine_id,
        type: "dose_reminder",
        title: `Medicine Reminder: ${dose.medicines?.name ?? "Scheduled Dose"}`,
        body: `${REMINDER_PROMPT_TITLE} (${medLabel})`,
        url: "/calendar",
        dedupeKey: `${action}:${dose.id}:${dose.snoozed_until ?? "init"}`,
        preferences: patientPrefs,
        pushSubscriptions: patientPushSubs,
      });

      await db
        .collection(MONGO_COLLECTIONS.DOSE_LOGS)
        .updateOne(
          { id: dose.id },
          { $set: { status: "reminded", snoozed_until: null, updated_at: now.toISOString() } }
        );

      if (action === "send_initial_reminder") summary.initialReminders += 1;
      else summary.snoozedReminders += 1;
    } else if (action === "send_follow_up") {
      await dispatchNotification({
        recipientId: dose.owner_id,
        recipientEmail: patientProfile?.email,
        doseLogId: dose.id,
        medicineId: dose.medicine_id,
        type: "follow_up",
        title: `Follow-Up Reminder: ${dose.medicines?.name ?? "Scheduled Dose"}`,
        body: `Follow-up (${minFollowUp}m): ${REMINDER_PROMPT_TITLE}`,
        url: "/calendar",
        dedupeKey: `follow_up:${dose.id}`,
        preferences: patientPrefs,
        pushSubscriptions: patientPushSubs,
      });

      await db
        .collection(MONGO_COLLECTIONS.DOSE_LOGS)
        .updateOne(
          { id: dose.id },
          { $set: { follow_up_sent_at: now.toISOString(), updated_at: now.toISOString() } }
        );

      summary.followUps += 1;
    } else if (action === "escalate_to_family") {
      const elapsedMinutes = (now.getTime() - new Date(dose.scheduled_for).getTime()) / 60_000;

      for (const conn of activeConns) {
        if (!conn.member_id || elapsedMinutes < conn.waiting_period_minutes) continue;

        const [memberProfile, memberPrefs, memberSubs] = await Promise.all([
          db
            .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
            .findOne({ id: conn.member_id }, { projection: { _id: 0, id: 1, email: 1 } }),
          db
            .collection<NotificationPreferencesRow>(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
            .findOne({ user_id: conn.member_id }, { projection: { _id: 0 } }),
          db
            .collection<PushSubscriptionRow>(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS)
            .find({ user_id: conn.member_id }, { projection: { _id: 0 } })
            .toArray(),
        ]);

        // Minimal data sharing by default; never expose unnecessary medical details
        const body =
          conn.share_medicine_names && dose.medicines?.name
            ? `${FAMILY_ALERT_TEMPLATE} (Member: ${patientProfile?.full_name || "Connected family member"} • Medicine: ${dose.medicines.name})`
            : `${FAMILY_ALERT_TEMPLATE} (Member: ${patientProfile?.full_name || "Connected family member"})`;

        await dispatchNotification({
          recipientId: conn.member_id,
          recipientEmail: memberProfile?.email,
          doseLogId: dose.id,
          medicineId: conn.share_medicine_names ? dose.medicine_id : null,
          type: "family_escalation",
          title: "Family Medicine Check-In Alert",
          body,
          url: "/family",
          dedupeKey: `family_escalation:${dose.id}:${conn.member_id}`,
          preferences: memberPrefs,
          pushSubscriptions: memberSubs,
        });

        summary.familyEscalations += 1;
      }

      await db
        .collection(MONGO_COLLECTIONS.DOSE_LOGS)
        .updateOne(
          { id: dose.id },
          { $set: { family_escalated_at: now.toISOString(), updated_at: now.toISOString() } }
        );
    } else if (action === "mark_unconfirmed") {
      await db
        .collection(MONGO_COLLECTIONS.DOSE_LOGS)
        .updateOne(
          { id: dose.id },
          { $set: { status: "unconfirmed", updated_at: now.toISOString() } }
        );
      summary.markedUnconfirmed += 1;
    }
  }

  return NextResponse.json({ ok: true, timestamp: now.toISOString(), summary });
}
