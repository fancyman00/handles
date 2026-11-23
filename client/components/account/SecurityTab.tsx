"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { SignInMethods } from "./SignInMethods";
import { Field, Notice, inputClass, primaryButtonClass } from "./ui";

export function SecurityTab() {
  const { t } = useI18n();
  const { customer, setPassword, requestEmailChange } = useAuth();

  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [pwdMsg, setPwdMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pwdBusy, setPwdBusy] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [emailMsg, setEmailMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [emailDevLink, setEmailDevLink] = useState<string | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg(null);
    if (pwd.length < 8) {
      setPwdMsg({ tone: "error", text: t("account.passwordTooShort") });
      return;
    }
    if (pwd !== pwd2) {
      setPwdMsg({ tone: "error", text: t("account.passwordMismatch") });
      return;
    }
    setPwdBusy(true);
    const res = await setPassword(pwd);
    setPwdBusy(false);
    if (res.ok) {
      setPwd("");
      setPwd2("");
      setPwdMsg({ tone: "success", text: t("account.passwordUpdated") });
    } else {
      setPwdMsg({ tone: "error", text: res.message || t("account.genericError") });
    }
  }

  async function submitEmail(e: React.FormEvent) {
    e.preventDefault();
    setEmailMsg(null);
    setEmailDevLink(null);
    setEmailBusy(true);
    const res = await requestEmailChange(newEmail.trim());
    setEmailBusy(false);
    if (res.ok) {
      setEmailMsg({
        tone: "success",
        text: t("account.changeEmailPending", { email: newEmail.trim() }),
      });
      if (res.devLink) setEmailDevLink(res.devLink);
      setNewEmail("");
    } else {
      setEmailMsg({ tone: "error", text: res.message || t("account.genericError") });
    }
  }

  // `has_account` is true for registered (password) Customers; provider-only
  // Customers (#6/#7) are false and see the "set a password" copy instead.
  const hasPassword = Boolean(
    (customer as { has_account?: boolean } | null)?.has_account
  );

  return (
    <div className="max-w-md space-y-10">
      <SignInMethods />

      <form onSubmit={submitPassword} className="space-y-4">
        <h3 className="font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-bone-2)]">
          {hasPassword ? t("account.changePassword") : t("account.setPassword")}
        </h3>
        {!hasPassword && (
          <p className="text-sm text-[color:var(--color-mute)]">
            {t("account.setPasswordIntro")}
          </p>
        )}
        {pwdMsg && <Notice tone={pwdMsg.tone}>{pwdMsg.text}</Notice>}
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
        <button type="submit" disabled={pwdBusy} className={primaryButtonClass}>
          {t("account.changePasswordCta")}
        </button>
      </form>

      <form onSubmit={submitEmail} className="space-y-4">
        <h3 className="font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-bone-2)]">
          {t("account.changeEmail")}
        </h3>
        {emailMsg && <Notice tone={emailMsg.tone}>{emailMsg.text}</Notice>}
        {emailDevLink && (
          <p className="break-all text-[15px] text-[color:var(--color-mute)]">
            {t("account.verifyDevLink")}{" "}
            <a href={emailDevLink} className="text-[color:var(--color-brass)] underline">
              {emailDevLink}
            </a>
          </p>
        )}
        <Field label={t("account.newEmail")}>
          <input
            type="email"
            autoComplete="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className={inputClass}
          />
        </Field>
        <button type="submit" disabled={emailBusy} className={primaryButtonClass}>
          {t("account.changeEmailCta")}
        </button>
      </form>
    </div>
  );
}
