"use client";

import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";

export function LocalizedPageTitle({ translationKey }: { translationKey: string }) {
  const { t } = useI18n();
  const title = t(translationKey);

  return (
    <>
      <LocalizedDocumentTitle translationKey={translationKey} />
      <h1 className="mb-12 font-[family-name:var(--font-editorial)] text-5xl italic tracking-tight text-[color:var(--color-bone)] md:text-7xl">
        {title}
      </h1>
    </>
  );
}
