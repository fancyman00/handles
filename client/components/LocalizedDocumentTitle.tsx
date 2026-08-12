"use client";

import { useEffect } from "react";
import { useI18n } from "@/lib/i18n/provider";

export function LocalizedDocumentTitle({ translationKey }: { translationKey: string }) {
  const { t } = useI18n();
  const title = `${t(translationKey)} — LONSO`;

  useEffect(() => {
    const sync = () => {
      if (document.title !== title) document.title = title;
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [title]);

  return null;
}
