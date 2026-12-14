"use client";

import { ShieldCheck } from "lucide-react";
import { MEDICAL_SAFETY_DISCLAIMER } from "@/lib/security/safety";
import { useApp } from "@/components/providers/app-provider";

export function SafetyBanner() {
  const { t } = useApp();

  return (
    <div
      role="note"
      aria-label="Medical safety disclaimer"
      className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50 to-sky-50 px-4 py-3 text-xs text-slate-700 dark:border-blue-900/60 dark:from-slate-900 dark:to-blue-950/40 dark:text-slate-300"
    >
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <p className="leading-relaxed">
          <span className="font-semibold text-blue-900 dark:text-blue-200">
            {t.safetyBannerTitle}:{" "}
          </span>
          {MEDICAL_SAFETY_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}
