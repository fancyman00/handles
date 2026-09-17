"use client";

import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";
import { LEGAL_DOCS, type LegalKind } from "@/lib/legal/docs";

const PAGE_TITLE_KEY: Record<LegalKind, string> = {
  offer: "pageTitle.legalOffer",
  privacy: "pageTitle.legalPrivacy",
  consent: "pageTitle.legalConsent",
  returns: "pageTitle.legalReturns",
};

export function LegalPage({ kind }: { kind: LegalKind }) {
  const { t, locale } = useI18n();
  const doc = LEGAL_DOCS[locale][kind];
  return (
    <div className="pt-28">
      <LocalizedDocumentTitle translationKey={PAGE_TITLE_KEY[kind]} />
      <section className="mx-auto max-w-[800px] px-6 pb-32 md:px-12">
        <h1 className="font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-5xl">
          {doc.title}
        </h1>
        <p className="mt-4 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.18em] text-[color:var(--color-brass)]">
          {t("legal.updated")} {doc.updated}
        </p>
        {doc.intro ? (
          <p className="mt-8 font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
            {doc.intro}
          </p>
        ) : null}
        {doc.sections.map((s) => (
          <section key={s.heading} className="mt-10">
            <h2 className="font-[family-name:var(--font-editorial)] text-2xl leading-tight text-[color:var(--color-bone)]">
              {s.heading}
            </h2>
            {s.paragraphs.map((p, i) => (
              <p
                key={i}
                className="mt-4 font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]"
              >
                {p}
              </p>
            ))}
          </section>
        ))}
      </section>
    </div>
  );
}
