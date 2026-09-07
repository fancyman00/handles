"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { Field, Notice, inputClass, primaryButtonClass, ghostButtonClass } from "./ui";

export function ResetPasswordView() {
  const { t } = useI18n();
  const router = useRouter();
  const { requestPasswordReset, resetPassword } = useAuth();
  const params = useSearchParams();
  const token = params.get("token");

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitRequest(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await requestPasswordReset(email.trim());
    setBusy(false);
    setMsg({ tone: "success", text: t("account.resetSent") });
  }

  async function submitReset(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (pwd.length < 8) {
      setMsg({ tone: "error", text: t("account.passwordTooShort") });
      return;
    }
    if (pwd !== pwd2) {
      setMsg({ tone: "error", text: t("account.passwordMismatch") });
      return;
    }
    setBusy(true);
    const res = await resetPassword(token as string, pwd);
    setBusy(false);
    if (res.ok) {
      setMsg({ tone: "success", text: t("account.resetDone") });
      setTimeout(() => router.push("/account"), 1200);
    } else {
      setMsg({ tone: "error", text: res.message || t("account.genericError") });
    }
  }

  if (token) {
    return (
      <div className="space-y-6">
        <h1 className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
          {t("account.resetNewTitle")}
        </h1>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <form onSubmit={submitReset} className="space-y-4">
          <Field label={t("account.newPassword")}>
            <input
              type="password"
              autoComplete="new-password"
              value={pwd}
              onChange={(e) => setPwd(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={t("account.passwordConfirm")}>
            <input
              type="password"
              autoComplete="new-password"
              value={pwd2}
              onChange={(e) => setPwd2(e.target.value)}
              className={inputClass}
            />
          </Field>
          <button type="submit" disabled={busy} className={primaryButtonClass}>
            {t("account.changePasswordCta")}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
        {t("account.resetTitle")}
      </h1>
      <p className="text-sm text-[color:var(--color-mute)]">{t("account.resetIntro")}</p>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <form onSubmit={submitRequest} className="space-y-4">
        <Field label={t("account.email")}>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </Field>
        <button type="submit" disabled={busy} className={primaryButtonClass}>
          {t("account.resetSend")}
        </button>
      </form>
      <Link href="/account" className={ghostButtonClass}>
        {t("account.toSignIn")}
      </Link>
    </div>
  );
}
