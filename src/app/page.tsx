import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BellRing,
  CalendarCheck,
  Camera,
  CheckCircle2,
  HeartHandshake,
  Lock,
  PackageCheck,
  ShieldCheck,
  Users,
} from "lucide-react";
import { MEDICAL_SAFETY_DISCLAIMER, DPDP_PRIVACY_SUMMARY } from "@/lib/security/safety";

export default function LandingPage() {
  const features = [
    {
      icon: BellRing,
      title: "Smart Multi-Dose Reminders",
      description:
        "Schedule Morning, Afternoon, and Night doses across time zones with explicit 'I Have Taken It' and 'Remind Me Later' confirmations.",
    },
    {
      icon: HeartHandshake,
      title: "Family Escalation Alerts",
      description:
        "If a dose stays unconfirmed after a 15-minute follow-up and your chosen waiting period, trusted family members receive a gentle check-in alert.",
    },
    {
      icon: Camera,
      title: "Verified Medicine Photo OCR",
      description:
        "Snap or upload a medicine strip photo to extract label text as a draft—always requiring your verification and doctor's prescribed dosage.",
    },
    {
      icon: PackageCheck,
      title: "Automatic Stock & Refill Alerts",
      description:
        "Track remaining tablets or doses automatically on each confirmation and receive low-stock alerts before running out.",
    },
    {
      icon: CalendarCheck,
      title: "Calendar & Adherence Analytics",
      description:
        "Inspect daily, weekly, and monthly medication adherence charts, full dose logs, and downloadable health reports.",
    },
    {
      icon: Lock,
      title: "Consent-First DPDP Privacy",
      description:
        "Built for India's DPDP framework with row-level database security, minimal data sharing controls, data export, and account deletion.",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f4f9ff] via-white to-[#f0f7ff] text-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-blue-100/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">MediCare</span>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
              <ShieldCheck className="h-4 w-4" />
              Smart Medicine Reminder & Family Notification Platform
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              Never navigate medication routines{" "}
              <span className="text-blue-600 dark:text-sky-400">alone.</span>
            </h1>

            <p className="max-w-xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
              MediCare helps individuals stay on top of prescribed medicines with reliable reminders,
              automatic stock tracking, and consent-based family escalation alerts when a dose goes
              unconfirmed.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-blue-700"
              >
                Create Free Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-6 py-3 text-base font-semibold text-blue-700 transition hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800"
              >
                Open Dashboard
              </Link>
            </div>

            <div className="flex flex-wrap gap-6 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Individual, Family & Caregiver Roles
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Server-Side Background Schedules
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                DPDP Privacy Controls
              </span>
            </div>
          </div>

          {/* Interactive Flow Preview Card */}
          <div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-xl shadow-blue-900/5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                  How Family Escalation Works
                </p>
                <h2 className="text-lg font-bold">Example 8:00 AM Morning Routine</h2>
              </div>
              <Users className="h-6 w-6 text-blue-600 dark:text-sky-400" />
            </div>

            <ol className="space-y-4">
              {[
                {
                  time: "8:00 AM",
                  title: "Primary Dose Reminder",
                  detail:
                    "\"Time to take your medicine! Please confirm whether you have taken it.\" — with 'I Have Taken It' and 'Remind Me Later'.",
                },
                {
                  time: "8:15 AM",
                  title: "Automatic 15-Minute Follow-Up",
                  detail:
                    "If still unconfirmed, MediCare sends a gentle follow-up notification across push, in-app, and email.",
                },
                {
                  time: "8:30 AM",
                  title: "Trusted Family Member Check-In",
                  detail:
                    "After your configured waiting period, selected family members receive a privacy-safe alert without unnecessary medical details.",
                },
              ].map((step) => (
                <li
                  key={step.time}
                  className="flex gap-4 rounded-2xl border border-blue-50 bg-blue-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <span className="h-fit shrink-0 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white">
                    {step.time}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {step.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {step.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">
            Built for Safety, Reliability & Peace of Mind
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Every workflow respects medical safety boundaries and patient consent.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-sky-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Safety & DPDP Footer */}
      <footer className="border-t border-blue-100 bg-white/80 py-10 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl space-y-4 px-4 text-xs text-slate-600 dark:text-slate-400 sm:px-6 lg:px-8">
          <p>
            <strong className="text-slate-800 dark:text-slate-200">Medical Safety Notice:</strong>{" "}
            {MEDICAL_SAFETY_DISCLAIMER}
          </p>
          <p>
            <strong className="text-slate-800 dark:text-slate-200">Privacy & DPDP Compliance:</strong>{" "}
            {DPDP_PRIVACY_SUMMARY}
          </p>
          <p className="pt-2 text-slate-400">
            © {new Date().getFullYear()} MediCare – Smart Medicine Reminder and Family Notification Platform.
          </p>
        </div>
      </footer>
    </div>
  );
}
