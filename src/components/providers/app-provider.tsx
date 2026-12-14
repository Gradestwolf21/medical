"use client";

import React, { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import type { SupportedLanguage, ThemePreference } from "@/types/database";
import { getDictionary, type TranslationKeys } from "@/lib/i18n/dictionaries";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

interface ToastItem {
  id: string;
  title: string;
  variant: "success" | "error" | "info";
}

interface AppContextValue {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  resolvedTheme: "light" | "dark";
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: TranslationKeys;
  toast: (title: string, variant?: ToastItem["variant"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const prefListeners = new Set<() => void>();
function emitPrefChange() {
  prefListeners.forEach((cb) => cb());
}
function subscribePrefs(cb: () => void) {
  prefListeners.add(cb);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", cb);
  }
  return () => {
    prefListeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", cb);
    }
  };
}

function readStoredTheme(): ThemePreference {
  try {
    const val = window.localStorage?.getItem?.("medicare_theme");
    if (val === "light" || val === "dark" || val === "system") return val;
  } catch {
    // ignore
  }
  return "light";
}

function readStoredLang(): SupportedLanguage {
  try {
    const val = window.localStorage?.getItem?.("medicare_lang");
    if (val === "en" || val === "hi" || val === "ta") return val;
  } catch {
    // ignore
  }
  return "en";
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore<ThemePreference>(
    subscribePrefs,
    readStoredTheme,
    () => "light"
  );
  const language = useSyncExternalStore<SupportedLanguage>(
    subscribePrefs,
    readStoredLang,
    () => "en"
  );
  const [systemDark, setSystemDark] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const resolvedTheme: "light" | "dark" =
    theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);

  const setTheme = useCallback((next: ThemePreference) => {
    try {
      window.localStorage?.setItem?.("medicare_theme", next);
    } catch {
      // ignore
    }
    emitPrefChange();
  }, []);

  const setLanguage = useCallback((next: SupportedLanguage) => {
    try {
      window.localStorage?.setItem?.("medicare_lang", next);
    } catch {
      // ignore
    }
    emitPrefChange();
  }, []);

  const toast = useCallback((title: string, variant: ToastItem["variant"] = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, title, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const t = getDictionary(language);

  return (
    <AppContext.Provider
      value={{ theme, setTheme, resolvedTheme, language, setLanguage, t, toast }}
    >
      {children}

      {/* Accessible Toast Region */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {item.variant === "success" && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            {item.variant === "error" && (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span className="flex-1">{item.title}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== item.id))}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
