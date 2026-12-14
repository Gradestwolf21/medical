import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import {
  enrichDoseLogs,
  getDbReady,
  materializeDosesForOwner,
} from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { calculateAdherenceSummary } from "@/lib/analytics/adherence";
import { UserDashboardClient } from "@/components/analytics/user-dashboard-client";
import type { DoseLogRow, MedicineRow, ProfileRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const profile = await db
    .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
    .findOne({ id: user.id }, { projection: { _id: 0 } });

  const timezone = profile?.timezone || "Asia/Kolkata";

  await materializeDosesForOwner(user.id, 2);

  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400_000).toISOString();
  const tomorrow = new Date(now.getTime() + 36 * 3600_000).toISOString();

  const [medicines, rawRecentDoses] = await Promise.all([
    db
      .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
      .find({ owner_id: user.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .toArray(),
    db
      .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
      .find(
        {
          owner_id: user.id,
          scheduled_for: { $gte: sevenDaysAgo, $lte: tomorrow },
        },
        { projection: { _id: 0 } }
      )
      .sort({ scheduled_for: 1 })
      .toArray(),
  ]);

  const allRecent = await enrichDoseLogs(rawRecentDoses);
  const todayLocalDate = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(now);

  const todayDoses = allRecent.filter((d) => {
    const doseLocalDate = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(
      new Date(d.scheduled_for)
    );
    return doseLocalDate === todayLocalDate;
  });

  const weeklyAdherence = calculateAdherenceSummary(
    allRecent.filter((d) => new Date(d.scheduled_for) <= now),
    timezone
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Welcome back{profile?.full_name ? `, ${profile.full_name}` : ""}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Your medication schedule, confirmation actions, stock status, and weekly adherence overview.
        </p>
      </div>
      <UserDashboardClient
        timezone={timezone}
        medicines={medicines}
        todayDoses={todayDoses}
        weeklyAdherence={weeklyAdherence}
      />
    </div>
  );
}
