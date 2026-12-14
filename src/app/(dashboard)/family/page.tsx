import Link from "next/link";
import { redirect } from "next/navigation";
import { BellRing, CheckCircle2, HeartHandshake, HelpCircle, Users } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import {
  attachPatientsToConnections,
  enrichDoseLogs,
  getDbReady,
} from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { calculateAdherenceSummary } from "@/lib/analytics/adherence";
import { formatDateTimeInTz, getIsoOffsetDays } from "@/lib/utils";
import { NOTIFICATION_FAILURE_DISCLAIMER } from "@/lib/security/safety";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import type {
  DependentRow,
  DoseLogRow,
  FamilyConnectionRow,
  NotificationLogRow,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function FamilyDashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const sevenDaysAgo = getIsoOffsetDays(-7);
  const twoDaysAhead = getIsoOffsetDays(2);

  const [rawAcceptedConnections, familyAlerts, dependents] = await Promise.all([
    db
      .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .find(
        {
          member_id: user.id,
          status: "accepted",
          consent_given: true,
        },
        { projection: { _id: 0 } }
      )
      .toArray(),
    db
      .collection<NotificationLogRow>(MONGO_COLLECTIONS.NOTIFICATION_LOGS)
      .find(
        {
          recipient_id: user.id,
          notification_type: "family_escalation",
        },
        { projection: { _id: 0 } }
      )
      .sort({ created_at: -1 })
      .limit(10)
      .toArray(),
    db
      .collection<DependentRow>(MONGO_COLLECTIONS.DEPENDENTS)
      .find({ guardian_id: user.id }, { projection: { _id: 0 } })
      .toArray(),
  ]);

  const acceptedConnections = await attachPatientsToConnections(rawAcceptedConnections);

  const patientCards = await Promise.all(
    acceptedConnections.map(async (conn) => {
      const patient = conn.patient;
      if (!patient) return null;

      const rawDoses = await db
        .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
        .find(
          {
            owner_id: patient.id,
            scheduled_for: { $gte: sevenDaysAgo, $lte: twoDaysAhead },
          },
          { projection: { _id: 0 } }
        )
        .sort({ scheduled_for: 1 })
        .toArray();

      const enriched = await enrichDoseLogs(rawDoses);
      const doses = enriched.map((d) => ({
        id: d.id,
        scheduled_for: d.scheduled_for,
        status: d.status,
        confirmed_at: d.confirmed_at,
        reminder_schedules: d.reminder_schedules ? { label: d.reminder_schedules.label } : null,
        medicines: conn.share_medicine_names && d.medicines ? { name: d.medicines.name } : null,
      }));

      const summary = calculateAdherenceSummary(doses, patient.timezone);

      return {
        conn,
        patient,
        doses,
        summary,
      };
    })
  );

  const validCards = patientCards.filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Family & Caregiver Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Monitor consented family members&apos; upcoming reminders, confirmation status, and
            adherence.
          </p>
        </div>

        <div className="flex gap-2">
          <Link
            href="/family/members"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Users className="h-4 w-4" /> Manage Family Members
          </Link>
          <Link
            href="/settings/notifications"
            className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300"
          >
            Notification Preferences
          </Link>
        </div>
      </div>

      <Alert variant="info">{NOTIFICATION_FAILURE_DISCLAIMER}</Alert>

      {/* Recent Family Escalation Alerts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-amber-600" />
            Recent Unconfirmed Dose Alerts
          </CardTitle>
          <CardDescription>
            Alerts sent when a connected member&apos;s dose remained unconfirmed past their waiting
            period.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {familyAlerts.length === 0 ? (
            <p className="text-sm text-slate-500">No unconfirmed dose alerts right now.</p>
          ) : (
            <div className="space-y-2.5">
              {familyAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30"
                >
                  <div>
                    <p className="font-semibold text-amber-950 dark:text-amber-200">
                      {alert.body}
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-400">
                      {new Date(alert.created_at).toLocaleString()}
                    </p>
                  </div>
                  <Badge variant="amber">Check-in needed</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Connected Family Members Overview */}
      {validCards.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <HeartHandshake className="mx-auto h-10 w-10 text-blue-300" />
            <p className="mt-3 text-base font-semibold">No connected family patients yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Ask your family member to invite you from their Family Members page, or accept any
              pending invite on{" "}
              <Link href="/family/members" className="font-semibold text-blue-600 underline">
                Family Members
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {validCards.map(({ conn, patient, doses, summary }) => {
            const upcoming = doses.slice(-6).reverse();
            return (
              <Card key={conn.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>{patient.full_name || patient.email}</CardTitle>
                      <CardDescription>
                        {conn.relationship} • Timezone: {patient.timezone}
                      </CardDescription>
                    </div>
                    <Badge variant="blue">{summary.adherencePercent}% 7-Day Adherence</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-950/40">
                      <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                        {summary.takenCount}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">Confirmed Taken</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-2.5 dark:bg-amber-950/40">
                      <p className="text-lg font-bold text-amber-700 dark:text-amber-300">
                        {summary.unconfirmedCount}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">Unconfirmed (Unknown)</p>
                    </div>
                    <div className="rounded-xl bg-blue-50 p-2.5 dark:bg-blue-950/40">
                      <p className="text-lg font-bold text-blue-700 dark:text-blue-300">
                        {summary.pendingCount}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">Pending / Upcoming</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Recent & Upcoming Doses
                    </p>
                    {upcoming.length === 0 ? (
                      <p className="text-xs text-slate-500">No recent doses.</p>
                    ) : (
                      upcoming.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                        >
                          <div>
                            <p className="font-medium">
                              {conn.share_medicine_names && d.medicines?.name
                                ? `${d.medicines.name} — `
                                : "Scheduled Dose — "}
                              {d.reminder_schedules?.label ?? "Reminder"}
                            </p>
                            <p className="text-slate-500">
                              {formatDateTimeInTz(d.scheduled_for, patient.timezone)}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 font-semibold capitalize">
                            {d.status === "taken" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <HelpCircle className="h-3.5 w-3.5 text-amber-600" />
                            )}
                            {d.status === "unconfirmed" ? "Unknown" : d.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Guardian Dependents Quick Card */}
      {dependents.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Guardian-Managed Child / Dependent Profiles</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {dependents.map((dep) => (
              <div
                key={dep.id}
                className="rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-800/50"
              >
                <p className="font-semibold">{dep.full_name}</p>
                <p className="text-xs text-slate-500 capitalize">
                  {dep.relationship} • DOB: {dep.date_of_birth}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
