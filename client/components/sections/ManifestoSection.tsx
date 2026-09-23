"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { Reveal } from "@/components/Reveal";
import { useI18n } from "@/lib/i18n/provider";

export function ManifestoSection() {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const y1 = useTransform(scrollYProgress, [0, 1], [-60, 60]);
  const y2 = useTransform(scrollYProgress, [0, 1], [40, -40]);
  const rot = useTransform(scrollYProgress, [0, 1], [-6, 6]);

  return (
    <section
      ref={ref}
      className="relative overflow-hidden border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-28 md:py-40"
    >
      <motion.div
        style={{ y: y1, rotate: rot }}
        className="pointer-events-none absolute -left-20 top-24 font-[family-name:var(--font-display)] text-[18vw] font-light leading-none text-[color:var(--color-ink-3)]"
      >
        001
      </motion.div>
      <motion.div
        style={{ y: y2 }}
        className="pointer-events-none absolute right-[-6rem] bottom-20 font-[family-name:var(--font-display)] text-[22vw] italic leading-none text-[color:var(--color-ink-3)]"
      >
        manifesto
      </motion.div>

      <div className="relative mx-auto max-w-[1400px] px-6 md:px-12">
        <p className="mb-10 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
          <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
          {t("manifesto.kicker")}
        </p>

        <div className="grid grid-cols-1 gap-20 md:grid-cols-12">
          <div className="md:col-span-5">
            <Reveal>
              <h3 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-7xl">
                {t("manifesto.titleA")}
                <br />
                <em className="italic text-brass-gradient">
                  {t("manifesto.titleEm")}
                </em>
                <br />
                {t("manifesto.titleB")}
                <br />
                {t("manifesto.titleC")}
              </h3>
            </Reveal>
          </div>

          <div className="md:col-span-7 md:pl-12">
            <div className="space-y-10">
              <Thesis idx="I" title={t("manifesto.t1t")} body={t("manifesto.t1b")} />
              <Thesis idx="II" title={t("manifesto.t2t")} body={t("manifesto.t2b")} />
              <Thesis idx="III" title={t("manifesto.t3t")} body={t("manifesto.t3b")} />
              <Thesis idx="IV" title={t("manifesto.t4t")} body={t("manifesto.t4b")} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Thesis({
  idx,
  title,
  body,
}: {
  idx: string;
  title: string;
  body: string;
}) {
  return (
    <Reveal>
      <div className="grid grid-cols-[auto_1fr] gap-6 border-t border-[color:var(--color-ink-3)] pt-6">
        <span className="font-[family-name:var(--font-editorial)] text-4xl italic leading-none text-[color:var(--color-brass)]">
          {idx}.
        </span>
        <div>
          <h4 className="font-[family-name:var(--font-editorial)] text-2xl italic leading-tight text-[color:var(--color-bone)] md:text-3xl">
            {title}
          </h4>
          <p className="mt-3 max-w-xl font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-3)] md:text-base">
            {body}
          </p>
        </div>
      </div>
    </Reveal>
  );
}
