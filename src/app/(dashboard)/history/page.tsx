import { redirect } from "next/navigation";
import { History } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { enrichDoseLogs, getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { formatDateTimeInTz } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { NOTIFICATION_FAILURE_DISCLAIMER } from "@/lib/security/safety";
import type { DoseLogRow, ProfileRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MedicineHistoryPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const [profile, rawDoses] = await Promise.all([
    db
      .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
      .findOne({ id: user.id }, { projection: { _id: 0, timezone: 1 } }),
    db
      .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
      .find({ owner_id: user.id }, { projection: { _id: 0 } })
      .sort({ scheduled_for: -1 })
      .limit(100)
      .toArray(),
  ]);

  const timezone = profile?.timezone || "Asia/Kolkata";
  const list = await enrichDoseLogs(rawDoses);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Medicine History</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Complete log of scheduled doses, actual confirmation timestamps, and family escalation records.
        </p>
      </div>

      <Alert variant="info">{NOTIFICATION_FAILURE_DISCLAIMER}</Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-blue-600" />
            Recent 100 Dose Logs
          </CardTitle>
          <CardDescription>Displayed in {timezone}</CardDescription>
        </CardHeader>
        <CardContent>
          {list.length === 0 ? (
            <p className="text-sm text-slate-500">No medication dose logs recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                    <th className="py-3 pr-4">Medicine</th>
                    <th className="py-3 pr-4">Schedule</th>
                    <th className="py-3 pr-4">Scheduled Time</th>
                    <th className="py-3 pr-4">Actual Confirmation</th>
                    <th className="py-3 pr-4">Escalations</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {list.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 pr-4 font-medium">
                        {row.medicines?.name ?? "Medicine"}
                        <p className="text-xs font-normal text-slate-500">
                          {row.medicines?.prescribed_dosage}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                        {row.reminder_schedules?.label ?? "—"}
                      </td>
                      <td className="py-3 pr-4">
                        {formatDateTimeInTz(row.scheduled_for, timezone)}
                      </td>
                      <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                        {row.confirmed_at ? formatDateTimeInTz(row.confirmed_at, timezone) : "—"}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {row.family_escalated_at
                          ? `Family alerted`
                          : row.follow_up_sent_at
                            ? "Follow-up sent"
                            : "None"}
                      </td>
                      <td className="py-3">
                        <Badge
                          variant={
                            row.status === "taken"
                              ? "green"
                              : row.status === "unconfirmed"
                                ? "amber"
                                : row.status === "skipped"
                                  ? "red"
                                  : "blue"
                          }
                        >
                          {row.status === "unconfirmed" ? "Unconfirmed (Unknown)" : row.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
