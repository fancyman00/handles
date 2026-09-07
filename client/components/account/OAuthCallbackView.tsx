"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import {
  bindProvider,
  completeProviderSignIn,
  type OAuthProvider,
} from "@/lib/account/oauth";
import { Notice } from "./ui";

/**
 * Handles the provider redirect. If a Customer is already signed in and the
 * state is "bind", the code is bound to them; otherwise it completes a fresh
 * sign-in and stores the session.
 */
export function OAuthCallbackView({ provider }: { provider: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { signedIn, refresh } = useAuth();
  const params = useSearchParams();
  const [state, setState] = useState<"pending" | "error">("pending");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const code = params.get("code");
    const mode = params.get("state");
    if (!code || (provider !== "yandex" && provider !== "vk")) {
      setState("error");
      return;
    }
    const p = provider as OAuthProvider;

    (async () => {
      try {
        if (signedIn && mode === "bind") {
          const res = await bindProvider(p, code);
          if (!res.ok) {
            setState("error");
            return;
          }
        } else {
          await completeProviderSignIn(p, code);
          await refresh();
        }
        router.replace("/account");
      } catch {
        setState("error");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      {state === "pending" ? (
        <p className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
          {t("account.loading")}
        </p>
      ) : (
        <Notice tone="error">{t("account.genericError")}</Notice>
      )}
    </div>
  );
}
