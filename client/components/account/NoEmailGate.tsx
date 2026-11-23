"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { Field, Notice, inputClass, primaryButtonClass, ghostButtonClass } from "./ui";

/**
 * Shown when a Customer is signed in (e.g. via VK) but has no email yet. They
 * must supply and confirm one before the Cabinet opens; meanwhile they can
 * still leave and check out as a Guest. (#7)
 */
export function NoEmailGate() {
  const { t } = useI18n();
  const { requestEmailChange, logout } = useAuth();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setDevLink(null);
    setBusy(true);
    const res = await requestEmailChange(email.trim());
    setBusy(false);
    if (res.ok) {
      setMsg({ tone: "success", text: t("account.changeEmailPending", { email: email.trim() }) });
      if (res.devLink) setDevLink(res.devLink);
    } else {
      setMsg({ tone: "error", text: res.message || t("account.genericError") });
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)] md:text-4xl">
          {t("account.needEmailTitle")}
        </h1>
        <p className="mt-2 text-sm text-[color:var(--color-mute)]">
          {t("account.needEmailIntro")}
        </p>
      </div>

      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      {devLink && (
        <p className="break-all text-[15px] text-[color:var(--color-mute)]">
          {t("account.verifyDevLink")}{" "}
          <a href={devLink} className="text-[color:var(--color-brass)] underline">
            {devLink}
          </a>
        </p>
      )}

      <form onSubmit={submit} className="space-y-4">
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
          {t("account.needEmailCta")}
        </button>
      </form>

      <div className="flex items-center justify-between">
        <Link href="/catalog" className={ghostButtonClass}>
          {t("account.orContinue")}
        </Link>
        <button type="button" onClick={logout} className={ghostButtonClass}>
          {t("account.signOut")}
        </button>
      </div>
    </div>
  );
}
