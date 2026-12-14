import webpush from "web-push";
import type { PushSubscriptionRow } from "@/types/database";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:support@medicare-app.example";

  if (!publicKey || !privateKey || publicKey.includes("your-vapid")) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  doseId?: string | null;
  type?: string;
}

export async function sendWebPushNotification(
  subscription: Pick<PushSubscriptionRow, "endpoint" | "p256dh" | "auth">,
  payload: PushPayload
): Promise<{ ok: boolean; statusCode?: number; error?: string }> {
  if (!ensureVapidConfigured()) {
    return { ok: false, error: "Web Push VAPID keys are not configured." };
  }

  try {
    const res = await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify(payload)
    );
    return { ok: true, statusCode: res.statusCode };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Push delivery failed";
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;
    return { ok: false, statusCode, error: message };
  }
}
