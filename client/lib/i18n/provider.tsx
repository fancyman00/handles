"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DICT } from "./dict";
import { LOCALES, type Locale } from "./types";

type I18nCtx = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  tList: (key: string) => string[];
};

const Ctx = createContext<I18nCtx | null>(null);

const STORAGE_KEY = "lonso.locale";

function resolveKey(tree: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object") {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, tree);
}

function interpolate(str: string, vars?: Record<string, string | number>) {
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (_, k) =>
    k in vars ? String(vars[k]) : `{${k}}`
  );
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ru");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (stored && LOCALES.includes(stored)) {
      setLocaleState(stored);
    } else {
      const navLang = navigator.language.toLowerCase();
      if (navLang.startsWith("en")) setLocaleState("en");
      else setLocaleState("ru");
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }, [locale, ready]);

  const setLocale = useCallback((l: Locale) => setLocaleState(l), []);

  const value = useMemo<I18nCtx>(() => {
    return {
      locale,
      setLocale,
      t: (key, vars) => {
        const v = resolveKey(DICT[locale], key);
        if (typeof v === "string") return interpolate(v, vars);
        const en = resolveKey(DICT.en, key);
        if (typeof en === "string") return interpolate(en, vars);
        return key;
      },
      tList: (key) => {
        const v = resolveKey(DICT[locale], key);
        if (Array.isArray(v)) return v as string[];
        const en = resolveKey(DICT.en, key);
        return Array.isArray(en) ? (en as string[]) : [];
      },
    };
  }, [locale, setLocale]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const ctx = useContext(Ctx);
  if (!ctx) {
    return {
      locale: "ru" as Locale,
      setLocale: () => {},
      t: (key: string) => key,
      tList: () => [] as string[],
    };
  }
  return ctx;
}
