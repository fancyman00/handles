"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import {
  startProviderAuth,
  fetchSignInMethods,
  providerConfigured,
  unbindProvider,
  type OAuthProvider,
  type SignInMethods as Methods,
} from "@/lib/account/oauth";
import { Notice, ghostButtonClass } from "./ui";

const PROVIDERS: OAuthProvider[] = ["yandex", "vk"];

export function SignInMethods() {
  const { t } = useI18n();
  const [methods, setMethods] = useState<Methods | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    try {
      setMethods(await fetchSignInMethods());
    } catch {
      setMethods({ password: true, yandex: false, vk: false });
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function disconnect(provider: OAuthProvider) {
    setError(null);
    const res = await unbindProvider(provider);
    if (!res.ok) {
      setError(t("account.unbindLastError"));
      return;
    }
    await reload();
  }

  if (!methods) return null;

  const connectedCount =
    (methods.password ? 1 : 0) +
    (methods.yandex ? 1 : 0) +
    (methods.vk ? 1 : 0);

  return (
    <div className="space-y-3">
      <h3 className="font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-bone-2)]">
        {t("account.methods")}
      </h3>
      {error && <Notice tone="error">{error}</Notice>}

      <ul className="divide-y divide-[color:var(--color-ink-3)] border border-[color:var(--color-ink-3)]">
        <li className="flex items-center justify-between px-4 py-3">
          <span className="text-sm text-[color:var(--color-bone)]">
            {t("account.methodPassword")}
          </span>
          <span className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
            {methods.password ? t("account.bound") : "—"}
          </span>
        </li>
        {PROVIDERS.map((provider) => {
          const connected = methods[provider];
          const label =
            provider === "yandex"
              ? t("account.methodYandex")
              : t("account.methodVk");
          return (
            <li
              key={provider}
              className="flex items-center justify-between px-4 py-3"
            >
              <span className="text-sm text-[color:var(--color-bone)]">
                {label}
              </span>
              {connected ? (
                <button
                  type="button"
                  onClick={() => disconnect(provider)}
                  disabled={connectedCount <= 1}
                  className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-mute)] transition hover:text-red-400 disabled:opacity-40"
                >
                  {t("account.unbind")}
                </button>
              ) : providerConfigured(provider) ? (
                <button
                  type="button"
                  onClick={() => startProviderAuth(provider, true)}
                  className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-brass)] hover:opacity-80"
                >
                  {t("account.bind")}
                </button>
              ) : (
                <span className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
                  —
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
