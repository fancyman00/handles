"use client";

import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";
import { EcoBadge } from "@/components/EcoBadge";
import { EcoCertificate } from "@/components/sections/EcoCertificate";

export function AboutPage() {
  const { t } = useI18n();
  return (
    <div className="pt-28">
      <LocalizedDocumentTitle translationKey="pageTitle.about" />
      <section className="mx-auto max-w-[900px] px-6 pb-32 md:px-12">
        <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
          <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
          {t("about.kicker")}
        </p>
        <h1 className="font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
          {t("about.title")}
        </h1>
        <div className="mt-10 space-y-6 font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
          <p>{t("about.p1")}</p>
          <p>{t("about.p2")}</p>
          <p>{t("about.p3")}</p>
          <p>{t("about.p4")}</p>
        </div>
        <EcoBadge className="mt-10" href="#documents" />
      </section>
      <EcoCertificate />
    </div>
  );
}
