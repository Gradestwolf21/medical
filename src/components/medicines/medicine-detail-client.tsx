"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Edit3, Trash2 } from "lucide-react";
import type {
  DependentRow,
  DoseLogRow,
  MedicineRow,
  ReminderScheduleRow,
} from "@/types/database";
import { getStockStatus } from "@/lib/analytics/adherence";
import { formatDateTimeInTz } from "@/lib/utils";
import { useApp } from "@/components/providers/app-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MedicineForm } from "./medicine-form";
import { ScheduleManager } from "@/components/reminders/schedule-manager";

export function MedicineDetailClient({
  userId,
  timezone,
  medicine,
  signedImageUrl,
  schedules,
  doseLogs,
  dependents,
}: {
  userId: string;
  timezone: string;
  medicine: MedicineRow;
  signedImageUrl: string | null;
  schedules: ReminderScheduleRow[];
  doseLogs: DoseLogRow[];
  dependents: DependentRow[];
}) {
  const router = useRouter();
  const { toast } = useApp();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const stockState = getStockStatus(medicine);

  const handleDelete = async () => {
    setDeleting(true);
    const res = await fetch(`/api/medicines/${medicine.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Medicine removed", "info");
      router.push("/medicines");
      router.refresh();
    } else {
      toast("Failed to delete medicine", "error");
      setDeleting(false);
    }
  };

  if (editing) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => setEditing(false)}>
          <ArrowLeft className="h-4 w-4" /> Back to Details
        </Button>
        <MedicineForm
          userId={userId}
          dependents={dependents}
          initialMedicine={medicine}
          initialSignedImageUrl={signedImageUrl}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/medicines"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Medicine List
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">{medicine.name}</h1>
            <Badge variant={medicine.status === "active" ? "blue" : "slate"}>
              {medicine.status}
            </Badge>
            <Badge
              variant={
                stockState === "healthy"
                  ? "green"
                  : stockState === "low_stock"
                    ? "amber"
                    : "red"
              }
            >
              Stock: {medicine.stock_quantity} {medicine.stock_unit}
            </Badge>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Prescribed dosage: <strong>{medicine.prescribed_dosage}</strong> • Type:{" "}
            <span className="capitalize">{medicine.medicine_type}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Edit3 className="h-4 w-4" /> Edit Medicine
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Medicine Photo & Instructions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {signedImageUrl ? (
              <img
                src={signedImageUrl}
                alt={medicine.name}
                className="aspect-video w-full rounded-xl border border-slate-200 object-contain dark:border-slate-700"
              />
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                No photo uploaded
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Doctor&apos;s Instructions
              </p>
              <p className="text-slate-700 dark:text-slate-300">
                {medicine.doctor_instructions || "No additional instructions recorded."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-slate-500">
              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300">Prescribed By</p>
                <p>{medicine.prescribed_by || "—"}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300">Course Dates</p>
                <p>
                  {medicine.start_date} → {medicine.end_date || "Ongoing"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <ScheduleManager
            medicineId={medicine.id}
            defaultStartDate={medicine.start_date}
            defaultEndDate={medicine.end_date}
            defaultTimezone={timezone}
            initialSchedules={schedules}
          />

          <Card>
            <CardHeader>
              <CardTitle>Recent Dose History</CardTitle>
            </CardHeader>
            <CardContent>
              {doseLogs.length === 0 ? (
                <p className="text-sm text-slate-500">No dose logs recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {doseLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          Scheduled: {formatDateTimeInTz(log.scheduled_for, timezone)}
                        </p>
                        {log.confirmed_at && (
                          <p className="text-xs text-slate-500">
                            Confirmed: {formatDateTimeInTz(log.confirmed_at, timezone)}
                          </p>
                        )}
                      </div>
                      <Badge
                        variant={
                          log.status === "taken"
                            ? "green"
                            : log.status === "unconfirmed"
                              ? "amber"
                              : log.status === "skipped"
                                ? "red"
                                : "blue"
                        }
                      >
                        {log.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
