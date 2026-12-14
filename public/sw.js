self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {
    title: "MediCare Reminder",
    body: "Time to take your medicine! Please confirm whether you have taken it.",
    url: "/dashboard",
    doseId: null,
    type: "dose_reminder",
  };

  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data.text();
  }

  const actions =
    payload.doseId && (payload.type === "dose_reminder" || payload.type === "follow_up")
      ? [
          { action: "taken", title: "I Have Taken It" },
          { action: "snooze", title: "Remind Me Later" },
        ]
      : [];

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/medicare-icon.svg",
      badge: "/icons/medicare-icon.svg",
      tag: payload.doseId ? `dose-${payload.doseId}` : `medicare-${Date.now()}`,
      requireInteraction: actions.length > 0,
      data: {
        url: payload.url || "/dashboard",
        doseId: payload.doseId,
      },
      actions,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  const data = notification.data || {};
  notification.close();

  // Safety rule: opening/clicking a notification NEVER auto-marks medicine as taken.
  // Only clicking the explicit "I Have Taken It" action triggers confirmation.
  if (event.action === "taken" && data.doseId) {
    event.waitUntil(
      fetch(`/api/doses/${data.doseId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "taken" }),
      })
        .catch(() => null)
        .then(() => self.clients.openWindow(data.url || "/dashboard"))
    );
    return;
  }

  if (event.action === "snooze" && data.doseId) {
    event.waitUntil(
      fetch(`/api/doses/${data.doseId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "snoozed", snooze_minutes: 15 }),
      })
        .catch(() => null)
        .then(() => self.clients.openWindow(data.url || "/dashboard"))
    );
    return;
  }

  const targetUrl = data.url || "/dashboard";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
