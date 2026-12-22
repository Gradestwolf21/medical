import React from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import type { ProfileRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/api/auth/logout?redirect=/login");
  }

  const db = await getDbReady();
  const [profile, unreadCount] = await Promise.all([
    db
      .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
      .findOne({ id: user.id }, { projection: { _id: 0 } }),
    db.collection(MONGO_COLLECTIONS.NOTIFICATION_LOGS).countDocuments({
      recipient_id: user.id,
      channel: "in_app",
      status: { $ne: "read" },
    }),
  ]);

  return (
    <AppShell profile={profile ?? null} unreadCount={unreadCount}>
      {children}
    </AppShell>
  );
}
