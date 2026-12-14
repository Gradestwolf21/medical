"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Clock, Pill, PlusCircle, Search } from "lucide-react";
import type { MedicineWithSchedules } from "@/types/domain";
import { getStockStatus } from "@/lib/analytics/adherence";
import { formatTime12h } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";

export function MedicineListClient({
  medicines,
}: {
  medicines: MedicineWithSchedules[];
}) {
  const [tab, setTab] = useState<"active" | "completed" | "all">("active");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const filtered = useMemo(() => {
    return medicines.filter((med) => {
      if (tab === "active" && med.status !== "active") return false;
      if (tab === "completed" && med.status !== "completed" && med.status !== "paused")
        return false;
      if (typeFilter !== "all" && med.medicine_type !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          med.name.toLowerCase().includes(q) ||
          med.prescribed_dosage.toLowerCase().includes(q) ||
          (med.prescribed_by ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [medicines, tab, search, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(["active", "completed", "all"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium capitalize transition cursor-pointer ${
                tab === t
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-blue-50 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {t === "completed" ? "Completed & Paused" : t}
            </button>
          ))}
        </div>

        <Link
          href="/medicines/new"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <PlusCircle className="h-4 w-4" />
          Add Medicine
        </Link>
      </div>

      {/* Search & Filter */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by medicine name, dosage, or doctor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="all">All Types</option>
          <option value="tablet">Tablet</option>
          <option value="capsule">Capsule</option>
          <option value="syrup">Syrup</option>
          <option value="injection">Injection</option>
          <option value="drops">Drops</option>
          <option value="inhaler">Inhaler</option>
          <option value="cream">Cream</option>
          <option value="other">Other</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Pill className="mx-auto h-10 w-10 text-blue-300" />
            <p className="mt-3 text-base font-semibold">No medicines found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try changing filters or add a prescribed medicine to start tracking reminders.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((med) => {
            const stockState = getStockStatus(med);
            const activeSchedules = (med.reminder_schedules ?? []).filter((s) => s.is_active);
            return (
              <Link key={med.id} href={`/medicines/${med.id}`} className="group block">
                <Card className="h-full transition group-hover:-translate-y-0.5 group-hover:border-blue-300 group-hover:shadow-md">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="group-hover:text-blue-600">{med.name}</CardTitle>
                        <p className="mt-0.5 text-xs font-medium text-slate-500">
                          {med.prescribed_dosage}
                        </p>
                      </div>
                      <Badge
                        variant={
                          med.status === "active"
                            ? "blue"
                            : med.status === "completed"
                              ? "green"
                              : "slate"
                        }
                      >
                        {med.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="slate" className="capitalize">
                        {med.medicine_type}
                      </Badge>
                      {stockState === "out_of_stock" && (
                        <Badge variant="red">
                          <AlertTriangle className="h-3 w-3" /> Out of stock
                        </Badge>
                      )}
                      {stockState === "low_stock" && (
                        <Badge variant="amber">
                          <AlertTriangle className="h-3 w-3" /> Low stock ({med.stock_quantity}{" "}
                          {med.stock_unit})
                        </Badge>
                      )}
                      {stockState === "healthy" && (
                        <Badge variant="green">
                          Stock: {med.stock_quantity} {med.stock_unit}
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1 text-slate-600 dark:text-slate-300">
                      <p className="flex items-center gap-1.5 font-medium">
                        <Clock className="h-3.5 w-3.5 text-blue-600" />
                        {activeSchedules.length > 0
                          ? activeSchedules
                              .map((s) => `${formatTime12h(s.reminder_time)} (${s.label})`)
                              .join(" • ")
                          : "No active reminder schedules yet"}
                      </p>
                      <p className="text-slate-500">
                        Course: {med.start_date} {med.end_date ? `→ ${med.end_date}` : "(Ongoing)"}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
