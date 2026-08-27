"use client";

import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";

type Kind = "offer" | "privacy" | "consent" | "returns";

const TITLE_KEY: Record<Kind, string> = {
  offer: "legal.offerTitle",
  privacy: "legal.privacyTitle",
  consent: "legal.consentTitle",
  returns: "legal.returnsTitle",
};

const BODY_KEY: Record<Kind, string> = {
  offer: "legal.offerBody",
  privacy: "legal.privacyBody",
  consent: "legal.consentBody",
  returns: "legal.returnsBody",
};

const PAGE_TITLE_KEY: Record<Kind, string> = {
  offer: "pageTitle.legalOffer",
  privacy: "pageTitle.legalPrivacy",
  consent: "pageTitle.legalConsent",
  returns: "pageTitle.legalReturns",
};

export function LegalPage({ kind }: { kind: Kind }) {
  const { t } = useI18n();
  return (
    <div className="pt-28">
      <LocalizedDocumentTitle translationKey={PAGE_TITLE_KEY[kind]} />
      <section className="mx-auto max-w-[800px] px-6 pb-32 md:px-12">
        <h1 className="font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-5xl">
          {t(TITLE_KEY[kind])}
        </h1>
        <p className="mt-4 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.18em] text-[color:var(--color-brass)]">
          {t("legal.placeholderNote")}
        </p>
        <p className="mt-8 font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
          {t(BODY_KEY[kind])}
        </p>
      </section>
    </div>
  );
}
