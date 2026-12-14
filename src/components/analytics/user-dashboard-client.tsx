"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  HelpCircle,
  Package,
  Pill,
  PlusCircle,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MedicineRow } from "@/types/database";
import type { AdherenceSummary, DoseLogWithMedicine } from "@/types/domain";
import { getStockStatus } from "@/lib/analytics/adherence";
import { formatDateTimeInTz } from "@/lib/utils";
import { REMINDER_ACTIONS, REMINDER_PROMPT_TITLE } from "@/lib/security/safety";
import { useApp } from "@/components/providers/app-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function UserDashboardClient({
  timezone,
  medicines,
  todayDoses: initialTodayDoses,
  weeklyAdherence,
}: {
  timezone: string;
  medicines: MedicineRow[];
  todayDoses: DoseLogWithMedicine[];
  weeklyAdherence: AdherenceSummary;
}) {
  const { toast } = useApp();
  const [todayDoses, setTodayDoses] = useState<DoseLogWithMedicine[]>(initialTodayDoses);
  const [medList, setMedList] = useState<MedicineRow[]>(medicines);
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeMedicines = medList.filter((m) => m.status === "active");
  const takenToday = todayDoses.filter((d) => d.status === "taken").length;
  const pendingToday = todayDoses.filter(
    (d) => d.status === "pending" || d.status === "reminded" || d.status === "snoozed"
  );
  const unconfirmedToday = todayDoses.filter((d) => d.status === "unconfirmed").length;
  const lowStockMeds = activeMedicines.filter((m) => getStockStatus(m) !== "healthy");

  const handleConfirm = async (doseId: string, action: "taken" | "snoozed") => {
    setBusyId(doseId);
    try {
      const res = await fetch(`/api/doses/${doseId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, snooze_minutes: 15 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");

      const updatedDose = data.result?.dose;
      if (updatedDose) {
        setTodayDoses((prev) =>
          prev.map((d) => (d.id === doseId ? { ...d, ...updatedDose } : d))
        );
      }

      if (action === "taken" && typeof data.result?.remaining_stock === "number") {
        const medId = updatedDose?.medicine_id;
        setMedList((prev) =>
          prev.map((m) =>
            m.id === medId ? { ...m, stock_quantity: data.result.remaining_stock } : m
          )
        );
      }

      toast(
        action === "taken"
          ? "Confirmed! Medicine marked as taken and stock updated."
          : "Reminder snoozed for 15 minutes.",
        "success"
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update dose", "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {[
          {
            label: "Active Medicines",
            value: activeMedicines.length,
            icon: Pill,
            color: "text-blue-600 bg-blue-50 dark:bg-blue-950/60",
          },
          {
            label: "Today's Scheduled",
            value: todayDoses.length,
            icon: Clock,
            color: "text-sky-600 bg-sky-50 dark:bg-sky-950/60",
          },
          {
            label: "Taken Today",
            value: takenToday,
            icon: CheckCircle2,
            color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60",
          },
          {
            label: "Pending Confirm",
            value: pendingToday.length,
            icon: BellRing,
            color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60",
          },
          {
            label: "Unconfirmed",
            value: unconfirmedToday,
            icon: HelpCircle,
            color: "text-amber-600 bg-amber-50 dark:bg-amber-950/60",
          },
          {
            label: "Weekly Adherence",
            value: `${weeklyAdherence.adherencePercent}%`,
            icon: TrendingUp,
            color: "text-blue-700 bg-blue-50 dark:bg-blue-950/60",
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-2xl font-bold">{stat.value}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Upcoming / Pending Reminders Action Box */}
      <Card className="border-blue-200 dark:border-blue-900">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-blue-600" />
              Today&apos;s Reminders & Pending Confirmations
            </CardTitle>
            <CardDescription>{REMINDER_PROMPT_TITLE}</CardDescription>
          </div>
          <Link
            href="/medicines/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <PlusCircle className="h-4 w-4" /> Add Medicine
          </Link>
        </CardHeader>
        <CardContent>
          {todayDoses.length === 0 ? (
            <div className="rounded-xl border border-dashed border-blue-200 p-6 text-center text-sm text-slate-500">
              No doses scheduled for today yet. Add a medicine and set reminder schedules to begin.
            </div>
          ) : (
            <div className="space-y-3">
              {todayDoses.map((dose) => {
                const resolved = dose.status === "taken" || dose.status === "skipped";
                return (
                  <div
                    key={dose.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-blue-50/40 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">
                          {dose.medicines?.name ?? "Medicine"}
                        </span>
                        <Badge
                          variant={
                            dose.status === "taken"
                              ? "green"
                              : dose.status === "unconfirmed"
                                ? "amber"
                                : dose.status === "skipped"
                                  ? "red"
                                  : "blue"
                          }
                        >
                          {dose.status === "unconfirmed" ? "Unconfirmed (Unknown)" : dose.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {dose.reminder_schedules?.label ?? "Scheduled Dose"} •{" "}
                        {dose.medicines?.prescribed_dosage} •{" "}
                        {formatDateTimeInTz(dose.scheduled_for, timezone, { timeStyle: "short" })}
                      </p>
                      {dose.confirmed_at && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400">
                          Confirmed at {formatDateTimeInTz(dose.confirmed_at, timezone)}
                        </p>
                      )}
                    </div>

                    {!resolved && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="success"
                          loading={busyId === dose.id}
                          onClick={() => handleConfirm(dose.id, "taken")}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {REMINDER_ACTIONS.TAKEN}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === dose.id}
                          onClick={() => handleConfirm(dose.id, "snoozed")}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {REMINDER_ACTIONS.SNOOZE}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Interactive Charts + Stock Status */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily Dose Activity (Last 7 Days)</CardTitle>
            <CardDescription>Confirmed taken vs unconfirmed/skipped</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyAdherence.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="taken" name="Taken" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="unconfirmed" name="Unconfirmed" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skipped" name="Skipped" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Weekly Adherence Trend (%)</CardTitle>
            <CardDescription>Daily confirmation rate over the past week</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyAdherence.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="adherencePercent"
                  name="Adherence %"
                  stroke="#2563eb"
                  fill="#93c5fd"
                  fillOpacity={0.35}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-blue-600" />
              Medicine Stock Status
            </CardTitle>
            <CardDescription>
              {lowStockMeds.length > 0
                ? `${lowStockMeds.length} medicine(s) need refill attention`
                : "All active medicine stocks look healthy"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeMedicines.length === 0 ? (
              <p className="text-sm text-slate-500">No active medicines tracked.</p>
            ) : (
              activeMedicines.slice(0, 6).map((med) => {
                const status = getStockStatus(med);
                return (
                  <Link
                    key={med.id}
                    href={`/medicines/${med.id}`}
                    className="flex items-center justify-between rounded-xl border border-slate-100 p-2.5 text-sm hover:bg-blue-50/50 dark:border-slate-800 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{med.name}</p>
                      <p className="text-xs text-slate-500">
                        Alert threshold: {med.low_stock_threshold} {med.stock_unit}
                      </p>
                    </div>
                    <Badge
                      variant={
                        status === "out_of_stock"
                          ? "red"
                          : status === "low_stock"
                            ? "amber"
                            : "green"
                      }
                    >
                      {status !== "healthy" && <AlertTriangle className="h-3 w-3" />}
                      {med.stock_quantity} {med.stock_unit}
                    </Badge>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
