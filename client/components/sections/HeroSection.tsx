"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "motion/react";
import { useMemo } from "react";
import { colorsForHandle, translateCollection, type Handle } from "@/lib/handles";
import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";

const Handle3D = dynamic(
  () => import("@/components/three/Handle3D").then((m) => m.Handle3D),
  { ssr: false }
);

type Props = { handles: Handle[] };

export function HeroSection({ handles }: Props) {
  const { t } = useI18n();
  const totalHandles = handles.length;
  const feature =
    handles.find((h) => h.slug === "handles") ??
    handles.find((h) => h.slug === "pryamaya") ??
    handles.find((h) => h.feature) ??
    handles[0]!;
  const colorOptions = useMemo(() => colorsForHandle(feature), [feature]);
  const activeColor =
    colorOptions.find((option) => option.id === feature.finish) ?? colorOptions[0];
  const heroHandle = useMemo(
    () => ({
      ...feature,
      finish: activeColor?.id ?? feature.finish,
      modelUrl: activeColor?.modelUrl ?? feature.modelUrl,
      finishTextureUrl: null,
    }),
    [feature, activeColor]
  );
  const finishLabel = activeColor?.label ?? t(`finishes.${heroHandle.finish}`);
  const heroLabel = translateCollection(feature.collection, t);
  const dimLabel = `${feature.dimensions.length} × ${feature.dimensions.width} × ${feature.dimensions.projection} ${t("common.mm")}`;

  return (
    <section className="relative isolate flex min-h-[100svh] flex-col overflow-hidden pt-28">
      <LocalizedDocumentTitle translationKey="pageTitle.home" />
      <motion.h1
        aria-label={t("brand.wordmark")}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        className="text-logo-neutral pointer-events-none absolute left-[32%] top-[16%] z-[5] hidden -translate-x-1/2 whitespace-nowrap font-[family-name:var(--font-display)] text-[min(14vw,9.5rem)] font-light leading-none tracking-[-0.05em] opacity-[0.18] select-none md:block 3xl:left-[42%] 3xl:top-[10%] 3xl:text-[18vw] 3xl:opacity-35"
        style={{ fontVariationSettings: "'opsz' 144, 'SOFT' 100, 'WONK' 1" }}
      >
        {t("brand.wordmark")}
      </motion.h1>

      <div className="relative z-10 mx-auto flex w-full max-w-[1600px] items-start justify-between gap-8 px-6 md:px-12 3xl:max-w-none 3xl:px-16">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.2 }}
          className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-mute)]"
        >
          <div className="text-[color:var(--color-brass)]">
            {t("hero.editionNumber")}
          </div>
          <div className="mt-2">{t("hero.season")}</div>
          <div className="mt-2 max-w-[220px] text-[color:var(--color-bone-3)]">
            {t("hero.descriptor")}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 0.4 }}
          className="hidden flex-col items-end gap-3 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-mute)] md:flex"
        >
          <div>{t("hero.coords")}</div>
          <div>{t("hero.place")}</div>
          <Compass />
        </motion.div>
      </div>

      <div className="relative z-10 mx-auto mt-auto grid w-full max-w-[1600px] grid-cols-1 items-end gap-10 px-0 pb-10 md:grid-cols-12 md:pb-16 3xl:max-w-none">
        <div className="relative col-span-1 z-10 px-6 md:col-span-6 md:px-12 3xl:col-span-7">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]"
          >
            <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
            {t("hero.kicker")}
          </motion.p>

          <h2 className="font-[family-name:var(--font-editorial)] text-[clamp(2.6rem,4.8vw,5.6rem)] leading-[0.92] tracking-tight text-[color:var(--color-bone)] 3xl:text-[clamp(3rem,9vw,9rem)] 3xl:leading-[0.9]">
            <span className="rise">
              <span style={{ animationDelay: "0.25s" }}>
                {t("hero.titleA")}
              </span>
            </span>
            <br />
            <span className="rise">
              <span style={{ animationDelay: "0.5s" }}>
                {t("hero.titleB")}{" "}
                <em className="font-[family-name:var(--font-display)] italic text-brass-gradient">
                  {t("hero.titleBem")}
                </em>
              </span>
            </span>
          </h2>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 1.2 }}
            className="mt-12 flex flex-wrap items-center gap-6"
          >
            <Link
              href="/catalog"
              className="group relative inline-flex items-center gap-3 rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] px-6 py-4 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone)] transition hover:bg-transparent hover:text-[color:var(--color-brass)]"
            >
              {t("hero.cta")}
              <span>→</span>
            </Link>
            <Link
              href="/studio"
              className="group relative inline-flex items-center gap-3 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone-2)]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--color-brass)]/60 transition group-hover:bg-[color:var(--color-brass)]/10">
                ▶
              </span>
              {t("hero.try")}
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 1.4 }}
            className="mt-16 grid grid-cols-3 gap-8 border-t border-[color:var(--color-ink-3)] pt-6 md:max-w-xl"
          >
            <Stat n={String(totalHandles)} label={t("hero.stat1l")} />
            <Stat n={t("hero.stat2n")} label={t("hero.stat2l")} />
            <Stat n={t("hero.stat3n")} label={t("hero.stat3l")} />
          </motion.div>
        </div>

        <div className="relative col-span-1 z-0 px-6 md:col-span-6 md:px-6 md:pr-12 3xl:col-span-5">
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.4, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative ml-auto aspect-[4/5] w-full max-w-[520px] overflow-hidden rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] 3xl:max-w-[760px]"
          >
            <Handle3D
              handle={heroHandle}
              autoRotate
              cameraPosition={[0, 0.3, 2.75]}
              modelSize={1.95}
            />

            <div className="pointer-events-none absolute left-4 top-4 rounded-[2px] bg-[color:var(--color-ink)]/72 px-2 py-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.28em] text-[color:var(--color-bone)] backdrop-blur-sm">
              <div>{t("hero.hudLive")}</div>
              <div className="mt-2 max-w-[160px] text-[color:var(--color-bone-3)]">
                {heroHandle.name} · {heroLabel}
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-4 right-4 rounded-[2px] bg-[color:var(--color-ink)]/72 px-2 py-1 text-right font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.28em] text-[color:var(--color-bone-2)] backdrop-blur-sm">
              <div>{finishLabel}</div>
              <div>{dimLabel}</div>
              <div className="text-[color:var(--color-brass)]">
                {t("hero.hudEdition")} {t("common.ships", { n: String(heroHandle.leadDays) })}
              </div>
            </div>

            <svg
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full text-[color:var(--color-brass)]/40"
              fill="none"
            >
              <line x1="50%" y1="0" x2="50%" y2="18" stroke="currentColor" />
              <line x1="50%" y1="100%" x2="50%" y2="calc(100% - 18px)" stroke="currentColor" />
              <line x1="0" y1="50%" x2="18" y2="50%" stroke="currentColor" />
              <line x1="100%" y1="50%" x2="calc(100% - 18px)" y2="50%" stroke="currentColor" />
            </svg>
          </motion.div>

          <div className="mt-3 flex items-center justify-between font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.28em] text-[color:var(--color-mute)]">
            <span>{heroHandle.name}</span>
            <span className="text-[color:var(--color-brass)]">
              {t("hero.hudCta")}
            </span>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-center pb-10 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-mute)]">
        <div className="flex items-center gap-3">
          <span className="animate-pulse">◉</span>
          {t("hero.scroll", { n: String(totalHandles) })}
        </div>
      </div>
    </section>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <div>
      <div className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-brass)]">
        {n}
      </div>
      <div className="mt-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
        {label}
      </div>
    </div>
  );
}

function Compass() {
  return (
    <svg
      width="72"
      height="72"
      viewBox="-40 -40 80 80"
      className="mt-3 rotate-slow text-[color:var(--color-brass)]/60"
      fill="none"
    >
      <circle r="32" stroke="currentColor" strokeWidth="0.5" />
      <circle r="24" stroke="currentColor" strokeWidth="0.3" strokeDasharray="2 3" />
      {Array.from({ length: 24 }).map((_, i) => {
        const angle = (i / 24) * Math.PI * 2;
        const x1 = Math.cos(angle) * 30;
        const y1 = Math.sin(angle) * 30;
        const x2 = Math.cos(angle) * (i % 6 === 0 ? 24 : 27);
        const y2 = Math.sin(angle) * (i % 6 === 0 ? 24 : 27);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="currentColor"
            strokeWidth="0.5"
          />
        );
      })}
      <text
        x="0"
        y="-34"
        textAnchor="middle"
        className="fill-[color:var(--color-brass)]"
        style={{ font: "8px var(--font-mono)" }}
      >
        N
      </text>
    </svg>
  );
}
