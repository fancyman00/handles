"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { Reveal, RevealLines } from "@/components/Reveal";
import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";

export function DeliveryPayment() {
  const { t } = useI18n();
  const items = [
    { id: "01", title: t("delivery.s1t"), body: t("delivery.s1b") },
    { id: "02", title: t("delivery.s2t"), body: t("delivery.s2b") },
    { id: "03", title: t("delivery.s3t"), body: t("delivery.s3b") },
    { id: "04", title: t("delivery.s4t"), body: t("delivery.s4b") },
  ];

  return (
    <div className="pt-28">
      <LocalizedDocumentTitle translationKey="pageTitle.delivery" />

      <section className="relative overflow-hidden pb-20">
        <motion.div
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.1 }}
          className="pointer-events-none absolute right-[-4vw] top-8 select-none whitespace-nowrap font-[family-name:var(--font-display)] text-[18vw] font-light leading-none tracking-[-0.05em] text-[color:var(--color-ink-3)] opacity-50"
        >
          {t("nav.delivery")}
        </motion.div>

        <div className="relative z-10 mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
            {t("delivery.kicker")}
          </p>
          <h1 className="max-w-5xl font-[family-name:var(--font-editorial)] text-5xl leading-[0.9] tracking-tight text-[color:var(--color-bone)] md:text-[7rem]">
            <RevealLines>{t("delivery.titleA")}</RevealLines>
            <br />
            <em className="italic text-brass-gradient">
              <RevealLines>{t("delivery.titleEm")}</RevealLines>
            </em>
          </h1>
          <Reveal delay={0.2}>
            <p className="mt-8 max-w-3xl font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
              {t("delivery.body")}
            </p>
          </Reveal>
        </div>
      </section>

      <section className="border-t border-[color:var(--color-ink-3)] py-24">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            {items.map((item) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-10% 0px" }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="flex min-h-[280px] flex-col justify-between rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-6"
              >
                <div className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.28em] text-[color:var(--color-brass)]">
                  {item.id}
                </div>
                <div>
                  <h2 className="font-[family-name:var(--font-editorial)] text-4xl italic leading-tight tracking-tight text-[color:var(--color-bone)]">
                    {item.title}
                  </h2>
                  <p className="mt-5 max-w-[30ch] font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
                    {item.body}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-24">
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 px-6 md:grid-cols-12 md:px-12">
          <div className="md:col-span-4">
            <h2 className="font-[family-name:var(--font-editorial)] text-5xl italic leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-6xl">
              {t("delivery.noteTitle")}
            </h2>
          </div>
          <div className="md:col-span-8 md:pl-10">
            <p className="max-w-3xl font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
              {t("delivery.noteBody")}
            </p>
            <Link
              href="/legal/returns"
              className="mt-6 inline-flex font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition hover:decoration-[color:var(--color-brass)]"
            >
              {t("delivery.returnsLink")} →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
