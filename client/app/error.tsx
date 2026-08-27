"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    const message = error?.message ?? "";
    if (
      /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module/i.test(
        message
      )
    ) {
      const key = "lonso-chunk-reload";
      if (typeof sessionStorage !== "undefined" && !sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        window.location.reload();
      }
    }
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 pt-28 text-center">
      <p className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
        Не удалось загрузить страницу
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="rounded-[2px] bg-[color:var(--color-brass)] px-5 py-3 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-ink)]"
      >
        Попробовать снова
      </button>
    </div>
  );
}
