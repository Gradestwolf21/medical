"use client";

import React, { useMemo, useState } from "react";
import { Calendar as CalendarIcon, Check, Clock, SkipForward } from "lucide-react";
import type { DoseLogWithMedicine } from "@/types/domain";
import { formatDateTimeInTz } from "@/lib/utils";
import { REMINDER_ACTIONS, REMINDER_PROMPT_TITLE } from "@/lib/security/safety";
import { useApp } from "@/components/providers/app-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function CalendarClient({
  initialDoses,
  timezone,
}: {
  initialDoses: DoseLogWithMedicine[];
  timezone: string;
}) {
  const { toast } = useApp();
  const [doses, setDoses] = useState<DoseLogWithMedicine[]>(initialDoses);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date())
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs] = useState<number>(() => Date.now());

  const groupedByDate = useMemo(() => {
    const map = new Map<string, DoseLogWithMedicine[]>();
    for (const d of doses) {
      const dateKey = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(
        new Date(d.scheduled_for)
      );
      const list = map.get(dateKey) ?? [];
      list.push(d);
      map.set(dateKey, list);
    }
    return map;
  }, [doses, timezone]);

  // 14-day window starting 3 days ago
  const calendarDays = useMemo(() => {
    const days: string[] = [];
    for (let i = -3; i <= 10; i++) {
      const dt = new Date(nowMs + i * 24 * 60 * 60 * 1000);
      days.push(new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(dt));
    }
    return days;
  }, [timezone, nowMs]);

  const selectedDoses = groupedByDate.get(selectedDate) ?? [];

  const handleAction = async (
    doseId: string,
    action: "taken" | "snoozed" | "skipped"
  ) => {
    setBusyId(doseId);
    try {
      const res = await fetch(`/api/doses/${doseId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, snooze_minutes: 15 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      const updated = data.result?.dose;
      if (updated) {
        setDoses((prev) =>
          prev.map((d) => (d.id === doseId ? { ...d, ...updated } : d))
        );
      }
      toast(
        action === "taken"
          ? "Dose confirmed as taken"
          : action === "snoozed"
            ? "Snoozed for 15 minutes"
            : "Dose marked as skipped",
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-blue-600" />
            14-Day Medication Schedule Strip
          </CardTitle>
          <CardDescription>
            Select any date to inspect scheduled reminders and confirm or snooze doses.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
            {calendarDays.map((dateStr) => {
              const items = groupedByDate.get(dateStr) ?? [];
              const takenCount = items.filter((i) => i.status === "taken").length;
              const isSelected = dateStr === selectedDate;
              const dt = new Date(`${dateStr}T12:00:00Z`);
              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    isSelected
                      ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                      : "border-blue-100 bg-blue-50/40 hover:bg-blue-50 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-800"
                  }`}
                >
                  <p className="text-[11px] font-medium opacity-80">
                    {dt.toLocaleDateString("en-US", { weekday: "short" })}
                  </p>
                  <p className="text-base font-bold">
                    {dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                  <p className="mt-1 text-[11px] opacity-90">
                    {items.length} dose(s) • {takenCount} taken
                  </p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Scheduled Doses for {selectedDate}</CardTitle>
          <CardDescription>{REMINDER_PROMPT_TITLE}</CardDescription>
        </CardHeader>
        <CardContent>
          {selectedDoses.length === 0 ? (
            <p className="text-sm text-slate-500">No reminders scheduled for this date.</p>
          ) : (
            <div className="space-y-3">
              {selectedDoses.map((dose) => {
                const isResolved = dose.status === "taken" || dose.status === "skipped";
                return (
                  <div
                    key={dose.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-semibold">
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
                      <p className="text-xs text-slate-500">
                        {dose.reminder_schedules?.label ?? "Dose"} •{" "}
                        {dose.medicines?.prescribed_dosage} • Scheduled:{" "}
                        {formatDateTimeInTz(dose.scheduled_for, timezone, { timeStyle: "short" })}
                      </p>
                      {dose.confirmed_at && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400">
                          Confirmed at {formatDateTimeInTz(dose.confirmed_at, timezone)}
                        </p>
                      )}
                    </div>

                    {!isResolved && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="success"
                          loading={busyId === dose.id}
                          onClick={() => handleAction(dose.id, "taken")}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {REMINDER_ACTIONS.TAKEN}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === dose.id}
                          onClick={() => handleAction(dose.id, "snoozed")}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {REMINDER_ACTIONS.SNOOZE}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === dose.id}
                          onClick={() => handleAction(dose.id, "skipped")}
                        >
                          <SkipForward className="h-3.5 w-3.5" />
                          Skip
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
    </div>
  );
}
