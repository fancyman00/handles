"use client";

import { motion } from "motion/react";
import { Reveal, RevealLines } from "@/components/Reveal";
import { MountingExplorer } from "@/components/MountingDiagram";
import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";

export function Atelier() {
  const { t, tList } = useI18n();

  const principles = [
    { id: "01", title: t("atelier.p1t"), body: t("atelier.p1b") },
    { id: "02", title: t("atelier.p2t"), body: t("atelier.p2b") },
    { id: "03", title: t("atelier.p3t"), body: t("atelier.p3b") },
  ];

  return (
    <div className="pt-28">
      <LocalizedDocumentTitle translationKey="pageTitle.atelier" />

      <section className="relative overflow-hidden pb-20">
        <motion.div
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.1 }}
          className="pointer-events-none absolute right-[-4vw] top-8 select-none whitespace-nowrap font-[family-name:var(--font-display)] text-[20vw] font-light leading-none tracking-[-0.05em] text-[color:var(--color-ink-3)] opacity-50"
        >
          {t("atelier.word")}
        </motion.div>

        <div className="relative z-10 mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
            {t("atelier.kicker")}
          </p>
          <h1 className="max-w-5xl font-[family-name:var(--font-editorial)] text-5xl leading-[0.9] tracking-tight text-[color:var(--color-bone)] md:text-[7rem]">
            <RevealLines>{t("atelier.titleA")}</RevealLines>
            <br />
            <em className="italic text-brass-gradient">
              <RevealLines>{t("atelier.titleEm")}</RevealLines>
            </em>
          </h1>
          <Reveal delay={0.2}>
            <p className="mt-8 max-w-3xl font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
              {t("atelier.body")}
            </p>
          </Reveal>
        </div>
      </section>

      <section id="principles" className="border-t border-[color:var(--color-ink-3)] py-24">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {principles.map((item) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-10% 0px" }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="flex min-h-[320px] flex-col justify-between rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-6"
              >
                <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.28em] text-[color:var(--color-brass)]">
                  {item.id}
                </div>
                <div>
                  <h2 className="font-[family-name:var(--font-editorial)] text-4xl italic leading-tight tracking-tight text-[color:var(--color-bone)]">
                    {item.title}
                  </h2>
                  <p className="mt-5 max-w-[28ch] font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
                    {item.body}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-[color:var(--color-ink-3)] py-24">
        <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-12 px-6 md:grid-cols-12 md:px-12">
          <div className="md:col-span-4">
            <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
              {t("atelier.noteKicker")}
            </p>
            <h2 className="font-[family-name:var(--font-editorial)] text-5xl italic leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-6xl">
              {t("atelier.noteTitle")}
            </h2>
          </div>
          <div className="space-y-5 md:col-span-8 md:pl-10">
            <p className="max-w-3xl font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
              {t("atelier.noteBody")}
            </p>
            <div className="border-l border-[color:var(--color-brass)] pl-5 font-[family-name:var(--font-editorial)] text-2xl italic leading-snug text-[color:var(--color-bone-3)]">
              {t("atelier.noteQuote")}
            </div>
          </div>
        </div>
      </section>

      <section
        id="choose"
        className="border-t border-[color:var(--color-ink-3)] py-24"
      >
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
            {t("atelier.chooseKicker")}
          </p>
          <h2 className="max-w-4xl font-[family-name:var(--font-editorial)] text-5xl italic leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-7xl">
            {t("atelier.chooseTitle")}
          </h2>
          <p className="mt-6 max-w-2xl font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
            {t("atelier.chooseBody")}
          </p>

          <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              { t: "atelier.c1t", b: "atelier.c1b" },
              { t: "atelier.c2t", b: "atelier.c2b" },
              { t: "atelier.c3t", b: "atelier.c3b" },
              { t: "atelier.c4t", b: "atelier.c4b" },
            ].map((item, i) => (
              <motion.article
                key={item.t}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-8% 0px" }}
                transition={{ duration: 0.7, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-5"
              >
                <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.28em] text-[color:var(--color-brass)]">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-4 font-[family-name:var(--font-editorial)] text-2xl italic leading-tight text-[color:var(--color-bone)]">
                  {t(item.t)}
                </h3>
                <p className="mt-3 font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)]">
                  {t(item.b)}
                </p>
              </motion.article>
            ))}
          </div>

          <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              { title: "atelier.ckKitchen", items: "atelier.ckKitchenItems" },
              { title: "atelier.ckCabinet", items: "atelier.ckCabinetItems" },
              { title: "atelier.ckKids", items: "atelier.ckKidsItems" },
            ].map((list) => (
              <div
                key={list.title}
                className="border border-[color:var(--color-ink-3)] p-6"
              >
                <h3 className="font-[family-name:var(--font-editorial)] text-3xl italic tracking-tight text-[color:var(--color-bone)]">
                  {t(list.title)}
                </h3>
                <ul className="mt-5 space-y-3">
                  {tList(list.items).map((line) => (
                    <li
                      key={line}
                      className="flex gap-3 font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)]"
                    >
                      <span className="mt-2 h-px w-4 shrink-0 bg-[color:var(--color-brass)]" />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="sizing"
        className="border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-24"
      >
        <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-12 px-6 md:grid-cols-12 md:px-12">
          <div className="md:col-span-5">
            <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
              {t("atelier.sizeKicker")}
            </p>
            <h2 className="font-[family-name:var(--font-editorial)] text-5xl italic leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-6xl">
              {t("atelier.sizeTitle")}
            </h2>
            <p className="mt-6 max-w-md font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
              {t("atelier.sizeBody")}
            </p>
            <p className="mt-4 max-w-md font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-mute)]">
              {t("atelier.sizeNote")}
            </p>
          </div>
          <div className="md:col-span-7">
            <MountingExplorer />
          </div>
        </div>
      </section>

      <section
        id="care"
        className="border-t border-[color:var(--color-ink-3)] py-28"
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
                <span className="text-[color:var(--color-bone-3)]">{t("atelier.daily")}</span>
                <span className="text-[color:var(--color-bone)]">{t("atelier.dailyV")}</span>
              </li>
              <li className="flex items-center justify-between py-3">
                <span className="text-[color:var(--color-bone-3)]">{t("atelier.weekly")}</span>
                <span className="text-[color:var(--color-bone)]">{t("atelier.weeklyV")}</span>
              </li>
              <li className="flex items-center justify-between py-3">
                <span className="text-[color:var(--color-bone-3)]">{t("atelier.halfyearly")}</span>
                <span className="text-[color:var(--color-bone)]">{t("atelier.halfyearlyV")}</span>
              </li>
              <li className="flex items-center justify-between py-3">
                <span className="text-[color:var(--color-bone-3)]">{t("atelier.yearly")}</span>
                <span className="text-[color:var(--color-bone)]">{t("atelier.yearlyV")}</span>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
