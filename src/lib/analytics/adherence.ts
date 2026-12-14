import type { DoseLogRow, MedicineRow } from "@/types/database";
import type { AdherenceSummary, DailyAdherencePoint } from "@/types/domain";

export function calculateAdherenceSummary(
  doses: Array<Pick<DoseLogRow, "scheduled_for" | "status">>,
  timeZone = "Asia/Kolkata"
): AdherenceSummary {
  const dailyMap = new Map<
    string,
    { taken: number; unconfirmed: number; skipped: number; pending: number }
  >();

  let takenCount = 0;
  let pendingCount = 0;
  let unconfirmedCount = 0;
  let skippedCount = 0;

  for (const dose of doses) {
    const dateKey = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(dose.scheduled_for));

    const entry = dailyMap.get(dateKey) ?? {
      taken: 0,
      unconfirmed: 0,
      skipped: 0,
      pending: 0,
    };

    if (dose.status === "taken") {
      takenCount += 1;
      entry.taken += 1;
    } else if (dose.status === "skipped") {
      skippedCount += 1;
      entry.skipped += 1;
    } else if (dose.status === "unconfirmed") {
      unconfirmedCount += 1;
      entry.unconfirmed += 1;
    } else {
      pendingCount += 1;
      entry.pending += 1;
    }

    dailyMap.set(dateKey, entry);
  }

  const resolvedDenominator = takenCount + unconfirmedCount + skippedCount;
  const adherencePercent =
    resolvedDenominator > 0 ? Math.round((takenCount / resolvedDenominator) * 100) : 100;

  const dailySeries: DailyAdherencePoint[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => {
      const denom = counts.taken + counts.unconfirmed + counts.skipped;
      const pct = denom > 0 ? Math.round((counts.taken / denom) * 100) : 100;
      const label = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(new Date(`${date}T12:00:00Z`));
      return {
        date,
        label,
        taken: counts.taken,
        unconfirmed: counts.unconfirmed,
        skipped: counts.skipped,
        pending: counts.pending,
        adherencePercent: pct,
      };
    });

  return {
    totalDoses: doses.length,
    takenCount,
    pendingCount,
    unconfirmedCount,
    skippedCount,
    adherencePercent,
    dailySeries,
  };
}

export function getStockStatus(
  medicine: Pick<MedicineRow, "stock_quantity" | "low_stock_threshold">
): "out_of_stock" | "low_stock" | "healthy" {
  if (medicine.stock_quantity <= 0) return "out_of_stock";
  if (medicine.stock_quantity <= medicine.low_stock_threshold) return "low_stock";
  return "healthy";
}
