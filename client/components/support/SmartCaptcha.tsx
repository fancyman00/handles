"use client";

import { useEffect, useRef } from "react";

type SmartCaptchaApi = {
  render: (
    container: HTMLElement,
    params: {
      sitekey: string;
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      hl?: string;
    }
  ) => number;
  reset: (widgetId?: number) => void;
  destroy: (widgetId?: number) => void;
};

declare global {
  interface Window {
    smartCaptcha?: SmartCaptchaApi;
  }
}

const SCRIPT_ID = "yandex-smartcaptcha";
const SCRIPT_SRC = "https://smartcaptcha.yandexcloud.net/captcha.js";

/** One <script> for the page, however many times the widget mounts. */
function loadScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.smartCaptcha) return Promise.resolve();

  const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
  const script = existing ?? document.createElement("script");
  const ready = new Promise<void>((resolve, reject) => {
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => reject(new Error("captcha script")));
  });

  if (!existing) {
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.defer = true;
    document.head.appendChild(script);
  }
  return ready;
}

/**
 * Yandex SmartCaptcha, rendered as its own checkbox rather than in invisible
 * mode: the visitor sees what they are being asked before they type a
 * question, and a failed solve does not swallow the message they wrote.
 *
 * `resetSignal` re-arms the widget — a token is single-use, so a rejected or
 * failed send needs a new one.
 */
export function SmartCaptcha({
  siteKey,
  locale,
  resetSignal,
  onToken,
}: {
  siteKey: string;
  locale: string;
  resetSignal: number;
  onToken: (token: string | null) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const widgetRef = useRef<number | null>(null);
  const tokenRef = useRef(onToken);
  tokenRef.current = onToken;

  useEffect(() => {
    let cancelled = false;

    void loadScript()
      .then(() => {
        if (cancelled || !hostRef.current || !window.smartCaptcha) return;
        widgetRef.current = window.smartCaptcha.render(hostRef.current, {
          sitekey: siteKey,
          hl: locale,
          callback: (token) => tokenRef.current(token),
          "expired-callback": () => tokenRef.current(null),
        });
      })
      .catch(() => {
        // The script is blocked or unreachable. The visitor still gets to ask;
        // the server keeps its per-address caps and will say if it needs a token.
        tokenRef.current(null);
      });

    return () => {
      cancelled = true;
      if (widgetRef.current !== null) {
        window.smartCaptcha?.destroy(widgetRef.current);
        widgetRef.current = null;
      }
    };
  }, [siteKey, locale]);

  useEffect(() => {
    if (!resetSignal || widgetRef.current === null) return;
    window.smartCaptcha?.reset(widgetRef.current);
    tokenRef.current(null);
  }, [resetSignal]);

  return <div ref={hostRef} className="min-h-[100px]" />;
}
