"use client";

import Link from "next/link";
import { motion } from "motion/react";
import dynamic from "next/dynamic";
import type { Handle } from "@/lib/handles";
import { Reveal } from "@/components/Reveal";
import { useI18n } from "@/lib/i18n/provider";

const Handle3D = dynamic(
  () => import("@/components/three/Handle3D").then((m) => m.Handle3D),
  { ssr: false }
);

type Props = { handles: Handle[] };

export function StudioCTASection({ handles }: Props) {
  const { t } = useI18n();
  const demo =
    handles.find((h) => h.slug === "meridian-01") ?? handles[0]!;

  return (
    <section className="relative overflow-hidden border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-28 md:py-36">
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,_rgba(122,128,136,0.2),_transparent_60%)]" />
      </div>

      <div className="relative mx-auto grid max-w-[1600px] grid-cols-1 gap-16 px-6 md:grid-cols-12 md:px-12">
        <div className="md:col-span-6">
          <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
            {t("studioCTA.kicker")}
          </p>

          <Reveal>
            <h2 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-8xl">
              {t("studioCTA.titleA")}
              <br />
              {t("studioCTA.titleB")}{" "}
              <em className="italic text-brass-gradient">
                {t("studioCTA.titleEm")}
              </em>
              .
            </h2>
          </Reveal>

          <Reveal delay={0.15}>
            <p className="mt-8 max-w-xl font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
              {t("studioCTA.body")}
            </p>
          </Reveal>

          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/studio"
              className="group inline-flex items-center gap-3 rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] px-6 py-4 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone)] transition hover:bg-transparent hover:text-[color:var(--color-brass)]"
            >
              {t("studioCTA.open")}
              <span>↗</span>
            </Link>
            <Link
              href="/catalog"
              className="group inline-flex items-center gap-3 rounded-[2px] border border-[color:var(--color-brass)]/40 px-6 py-4 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone-2)] transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-brass)]"
            >
              {t("studioCTA.browse")}
            </Link>
          </div>

          <div className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-[color:var(--color-ink-3)] pt-6 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
            <div>
              <span className="block text-[color:var(--color-bone)]">
                {t("studioCTA.p1t")}
              </span>
              {t("studioCTA.p1s")}
            </div>
            <div>
              <span className="block text-[color:var(--color-bone)]">
                {t("studioCTA.p2t")}
              </span>
              {t("studioCTA.p2s")}
            </div>
            <div>
              <span className="block text-[color:var(--color-bone)]">
                {t("studioCTA.p3t")}
              </span>
              {t("studioCTA.p3s")}
            </div>
          </div>
        </div>

        <div className="relative md:col-span-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: "-10% 0px" }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative aspect-square w-full overflow-hidden rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)]"
          >
            <Handle3D handle={demo} autoRotate />

            <svg
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full text-[color:var(--color-brass)]/40"
              fill="none"
            >
              {Array.from({ length: 20 }).map((_, i) => (
                <line
                  key={i}
                  x1={i * 5 + "%"}
                  y1="0"
                  x2={i * 5 + "%"}
                  y2={i % 5 === 0 ? "10" : "5"}
                  stroke="currentColor"
                  strokeWidth="0.5"
                />
              ))}
              {Array.from({ length: 20 }).map((_, i) => (
                <line
                  key={i + "y"}
                  x1="0"
                  y1={i * 5 + "%"}
                  x2={i % 5 === 0 ? "10" : "5"}
                  y2={i * 5 + "%"}
                  stroke="currentColor"
                  strokeWidth="0.5"
                />
              ))}
            </svg>

            <div className="pointer-events-none absolute left-4 top-4 rounded-[2px] bg-[color:var(--color-ink)]/72 px-2 py-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-bone)] backdrop-blur-sm">
              {t("studioCTA.hudTag")}
            </div>
            <div className="pointer-events-none absolute bottom-4 right-4 rounded-[2px] bg-[color:var(--color-ink)]/72 px-2 py-1 text-right font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-bone-2)] backdrop-blur-sm">
              <div>{t("studioCTA.hudName")}</div>
              <div>{t("studioCTA.hudDim")}</div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
