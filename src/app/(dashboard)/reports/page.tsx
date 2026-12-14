import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { enrichDoseLogs, getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { ReportsClient } from "@/components/analytics/reports-client";
import { getIsoOffsetDays } from "@/lib/utils";
import type { DoseLogRow, ProfileRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const thirtyDaysAgo = getIsoOffsetDays(-30);

  const [profile, rawDoses] = await Promise.all([
    db
      .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
      .findOne({ id: user.id }, { projection: { _id: 0, timezone: 1 } }),
    db
      .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
      .find(
        {
          owner_id: user.id,
          scheduled_for: { $gte: thirtyDaysAgo, $lte: new Date().toISOString() },
        },
        { projection: { _id: 0 } }
      )
      .sort({ scheduled_for: 1 })
      .toArray(),
  ]);

  const doses = await enrichDoseLogs(rawDoses);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reports & Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Inspect daily, weekly, and monthly medication adherence charts and download reports for
          your doctor.
        </p>
      </div>
      <ReportsClient
        doses30Days={doses}
        timezone={profile?.timezone || "Asia/Kolkata"}
      />
    </div>
  );
}
