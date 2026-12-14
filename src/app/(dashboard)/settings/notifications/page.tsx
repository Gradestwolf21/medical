import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { NotificationSettingsClient } from "@/components/notifications/notification-settings-client";
import type { NotificationLogRow, NotificationPreferencesRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function NotificationSettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const [prefs, logs] = await Promise.all([
    db
      .collection<NotificationPreferencesRow>(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
      .findOne({ user_id: user.id }, { projection: { _id: 0 } }),
    db
      .collection<NotificationLogRow>(MONGO_COLLECTIONS.NOTIFICATION_LOGS)
      .find({ recipient_id: user.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray(),
  ]);

  const fallbackPrefs: NotificationPreferencesRow = prefs ?? {
    user_id: user.id,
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
    updated_at: new Date().toISOString(),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Notification Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure push, email, in-app, and optional SMS/WhatsApp reminders and view delivery logs.
        </p>
      </div>
      <NotificationSettingsClient
        initialPrefs={fallbackPrefs}
        initialLogs={logs}
      />
    </div>
  );
}
