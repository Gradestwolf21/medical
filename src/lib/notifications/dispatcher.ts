import { randomUUID } from "node:crypto";
import type {
  NotificationChannel,
  NotificationLogRow,
  NotificationPreferencesRow,
  NotificationType,
  PushSubscriptionRow,
} from "@/types/database";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { sendWebPushNotification } from "./web-push";
import { sendEmailNotification } from "./email";
import { sendTwilioMessage } from "./messaging";
import { NOTIFICATION_FAILURE_DISCLAIMER } from "../security/safety";

export interface DispatchInput {
  recipientId: string;
  recipientEmail?: string | null;
  doseLogId?: string | null;
  medicineId?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  url?: string;
  dedupeKey: string;
  preferences?: Partial<NotificationPreferencesRow> | null;
  pushSubscriptions?: PushSubscriptionRow[];
}

/**
 * Dispatches a notification across enabled channels with:
 * - Deduplication via `dedupe_key`
 * - Attempt & failure tracking in `notification_logs`
 * - Automatic fallback to in-app notification if push/email/SMS fails
 */
export async function dispatchNotification(
  input: DispatchInput
): Promise<{ sentChannels: NotificationChannel[]; failedChannels: NotificationChannel[] }> {
  const db = await getDbReady();
  const sentChannels: NotificationChannel[] = [];
  const failedChannels: NotificationChannel[] = [];

  const prefs = input.preferences ?? {
    push_enabled: true,
    in_app_enabled: true,
    email_enabled: true,
    sms_enabled: false,
    whatsapp_enabled: false,
  };

  // Helper to record deduplicated log
  const logDelivery = async (params: {
    channel: NotificationChannel;
    status: "sent" | "failed";
    error?: string;
    fallbackUsed?: string;
  }) => {
    const channelDedupeKey = `${input.dedupeKey}:${params.channel}`;
    const nowIso = new Date().toISOString();
    const doc: NotificationLogRow = {
      id: randomUUID(),
      recipient_id: input.recipientId,
      dose_log_id: input.doseLogId ?? null,
      medicine_id: input.medicineId ?? null,
      notification_type: input.type,
      channel: params.channel,
      title: input.title,
      body: input.body,
      status: params.status,
      attempt_count: 1,
      fallback_used: params.fallbackUsed ?? null,
      error_message: params.error ?? null,
      dedupe_key: channelDedupeKey,
      created_at: nowIso,
      delivered_at: params.status === "sent" ? nowIso : null,
    };

    try {
      await db.collection<NotificationLogRow>(MONGO_COLLECTIONS.NOTIFICATION_LOGS).insertOne(doc);
      return "inserted" as const;
    } catch (err: unknown) {
      const code = (err as { code?: number } | null)?.code;
      if (code === 11000) {
        return "duplicate" as const;
      }
      throw err;
    }
  };

  let pushSucceeded = false;

  if (prefs.push_enabled && input.pushSubscriptions && input.pushSubscriptions.length > 0) {
    let anyPushOk = false;
    let lastError = "";

    for (const sub of input.pushSubscriptions) {
      const res = await sendWebPushNotification(sub, {
        title: input.title,
        body: input.body,
        url: input.url ?? "/dashboard",
        doseId: input.doseLogId ?? null,
        type: input.type,
      });
      if (res.ok) {
        anyPushOk = true;
      } else {
        lastError = res.error ?? "Unknown push error";
        if (res.statusCode === 410 || res.statusCode === 404) {
          await db.collection(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS).deleteOne({ id: sub.id });
        }
      }
    }

    if (anyPushOk) {
      pushSucceeded = true;
      await logDelivery({ channel: "push", status: "sent" });
      sentChannels.push("push");
    } else {
      await logDelivery({
        channel: "push",
        status: "failed",
        error: lastError,
        fallbackUsed: prefs.in_app_enabled ? "in_app" : undefined,
      });
      failedChannels.push("push");
    }
  }

  // Email delivery (if enabled, or as fallback for high-priority family escalations)
  if ((prefs.email_enabled || (!pushSucceeded && input.type === "family_escalation")) && input.recipientEmail) {
    const emailRes = await sendEmailNotification({
      to: input.recipientEmail,
      subject: input.title,
      text: `${input.body}\n\n${NOTIFICATION_FAILURE_DISCLAIMER}`,
    });
    if (emailRes.ok) {
      await logDelivery({
        channel: "email",
        status: "sent",
        fallbackUsed: !prefs.email_enabled ? "fallback_from_push" : undefined,
      });
      sentChannels.push("email");
    } else {
      await logDelivery({
        channel: "email",
        status: "failed",
        error: emailRes.error,
      });
      failedChannels.push("email");
    }
  }

  // Optional SMS
  if (prefs.sms_enabled && prefs.sms_phone) {
    const smsRes = await sendTwilioMessage({
      channel: "sms",
      to: prefs.sms_phone,
      body: `${input.title}: ${input.body}`,
    });
    if (smsRes.ok) {
      await logDelivery({ channel: "sms", status: "sent" });
      sentChannels.push("sms");
    } else {
      await logDelivery({ channel: "sms", status: "failed", error: smsRes.error });
      failedChannels.push("sms");
    }
  }

  // Optional WhatsApp
  if (prefs.whatsapp_enabled && prefs.whatsapp_phone) {
    const waRes = await sendTwilioMessage({
      channel: "whatsapp",
      to: prefs.whatsapp_phone,
      body: `${input.title}: ${input.body}`,
    });
    if (waRes.ok) {
      await logDelivery({ channel: "whatsapp", status: "sent" });
      sentChannels.push("whatsapp");
    } else {
      await logDelivery({ channel: "whatsapp", status: "failed", error: waRes.error });
      failedChannels.push("whatsapp");
    }
  }

  // Always record in-app notification if enabled OR as universal fallback when external channels fail
  if (prefs.in_app_enabled || sentChannels.length === 0) {
    const res = await logDelivery({
      channel: "in_app",
      status: "sent",
      fallbackUsed: !prefs.in_app_enabled ? "universal_in_app_fallback" : undefined,
    });
    if (res === "inserted") {
      sentChannels.push("in_app");
    }
  }

  return { sentChannels, failedChannels };
}
