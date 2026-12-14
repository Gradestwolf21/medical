import { describe, expect, it } from "vitest";
import { calculateAdherenceSummary, getStockStatus } from "@/lib/analytics/adherence";
import { sanitizeCsvCell } from "@/lib/utils";
import { parseMedicineLabelText } from "@/lib/ocr/medicine-ocr";
import { checkRateLimit, clearRateLimitStoreForTests } from "@/lib/security/rate-limit";

describe("Analytics, Stock, OCR & Security Utilities", () => {
  it("calculates adherence percentage and daily breakdown accurately", () => {
    const summary = calculateAdherenceSummary([
      { scheduled_for: "2026-12-07T02:30:00Z", status: "taken" },
      { scheduled_for: "2026-12-07T14:30:00Z", status: "unconfirmed" },
      { scheduled_for: "2026-12-08T02:30:00Z", status: "taken" },
      { scheduled_for: "2026-12-08T08:30:00Z", status: "taken" },
    ]);

    expect(summary.totalDoses).toBe(4);
    expect(summary.takenCount).toBe(3);
    expect(summary.unconfirmedCount).toBe(1);
    expect(summary.adherencePercent).toBe(75);
    expect(summary.dailySeries).toHaveLength(2);
  });

  it("classifies stock status thresholds accurately", () => {
    expect(getStockStatus({ stock_quantity: 0, low_stock_threshold: 5 })).toBe("out_of_stock");
    expect(getStockStatus({ stock_quantity: 5, low_stock_threshold: 5 })).toBe("low_stock");
    expect(getStockStatus({ stock_quantity: 20, low_stock_threshold: 5 })).toBe("healthy");
  });

  it("sanitizes spreadsheet formula prefixes in CSV cells", () => {
    expect(sanitizeCsvCell("=CMD()")).toBe("\"'=CMD()\"");
    expect(sanitizeCsvCell("Metformin")).toBe("\"Metformin\"");
  });

  it("extracts OCR draft suggestions with verification disclaimer", () => {
    const ocr = parseMedicineLabelText("Rx\nMETFORMIN HYDROCHLORIDE\n500 mg Tablets\nBatch 123");
    expect(ocr.suggestedName).toBe("METFORMIN HYDROCHLORIDE");
    expect(ocr.suggestedStrength).toBe("500 mg");
    expect(ocr.confidenceNote).toContain("Verify");
  });

  it("enforces sliding-window rate limits", () => {
    clearRateLimitStoreForTests();
    const key = "test:ip";
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});
