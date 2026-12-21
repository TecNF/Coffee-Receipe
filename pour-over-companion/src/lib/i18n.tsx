"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { en, ja, zh, type DictKey } from "@/lib/dictionaries";

export type { DictKey };
export type Lang = "en" | "zh" | "ja";

const DICTS: Record<Lang, Record<DictKey, string>> = { en, zh, ja };
const STORAGE_KEY = "app-lang";

export const LANG_LABELS: Record<Lang, string> = { en: "EN", zh: "繁", ja: "日本語" };

type Vars = Record<string, string | number>;

interface I18nValue {
  lang: Lang;
  t: (key: DictKey, vars?: Vars) => string;
  setLang: (lang: Lang) => void;
  /** BCP-47 tag for Intl formatters. */
  locale: string;
}

const I18nContext = createContext<I18nValue | null>(null);

function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Current language as a sync external store (localStorage-backed). */
const langListeners = new Set<() => void>();

function subscribeLang(cb: () => void): () => void {
  langListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    langListeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function readLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "zh" || saved === "ja") return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = navigator.language.toLowerCase();
  if (nav.startsWith("ja")) return "ja";
  if (nav.startsWith("zh")) return "zh";
  return "en";
}

function getServerLang(): Lang {
  return "en";
}

function writeLang(next: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* storage unavailable */
  }
  langListeners.forEach((l) => l());
}

export function I18nProvider({ children }: { children: ReactNode }) {
  // SSR renders English; after hydration the store re-renders with the
  // saved preference — no effect-driven setState, no mismatch.
  const lang = useSyncExternalStore(subscribeLang, readLang, getServerLang);

  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-Hant" : lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => writeLang(next), []);

  const locale = lang === "zh" ? "zh-Hant-TW" : lang === "ja" ? "ja-JP" : "en-US";

  const t = useCallback(
    (key: DictKey, vars?: Vars) => interpolate(DICTS[lang][key] ?? en[key] ?? key, vars),
    [lang]
  );

  const value = useMemo<I18nValue>(() => ({ lang, t, setLang, locale }), [lang, t, setLang, locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
