"use client";

import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

type Step = "profile" | "length" | "finish" | "qty";

type Props = {
  active: Step;
  className?: string;
};

const STEPS: Step[] = ["profile", "length", "finish", "qty"];

const STEP_KEYS: Record<Step, string> = {
  profile: "catalog.stepProfile",
  length: "catalog.stepLength",
  finish: "catalog.stepFinish",
  qty: "product.stepQty",
};

export function SelectionSteps({ active, className }: Props) {
  const { t } = useI18n();
  const activeIndex = STEPS.indexOf(active);

  return (
    <ol
      className={cn(
        "flex flex-wrap items-center gap-2 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.16em]",
        className
      )}
      aria-label={t("hero.coords")}
    >
      {STEPS.map((step, index) => {
        const isActive = step === active;
        const isDone = index < activeIndex;
        return (
          <li key={step} className="flex items-center gap-2">
            {index > 0 && (
              <span className="text-[color:var(--color-mute)]" aria-hidden>
                →
              </span>
            )}
            <span
              className={cn(
                "rounded-full px-2.5 py-1 transition",
                isActive
                  ? "bg-[color:var(--color-brass)] text-[color:var(--color-ink)]"
                  : isDone
                    ? "text-[color:var(--color-brass)]"
                    : "text-[color:var(--color-mute)]"
              )}
            >
              {t(STEP_KEYS[step])}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
