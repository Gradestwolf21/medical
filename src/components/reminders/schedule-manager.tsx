"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Clock, Plus, Trash2 } from "lucide-react";
import type { ReminderScheduleRow } from "@/types/database";
import { formatTime12h } from "@/lib/utils";
import { useApp } from "@/components/providers/app-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const PRESETS = [
  { label: "Morning medicine", time: "08:00" },
  { label: "Afternoon medicine", time: "14:00" },
  { label: "Night medicine", time: "20:00" },
];

export function ScheduleManager({
  medicineId,
  defaultStartDate,
  defaultEndDate,
  defaultTimezone,
  initialSchedules,
}: {
  medicineId: string;
  defaultStartDate: string;
  defaultEndDate: string | null;
  defaultTimezone: string;
  initialSchedules: ReminderScheduleRow[];
}) {
  const router = useRouter();
  const { toast } = useApp();
  const [schedules, setSchedules] = useState<ReminderScheduleRow[]>(initialSchedules);
  const [label, setLabel] = useState("Morning medicine");
  const [time, setTime] = useState("08:00");
  const [repeatMode, setRepeatMode] = useState<"daily" | "selected_days">("daily");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [units, setUnits] = useState("1");
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleDay = (day: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicine_id: medicineId,
          label,
          reminder_time: time,
          repeat_mode: repeatMode,
          days_of_week: repeatMode === "daily" ? [0, 1, 2, 3, 4, 5, 6] : daysOfWeek,
          dosage_units_per_intake: Number(units) || 1,
          start_date: startDate,
          end_date: endDate || null,
          timezone: defaultTimezone || "Asia/Kolkata",
          is_active: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create schedule");
        return;
      }

      setSchedules((prev) => [...prev, data.schedule]);
      toast("Reminder schedule added and upcoming doses generated", "success");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save schedule");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (sched: ReminderScheduleRow) => {
    const res = await fetch("/api/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: sched.id, is_active: !sched.is_active }),
    });
    if (res.ok) {
      const data = await res.json();
      setSchedules((prev) => prev.map((s) => (s.id === sched.id ? data.schedule : s)));
      toast(data.schedule.is_active ? "Reminder enabled" : "Reminder paused", "info");
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/schedules?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      toast("Reminder schedule deleted", "info");
      router.refresh();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-blue-600" />
          Reminder Schedules
        </CardTitle>
        <CardDescription>
          Add multiple daily reminders (e.g., 8:00 AM, 2:00 PM, 8:00 PM) or specific days of the week.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {schedules.length === 0 ? (
          <p className="rounded-xl border border-dashed border-blue-200 p-4 text-sm text-slate-500">
            No reminders scheduled yet for this medicine.
          </p>
        ) : (
          <div className="space-y-2.5">
            {schedules.map((sched) => (
              <div
                key={sched.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/40 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-blue-600" />
                    <span className="font-semibold">{formatTime12h(sched.reminder_time)}</span>
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      — {sched.label}
                    </span>
                    <Badge variant={sched.is_active ? "green" : "slate"}>
                      {sched.is_active ? "Active" : "Paused"}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {sched.repeat_mode === "daily"
                      ? "Repeats daily"
                      : `Days: ${sched.days_of_week.map((d) => DAY_NAMES[d]).join(", ")}`}{" "}
                    • {sched.dosage_units_per_intake} unit(s) per confirmation • {sched.timezone}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggle(sched)}
                  >
                    {sched.is_active ? "Pause" : "Resume"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label="Delete schedule"
                    onClick={() => handleDelete(sched.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleAdd}
          className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Add New Reminder Time</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.time}
                  type="button"
                  onClick={() => {
                    setLabel(p.label);
                    setTime(p.time);
                  }}
                  className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300 cursor-pointer"
                >
                  {formatTime12h(p.time)} • {p.label.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <Label htmlFor="sched_label">Reminder Label</Label>
              <Input
                id="sched_label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="sched_time">Time</Label>
              <Input
                id="sched_time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="sched_units">Stock Units/Dose</Label>
              <Input
                id="sched_units"
                type="number"
                step="0.5"
                min="0.5"
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="sched_repeat">Repeat</Label>
              <Select
                id="sched_repeat"
                value={repeatMode}
                onChange={(e) => setRepeatMode(e.target.value as "daily" | "selected_days")}
              >
                <option value="daily">Daily</option>
                <option value="selected_days">Selected Days</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="sched_start">Start Date</Label>
              <Input
                id="sched_start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="sched_end">End Date (Optional)</Label>
              <Input
                id="sched_end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          {repeatMode === "selected_days" && (
            <div className="flex flex-wrap gap-2">
              {DAY_NAMES.map((day, idx) => {
                const selected = daysOfWeek.includes(idx);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      selected
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          )}

          <Button type="submit" loading={submitting}>
            <Plus className="h-4 w-4" /> Add Reminder Schedule
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
