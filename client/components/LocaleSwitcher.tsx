"use client";

import { LOCALES, LOCALE_META } from "@/lib/i18n/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export function LocaleSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useI18n();

  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-[2px] border border-[color:var(--color-ink-3)] p-0.5",
        compact && "scale-90"
      )}
      role="group"
      aria-label={locale === "ru" ? "Язык" : "Language"}
    >
      {LOCALES.map((l) => {
        const active = locale === l;
        return (
          <button
            key={l}
            type="button"
            onClick={() => setLocale(l)}
            aria-pressed={active}
            className={cn(
              "relative rounded-[2px] px-2 py-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em] transition",
              active
                ? "bg-[color:var(--color-brass)] text-[color:var(--color-ink)]"
                : "text-[color:var(--color-bone-2)] hover:text-[color:var(--color-brass)]"
            )}
            title={LOCALE_META[l].label}
          >
            {LOCALE_META[l].native}
          </button>
        );
      })}
    </div>
  );
}
