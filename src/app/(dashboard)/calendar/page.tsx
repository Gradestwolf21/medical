import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import {
  enrichDoseLogs,
  getDbReady,
  materializeDosesForOwner,
} from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { CalendarClient } from "@/components/reminders/calendar-client";
import { getIsoOffsetDays } from "@/lib/utils";
import type { DoseLogRow, ProfileRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const profile = await db
    .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
    .findOne({ id: user.id }, { projection: { _id: 0, timezone: 1 } });

  await materializeDosesForOwner(user.id, 10);

  const fromDate = getIsoOffsetDays(-4);
  const toDate = getIsoOffsetDays(11);

  const rawDoses = await db
    .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
    .find(
      {
        owner_id: user.id,
        scheduled_for: { $gte: fromDate, $lte: toDate },
      },
      { projection: { _id: 0 } }
    )
    .sort({ scheduled_for: 1 })
    .toArray();

  const doses = await enrichDoseLogs(rawDoses);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reminder Calendar</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Review upcoming and past medication schedules and confirm doses directly.
        </p>
      </div>
      <CalendarClient
        initialDoses={doses}
        timezone={profile?.timezone || "Asia/Kolkata"}
      />
    </div>
  );
}
