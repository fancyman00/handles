"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { FINISHES } from "@/lib/handles";
import { Reveal } from "@/components/Reveal";
import { useI18n } from "@/lib/i18n/provider";

export function FinishLibrary() {
  const { t } = useI18n();
  const [active, setActive] = useState(FINISHES[0].id);
  const finish = FINISHES.find((f) => f.id === active)!;

  return (
    <section
      id="finishes"
      className="relative border-t border-[color:var(--color-ink-3)] py-28 md:py-40"
    >
      <div className="mx-auto max-w-[1600px] px-6 md:px-12">
        <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
          <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
          {t("finishLibrary.kicker")}
        </p>

        <Reveal>
          <h2 className="max-w-4xl font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-7xl">
            {t("finishLibrary.titleA")}{" "}
            <em className="italic text-brass-gradient">
              {t("finishLibrary.titleEm")}
            </em>
            {t("finishLibrary.titleB")}
          </h2>
        </Reveal>

        <div className="mt-16 grid grid-cols-1 items-start gap-10 md:grid-cols-12">
          <div className="md:col-span-7">
            <motion.div
              key={active}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="relative aspect-[4/3] overflow-hidden rounded-sm border border-[color:var(--color-ink-3)]"
              style={{
                background: `radial-gradient(140% 90% at 30% 20%, ${lightenHex(finish.hex, 40)} 0%, ${finish.hex} 35%, ${darkenHex(finish.hex, 40)} 75%, ${darkenHex(finish.hex, 55)} 100%)`,
              }}
            >
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-30 mix-blend-overlay"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(180deg, rgba(255,255,255,0.15) 0px, rgba(0,0,0,0.15) 1px, rgba(255,255,255,0.10) 2px, rgba(0,0,0,0.05) 3px)",
                }}
              />

              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "120%" }}
                transition={{
                  duration: 2.2,
                  ease: "easeInOut",
                  repeat: Infinity,
                  repeatDelay: 2,
                }}
                className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent"
              />

              <div className="absolute left-6 top-6 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-ink)] mix-blend-hard-light">
                <div>{t(`finishes.${active}`)}</div>
                <div className="mt-1 text-[color:var(--color-ink-2)]">
                  {t(`finishes.${active}Origin`)}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.5 }}
                  className="absolute bottom-6 left-6 right-6 flex items-end justify-between font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-ink)] mix-blend-hard-light"
                >
                  <div>
                    <div className="font-[family-name:var(--font-editorial)] text-4xl italic normal-case tracking-tight">
                      {active}
                    </div>
                    <div className="mt-2">{t(`finishes.${active}Changes`)}</div>
                  </div>
                  <div className="text-right">
                    <div>{t("finishLibrary.maturation")}</div>
                    <div className="font-[family-name:var(--font-editorial)] text-2xl italic normal-case tracking-tight">
                      {t(`finishes.${active}Years`)}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          <div className="md:col-span-5 md:pl-6">
            <ul className="space-y-1">
              {FINISHES.map((f) => {
                const activeMatch = f.id === active;
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(f.id)}
                      onFocus={() => setActive(f.id)}
                      onClick={() => setActive(f.id)}
                      className={`group flex w-full items-center gap-4 border-b py-5 text-left transition ${
                        activeMatch
                          ? "border-[color:var(--color-brass)]"
                          : "border-[color:var(--color-ink-3)]"
                      }`}
                    >
                      <span
                        className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                          activeMatch
                            ? "border-[color:var(--color-brass)]"
                            : "border-[color:var(--color-ink-3)]"
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-full"
                          style={{ background: f.hex }}
                        />
                      </span>
                      <span
                        className={`flex-1 font-[family-name:var(--font-editorial)] text-2xl italic tracking-tight transition ${
                          activeMatch
                            ? "text-[color:var(--color-bone)]"
                            : "text-[color:var(--color-bone-3)]"
                        }`}
                      >
                        {t(`finishes.${f.id}`)}
                      </span>
                      <span
                        className={`font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] transition ${
                          activeMatch
                            ? "text-[color:var(--color-brass)]"
                            : "text-[color:var(--color-mute)]"
                        }`}
                      >
                        / 0{FINISHES.indexOf(f) + 1}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 max-w-sm font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-3)]">
              {t("finishLibrary.hoverHint")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function lightenHex(hex: string, amt: number) {
  return shift(hex, amt);
}
function darkenHex(hex: string, amt: number) {
  return shift(hex, -amt);
}
function shift(hex: string, amt: number) {
  const n = hex.replace("#", "");
  const r = clamp(parseInt(n.slice(0, 2), 16) + amt);
  const g = clamp(parseInt(n.slice(2, 4), 16) + amt);
  const b = clamp(parseInt(n.slice(4, 6), 16) + amt);
  return `#${r.toString(16).padStart(2, "0")}${g
    .toString(16)
    .padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}
function clamp(v: number) {
  return Math.max(0, Math.min(255, v));
}
