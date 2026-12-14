"use client";

import React, { useState, useSyncExternalStore } from "react";
import { Bell, CheckCheck, Mail, MessageSquare, ShieldAlert, Smartphone } from "lucide-react";
import type { NotificationLogRow, NotificationPreferencesRow } from "@/types/database";
import { NOTIFICATION_FAILURE_DISCLAIMER } from "@/lib/security/safety";
import { useApp } from "@/components/providers/app-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export function NotificationSettingsClient({
  initialPrefs,
  initialLogs,
}: {
  initialPrefs: NotificationPreferencesRow;
  initialLogs: NotificationLogRow[];
}) {
  const { toast } = useApp();
  const [prefs, setPrefs] = useState<NotificationPreferencesRow>(initialPrefs);
  const [logs, setLogs] = useState<NotificationLogRow[]>(initialLogs);
  const [saving, setSaving] = useState(false);
  const pushSupported = useSyncExternalStore(
    () => () => {},
    () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator,
    () => false
  );
  const [permissionState, setPermissionState] = useState<NotificationPermission>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );
  const [subscribing, setSubscribing] = useState(false);

  const handleEnablePush = async () => {
    setSubscribing(true);
    try {
      const perm = await Notification.requestPermission();
      setPermissionState(perm);
      if (perm !== "granted") {
        toast("Notification permission was not granted.", "error");
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey || vapidKey.includes("your-vapid")) {
        toast("Browser permission granted. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY in .env.local for Web Push.", "info");
        return;
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      const subJson = subscription.toJSON();
      const res = await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });

      if (!res.ok) throw new Error("Failed to register push subscription");
      setPrefs((p) => ({ ...p, push_enabled: true }));
      toast("Browser push notifications enabled!", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not enable push notifications", "error");
    } finally {
      setSubscribing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Save failed");
      }
      const data = await res.json();
      setPrefs(data.preferences);
      toast("Notification preferences updated", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications/logs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setLogs((prev) =>
      prev.map((l) => (l.channel === "in_app" ? { ...l, status: "read" } : l))
    );
    toast("In-app notifications marked as read", "info");
  };

  return (
    <div className="space-y-6">
      <Alert variant="info" title="Notification Reliability & Safety">
        {NOTIFICATION_FAILURE_DISCLAIMER} Scheduled reminders run via server-side jobs even when your
        browser is closed.
      </Alert>

      {/* Browser Push Permission Prompt */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-blue-600" />
            Browser Push Notifications
          </CardTitle>
          <CardDescription>
            Receive timely dose alerts with quick &ldquo;I Have Taken It&rdquo; and &ldquo;Remind Me
            Later&rdquo; buttons directly on your device.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 text-sm">
            <p>
              Browser Support:{" "}
              <Badge variant={pushSupported ? "green" : "amber"}>
                {pushSupported ? "Supported" : "Unavailable in this browser"}
              </Badge>
            </p>
            <p className="text-slate-500">
              Permission status: <strong className="capitalize">{permissionState}</strong>
            </p>
          </div>
          <Button
            type="button"
            onClick={handleEnablePush}
            disabled={!pushSupported}
            loading={subscribing}
          >
            {permissionState === "granted"
              ? "Refresh Push Subscription"
              : "Allow Browser Notifications"}
          </Button>
        </CardContent>
      </Card>

      {/* Channel & Alert Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Channels & Alert Types</CardTitle>
          <CardDescription>
            Choose how MediCare reaches you and whether family escalation alerts are active.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { key: "push_enabled" as const, label: "Browser Push Notifications", icon: Bell },
                { key: "in_app_enabled" as const, label: "In-App Notification Center", icon: Smartphone },
                { key: "email_enabled" as const, label: "Email Notifications", icon: Mail },
                {
                  key: "family_notifications_enabled" as const,
                  label: "Family Escalation Alerts",
                  icon: ShieldAlert,
                },
                {
                  key: "low_stock_alerts_enabled" as const,
                  label: "Low-Stock & Refill Alerts",
                  icon: CheckCheck,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-sm dark:border-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <Icon className="h-4 w-4 text-blue-600" />
                      {item.label}
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs[item.key])}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                      }
                      className="h-4 w-4 rounded text-blue-600"
                    />
                  </label>
                );
              })}
            </div>

            <div className="grid gap-4 rounded-2xl border border-blue-100 bg-blue-50/40 p-4 dark:border-slate-800 dark:bg-slate-900/60 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.sms_enabled}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, sms_enabled: e.target.checked }))
                    }
                    className="h-4 w-4 rounded"
                  />
                  <MessageSquare className="h-4 w-4 text-blue-600" />
                  Optional SMS Alerts (Approved Provider)
                </label>
                <Input
                  placeholder="+91 98765 43210"
                  value={prefs.sms_phone ?? ""}
                  onChange={(e) => setPrefs((p) => ({ ...p, sms_phone: e.target.value }))}
                  disabled={!prefs.sms_enabled}
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.whatsapp_enabled}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, whatsapp_enabled: e.target.checked }))
                    }
                    className="h-4 w-4 rounded"
                  />
                  <MessageSquare className="h-4 w-4 text-emerald-600" />
                  Optional WhatsApp Alerts (Approved Provider)
                </label>
                <Input
                  placeholder="+91 98765 43210"
                  value={prefs.whatsapp_phone ?? ""}
                  onChange={(e) => setPrefs((p) => ({ ...p, whatsapp_phone: e.target.value }))}
                  disabled={!prefs.whatsapp_enabled}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="upcoming_mins">Upcoming Reminder Lead Time (min)</Label>
                <Input
                  id="upcoming_mins"
                  type="number"
                  min={0}
                  max={60}
                  value={prefs.upcoming_reminder_minutes}
                  onChange={(e) =>
                    setPrefs((p) => ({
                      ...p,
                      upcoming_reminder_minutes: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="quiet_start">Quiet Hours Start (Optional)</Label>
                <Input
                  id="quiet_start"
                  type="time"
                  value={prefs.quiet_hours_start ?? ""}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, quiet_hours_start: e.target.value || null }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="quiet_end">Quiet Hours End (Optional)</Label>
                <Input
                  id="quiet_end"
                  type="time"
                  value={prefs.quiet_hours_end ?? ""}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, quiet_hours_end: e.target.value || null }))
                  }
                />
              </div>
            </div>

            <Button type="submit" loading={saving}>
              Save Notification Preferences
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Delivery Logs & Fallback Audit */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Notification Delivery Attempts & In-App Alerts</CardTitle>
            <CardDescription>
              Audit log of reminder deliveries, fallback channels, and failures.
            </CardDescription>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={handleMarkAllRead}>
            Mark All Read
          </Button>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-slate-500">No notifications recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                  <div className="space-y-0.5">
                    <p className="font-semibold">{log.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{log.body}</p>
                    {log.error_message && (
                      <p className="text-xs text-rose-600">
                        Delivery error: {log.error_message}
                        {log.fallback_used ? ` (Fallback used: ${log.fallback_used})` : ""}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400">
                      {new Date(log.created_at).toLocaleString()} • {log.notification_type.replace("_", " ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="slate" className="uppercase">
                      {log.channel}
                    </Badge>
                    <Badge
                      variant={
                        log.status === "failed"
                          ? "red"
                          : log.status === "read"
                            ? "slate"
                            : "green"
                      }
                    >
                      {log.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
