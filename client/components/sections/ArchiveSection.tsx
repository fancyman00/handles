"use client";

import { motion } from "motion/react";
import Link from "next/link";
import type { Handle } from "@/lib/handles";
import { translateCollection } from "@/lib/handles";
import { Reveal } from "@/components/Reveal";
import { formatPrice } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

type Props = { handles: Handle[] };

export function ArchiveSection({ handles }: Props) {
  const { t } = useI18n();
  return (
    <section className="relative border-t border-[color:var(--color-ink-3)] py-28 md:py-40">
      <div className="mx-auto max-w-[1600px] px-6 md:px-12">
        <div className="flex items-end justify-between gap-8">
          <div>
            <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
              {t("archive.kicker")}
            </p>
            <Reveal>
              <h2 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-7xl">
                {t("archive.titleA")}{" "}
                <em className="italic text-brass-gradient">
                  {t("archive.titleEm")}
                </em>
                .
              </h2>
            </Reveal>
          </div>
          <Link
            href="/catalog"
            className="hidden font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-brass)] md:inline"
          >
            {t("archive.open")}
          </Link>
        </div>

        <div className="mt-16 border-t border-[color:var(--color-ink-3)]">
          {handles.map((h, i) => (
            <motion.div
              key={h.slug}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-5% 0px" }}
              transition={{
                duration: 0.7,
                delay: (i % 6) * 0.05,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="group"
            >
              <Link
                href={`/handle/${h.slug}`}
                className="grid grid-cols-12 items-center gap-4 border-b border-[color:var(--color-ink-3)] py-5 transition hover:bg-[color:var(--color-ink-2)]/50"
              >
                <div className="col-span-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.28em] text-[color:var(--color-brass)]">
                  {t("catalog.nf")}
                  {String(i + 1).padStart(2, "0")}
                </div>
                <div className="col-span-4 md:col-span-3">
                  <div className="font-[family-name:var(--font-editorial)] text-xl italic leading-none tracking-tight text-[color:var(--color-bone)] transition group-hover:text-[color:var(--color-brass)]">
                    {h.name}
                  </div>
                </div>
                <div className="col-span-4 hidden font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-bone-3)] md:col-span-3 md:block">
                  {translateCollection(h.collection, t)}
                </div>
                <div className="col-span-4 hidden font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-bone-3)] md:col-span-2 md:block">
                  {h.designer}
                </div>
                <div className="col-span-2 hidden font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-mute)] md:block">
                  {h.madeIn}
                </div>
                <div className="col-span-4 text-right font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] md:col-span-1">
                  {formatPrice(h.price, h.currency)}
                </div>
                <div className="col-span-3 hidden overflow-hidden text-right font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-mute)] md:col-span-0 md:block" />
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
