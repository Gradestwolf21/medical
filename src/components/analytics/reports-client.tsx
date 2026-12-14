"use client";

import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AdherenceSummary, DoseLogWithMedicine } from "@/types/domain";
import { calculateAdherenceSummary } from "@/lib/analytics/adherence";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function ReportsClient({
  doses30Days,
  timezone,
}: {
  doses30Days: DoseLogWithMedicine[];
  timezone: string;
}) {
  const [range, setRange] = useState<7 | 30>(30);
  const [nowMs] = useState<number>(() => Date.now());

  const filteredDoses = useMemo(() => {
    const cutoff = nowMs - range * 86400_000;
    return doses30Days.filter((d) => new Date(d.scheduled_for).getTime() >= cutoff);
  }, [doses30Days, range, nowMs]);

  const summary: AdherenceSummary = useMemo(
    () => calculateAdherenceSummary(filteredDoses, timezone),
    [filteredDoses, timezone]
  );

  // Consumption history grouped by medicine
  const consumptionByMedicine = useMemo(() => {
    const map = new Map<string, { name: string; taken: number; unconfirmed: number; skipped: number }>();
    for (const d of filteredDoses) {
      const name = d.medicines?.name ?? "Medicine";
      const cur = map.get(name) ?? { name, taken: 0, unconfirmed: 0, skipped: 0 };
      if (d.status === "taken") cur.taken += 1;
      else if (d.status === "unconfirmed") cur.unconfirmed += 1;
      else if (d.status === "skipped") cur.skipped += 1;
      map.set(name, cur);
    }
    return Array.from(map.values());
  }, [filteredDoses]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {([7, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRange(days)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition cursor-pointer ${
                range === days
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-blue-50 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              Last {days} Days
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/reports?format=csv&days=${range}`}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <FileSpreadsheet className="h-4 w-4" /> Download CSV Report
          </a>
          <a
            href={`/api/reports?format=json&days=${range}`}
            download={`medicare-report-${range}d.json`}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300"
          >
            <Download className="h-4 w-4" /> Download JSON
          </a>
          <Button type="button" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print Report
          </Button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Overall Adherence</p>
            <p className="mt-1 text-2xl font-bold text-blue-600">{summary.adherencePercent}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Confirmed Taken</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">{summary.takenCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Unconfirmed (Unknown)</p>
            <p className="mt-1 text-2xl font-bold text-amber-600">{summary.unconfirmedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Skipped</p>
            <p className="mt-1 text-2xl font-bold text-rose-600">{summary.skippedCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Daily Medicine Activity</CardTitle>
            <CardDescription>Taken vs unconfirmed vs skipped doses per day</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.dailySeries}>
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
            <CardTitle>{range === 7 ? "Weekly" : "Monthly"} Adherence Trend (%)</CardTitle>
            <CardDescription>Percentage of confirmed doses across the selected window</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="adherencePercent"
                  name="Adherence %"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Medicine Consumption History</CardTitle>
          <CardDescription>Breakdown of confirmed vs unconfirmed doses per medicine</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {consumptionByMedicine.length === 0 ? (
            <p className="text-sm text-slate-500">No medicine consumption records in this period.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={consumptionByMedicine}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="taken" name="Taken" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="unconfirmed" name="Unconfirmed" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skipped" name="Skipped" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
