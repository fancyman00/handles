"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { Reveal } from "@/components/Reveal";
import { useI18n } from "@/lib/i18n/provider";

export function ProcessSection() {
  const { t } = useI18n();

  const STEPS = [
    { n: "01", key: "s1" },
    { n: "02", key: "s2" },
    { n: "03", key: "s3" },
    { n: "04", key: "s4" },
    { n: "05", key: "s5" },
    { n: "06", key: "s6" },
  ];

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const x = useTransform(scrollYProgress, [0.1, 0.9], ["0%", "-55%"]);

  return (
    <section
      ref={ref}
      className="relative overflow-hidden border-t border-[color:var(--color-ink-3)] py-28 md:py-40"
    >
      <div className="mx-auto mb-16 max-w-[1600px] px-6 md:px-12">
        <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
          <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
          {t("process.kicker")}
        </p>
        <Reveal>
          <h2 className="max-w-4xl font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-8xl">
            {t("process.titleA")}{" "}
            <em className="italic text-brass-gradient">
              {t("process.titleEm1")}
            </em>{" "}
            {t("process.titleB")}{" "}
            <em className="italic text-brass-gradient">
              {t("process.titleEm2")}
            </em>
            {t("process.titleC")}
          </h2>
        </Reveal>
      </div>

      <div className="relative h-[420px]">
        <motion.div
          style={{ x }}
          className="flex gap-6 pl-6 pr-[30vw] md:pl-12"
        >
          {STEPS.map((s, i) => (
            <div
              key={s.n}
              className={`relative flex h-[380px] w-[320px] shrink-0 flex-col justify-between rounded-sm border bg-[color:var(--color-ink-2)] p-6 transition ${
                i % 2 === 0
                  ? "border-[color:var(--color-ink-3)]"
                  : "border-[color:var(--color-brass)]/30"
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
                  <span className="text-[color:var(--color-brass)]">
                    — {s.n}
                  </span>
                  <span>{t(`process.${s.key}t`)}</span>
                </div>
                <h3 className="mt-10 font-[family-name:var(--font-editorial)] text-5xl italic leading-none tracking-tight text-[color:var(--color-bone)]">
                  {t(`process.${s.key}n`)}
                </h3>
                <p className="mt-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
                  {t(`process.${s.key}p`)}
                </p>
              </div>

              <p className="max-w-[28ch] font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-3)]">
                {t(`process.${s.key}b`)}
              </p>

              <ProcessIcon idx={i} />
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function ProcessIcon({ idx }: { idx: number }) {
  const strokes = [
    "M10 50 C 20 20, 40 70, 60 40 S 90 30, 90 50",
    "M20 50 H80 M30 30 V70 M50 20 V80 M70 30 V70",
    "M10 50 H90 M50 20 a 20 30 0 1 0 0.01 0",
    "M20 60 H80 M30 40 V60 M50 30 V60 M70 45 V60",
    "M30 60 L 50 30 L 70 60 Z",
    "M15 15 H85 V85 H15 Z M15 15 L 85 85 M85 15 L 15 85",
  ];
  return (
    <svg
      viewBox="0 0 100 100"
      className="mt-6 h-24 w-24 self-end text-[color:var(--color-brass)]"
      fill="none"
    >
      <path
        d={strokes[idx]}
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
