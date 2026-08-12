"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { MarqueeStrip } from "@/components/MarqueeStrip";
import { Reveal, RevealLines } from "@/components/Reveal";
import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";

type Maker = {
  key: string;
  name: string;
  lat: string;
  lng: string;
  since: string;
  color: string;
};

const MAKERS: Maker[] = [
  { key: "m1", name: "Sora Alvén", lat: "55.604°N", lng: "13.003°E", since: "2014", color: "#c8a561" },
  { key: "m2", name: "Isolde Meyer", lat: "45.540°N", lng: "10.219°E", since: "2017", color: "#5a4332" },
  { key: "m3", name: "Fiadh O'Connell", lat: "51.898°N", lng: "8.475°W", since: "2019", color: "#c07a4b" },
  { key: "m4", name: "Haruto Mita", lat: "36.561°N", lng: "136.656°E", since: "2020", color: "#6b8779" },
  { key: "m5", name: "Elif Kaya", lat: "41.015°N", lng: "28.979°E", since: "2022", color: "#e9dfcd" },
  { key: "m6", name: "Marek Wojtkowiak", lat: "52.229°N", lng: "21.011°E", since: "2015", color: "#8a3b27" },
];

export function Atelier() {
  const { t } = useI18n();
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, -200]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.1]);

  return (
    <div className="pt-28">
      <LocalizedDocumentTitle translationKey="pageTitle.atelier" />
      {/* hero */}
      <section
        ref={heroRef}
        className="relative flex min-h-[80svh] flex-col justify-center overflow-hidden pb-12"
      >
        <motion.div
          style={{ y, scale }}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none whitespace-nowrap font-[family-name:var(--font-display)] text-[28vw] font-light leading-none tracking-[-0.04em] text-[color:var(--color-ink-3)]"
        >
          {t("atelier.word")}
        </motion.div>

        <div className="relative z-10 mx-auto w-full max-w-[1600px] px-6 md:px-12">
          <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
            {t("atelier.kicker")}
          </p>
          <h1 className="max-w-5xl font-[family-name:var(--font-editorial)] text-5xl leading-[0.9] tracking-tight text-[color:var(--color-bone)] md:text-[8rem]">
            <RevealLines>{t("atelier.titleA")}</RevealLines>
            <br />
            <em className="italic text-brass-gradient">
              <RevealLines>{t("atelier.titleEm")}</RevealLines>
            </em>
          </h1>
          <Reveal delay={0.3}>
            <p className="mt-8 max-w-2xl font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
              {t("atelier.body")}
            </p>
          </Reveal>
        </div>
      </section>

      <MarqueeStrip
        items={MAKERS.map((m) => `${m.name} — ${t(`atelier.${m.key}city`)}`)}
        size="lg"
      />

      {/* makers */}
      <section id="makers" className="py-28">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <div className="grid grid-cols-1 gap-12">
            {MAKERS.map((m, i) => (
              <MakerRow key={m.name} m={m} idx={i} />
            ))}
          </div>
        </div>
      </section>

      {/* Care */}
      <section
        id="care"
        className="border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-28"
      >
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-12 px-6 md:grid-cols-2 md:px-12">
          <div>
            <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
              {t("atelier.careKicker")}
            </p>
            <h2 className="font-[family-name:var(--font-editorial)] text-5xl italic leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-7xl">
              {t("atelier.careTitleA")}
              <br />
              {t("atelier.careTitleB")}
            </h2>
          </div>
          <div className="space-y-6 font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
            <p>{t("atelier.careP1")}</p>
            <p>{t("atelier.careP2")}</p>
            <ul className="divide-y divide-[color:var(--color-ink-3)] border-y border-[color:var(--color-ink-3)] pt-0 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em]">
              <li className="flex items-center justify-between py-3">
                <span className="text-[color:var(--color-bone-3)]">
                  {t("atelier.daily")}
                </span>
                <span className="text-[color:var(--color-bone)]">
                  {t("atelier.dailyV")}
                </span>
              </li>
              <li className="flex items-center justify-between py-3">
                <span className="text-[color:var(--color-bone-3)]">
                  {t("atelier.weekly")}
                </span>
                <span className="text-[color:var(--color-bone)]">
                  {t("atelier.weeklyV")}
                </span>
              </li>
              <li className="flex items-center justify-between py-3">
                <span className="text-[color:var(--color-bone-3)]">
                  {t("atelier.halfyearly")}
                </span>
                <span className="text-[color:var(--color-bone)]">
                  {t("atelier.halfyearlyV")}
                </span>
              </li>
              <li className="flex items-center justify-between py-3">
                <span className="text-[color:var(--color-bone-3)]">
                  {t("atelier.yearly")}
                </span>
                <span className="text-[color:var(--color-bone)]">
                  {t("atelier.yearlyV")}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

function MakerRow({ m, idx }: { m: Maker; idx: number }) {
  const { t } = useI18n();
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 1, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="group grid grid-cols-1 items-start gap-6 border-t border-[color:var(--color-ink-3)] pt-8 md:grid-cols-12"
    >
      <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.28em] text-[color:var(--color-brass)] md:col-span-1">
        {t("catalog.nf")}
        {String(idx + 1).padStart(2, "0")}
      </div>

      <div className="md:col-span-4">
        <h3 className="font-[family-name:var(--font-editorial)] text-5xl italic leading-none tracking-tight text-[color:var(--color-bone)] md:text-6xl">
          {m.name}
        </h3>
        <p className="mt-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.28em] text-[color:var(--color-mute)]">
          {t(`atelier.${m.key}discipline`)} · {t("atelier.since")} {m.since}
        </p>
      </div>

      <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.28em] text-[color:var(--color-bone-3)] md:col-span-3">
        <div className="text-[color:var(--color-bone)]">
          {t(`atelier.${m.key}city`)}, {t(`atelier.${m.key}country`)}
        </div>
        <div className="mt-1 text-[color:var(--color-mute)]">{m.lat}</div>
        <div className="text-[color:var(--color-mute)]">{m.lng}</div>
      </div>

      <div className="md:col-span-4">
        <p className="font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
          {t(`atelier.${m.key}bio`)}
        </p>
      </div>

      <div
        className="col-span-full mt-2 h-1 origin-left scale-x-0 transition-transform duration-700 group-hover:scale-x-100"
        style={{ background: m.color }}
      />
    </motion.div>
  );
}
