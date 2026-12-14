import React from "react";
import Link from "next/link";
import { Activity } from "lucide-react";
import { MEDICAL_SAFETY_DISCLAIMER } from "@/lib/security/safety";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-br from-[#eff6ff] via-white to-[#e0f2fe] px-4 py-8 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="mx-auto w-full max-w-md space-y-6">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            MediCare
          </span>
        </Link>
        {children}
      </div>

      <p className="mx-auto mt-8 max-w-lg text-center text-xs text-slate-500 dark:text-slate-400">
        {MEDICAL_SAFETY_DISCLAIMER}
      </p>
    </div>
  );
}
