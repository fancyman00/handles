"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { Notice, ghostButtonClass } from "./ui";

export function VerifyEmailView() {
  const { t } = useI18n();
  const { confirmEmail } = useAuth();
  const params = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState<"pending" | "ok" | "error">("pending");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!token) {
      setState("error");
      return;
    }
    (async () => {
      const res = await confirmEmail(token);
      setState(res.ok ? "ok" : "error");
    })();
  }, [token, confirmEmail]);

  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
        {t("account.verifyDone")}
      </h1>
      {state === "pending" && (
        <p className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
          {t("account.loading")}
        </p>
      )}
      {state === "ok" && <Notice tone="success">{t("account.verifyDone")}</Notice>}
      {state === "error" && <Notice tone="error">{t("account.genericError")}</Notice>}
      <Link href="/account" className={ghostButtonClass}>
        {t("account.cabinet")}
      </Link>
    </div>
  );
}
