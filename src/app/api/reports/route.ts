import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { enrichDoseLogs, getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { sanitizeCsvCell } from "@/lib/utils";
import { calculateAdherenceSummary } from "@/lib/analytics/adherence";
import type { DoseLogRow, ProfileRow } from "@/types/database";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") || "json";
  const days = Math.min(365, Math.max(7, Number(searchParams.get("days") || 30)));

  const sinceIso = new Date(Date.now() - days * 86400_000).toISOString();
  const db = await getDbReady();

  const [profile, rawDoses] = await Promise.all([
    db
      .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
      .findOne({ id: user.id }, { projection: { _id: 0, full_name: 1, email: 1, timezone: 1 } }),
    db
      .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
      .find(
        { owner_id: user.id, scheduled_for: { $gte: sinceIso } },
        { projection: { _id: 0 } }
      )
      .sort({ scheduled_for: -1 })
      .toArray(),
  ]);

  const list = await enrichDoseLogs(rawDoses);
  const summary = calculateAdherenceSummary(list, profile?.timezone || "Asia/Kolkata");

  if (format === "csv") {
    const header = [
      "Medicine",
      "Prescribed Dosage",
      "Schedule Label",
      "Scheduled For",
      "Confirmed At",
      "Status",
      "Notes",
    ]
      .map(sanitizeCsvCell)
      .join(",");

    const lines = list.map((row) =>
      [
        row.medicines?.name ?? "Medicine",
        row.medicines?.prescribed_dosage ?? "",
        row.reminder_schedules?.label ?? "",
        row.scheduled_for,
        row.confirmed_at ?? "",
        row.status,
        row.notes ?? "",
      ]
        .map(sanitizeCsvCell)
        .join(",")
    );

    const csv = [header, ...lines].join("\r\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="medicare-adherence-report-${days}d.csv"`,
      },
    });
  }

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    periodDays: days,
    patient: profile,
    summary,
    doseLogs: list,
  });
}
