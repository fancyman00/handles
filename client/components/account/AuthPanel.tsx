"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { formatRuPhoneInput } from "@/lib/ru-phone";
import { Field, Notice, inputClass, primaryButtonClass, ghostButtonClass } from "./ui";
import { providerConfigured, startProviderAuth } from "@/lib/account/oauth";

type Mode = "signin" | "register";

export function AuthPanel({ onDone }: { onDone?: () => void }) {
  const { t } = useI18n();
  const { login, register, loading } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "register") {
      if (password.length < 8) {
        setError(t("account.passwordTooShort"));
        return;
      }
      if (password !== passwordConfirm) {
        setError(t("account.passwordMismatch"));
        return;
      }
      const res = await register({
        email: email.trim(),
        password,
        first_name: firstName.trim() || undefined,
        last_name: lastName.trim() || undefined,
        phone: phone.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.message || t("account.genericError"));
        return;
      }
      onDone?.();
      return;
    }

    const res = await login(email.trim(), password);
    if (!res.ok) {
      setError(res.message || t("account.genericError"));
      return;
    }
    onDone?.();
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        {(["signin", "register"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={
              "flex-1 rounded-[2px] border px-4 py-2 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] transition " +
              (mode === m
                ? "border-[color:var(--color-brass)] text-[color:var(--color-bone)]"
                : "border-[color:var(--color-ink-3)] text-[color:var(--color-mute)] hover:text-[color:var(--color-bone-2)]")
            }
          >
            {m === "signin" ? t("account.signIn") : t("account.register")}
          </button>
        ))}
      </div>

      {error && <Notice tone="error">{error}</Notice>}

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

        {mode === "register" && (
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("account.firstName")}>
              <input
                value={firstName}
                autoComplete="given-name"
                onChange={(e) => setFirstName(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label={t("account.lastName")}>
              <input
                value={lastName}
                autoComplete="family-name"
                onChange={(e) => setLastName(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
        )}

        {mode === "register" && (
          <Field label={t("account.phone")}>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(formatRuPhoneInput(e.target.value))}
              className={inputClass}
            />
          </Field>
        )}

        <Field label={t("account.password")}>
          <input
            type="password"
            required
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </Field>

        {mode === "register" && (
          <Field label={t("account.passwordConfirm")}>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className={inputClass}
            />
          </Field>
        )}

        {mode === "signin" && (
          <Link
            href="/account/reset"
            className="block text-right font-[family-name:var(--font-mono)] text-[14px] tracking-[0.08em] text-[color:var(--color-mute)] hover:text-[color:var(--color-brass)]"
          >
            {t("account.forgotPassword")}
          </Link>
        )}

        <button type="submit" disabled={loading} className={primaryButtonClass}>
          {mode === "register" ? t("account.registerCta") : t("account.signInCta")}
        </button>
      </form>

      {(providerConfigured("yandex") || providerConfigured("vk")) && (
        <div className="space-y-2">
          <p className="text-center font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
            {t("account.orContinue")}
          </p>
          {providerConfigured("yandex") && (
            <button
              type="button"
              onClick={() => startProviderAuth("yandex")}
              className={`${ghostButtonClass} block w-full text-center`}
            >
              {t("account.continueYandex")}
            </button>
          )}
          {providerConfigured("vk") && (
            <button
              type="button"
              onClick={() => startProviderAuth("vk")}
              className={`${ghostButtonClass} block w-full text-center`}
            >
              {t("account.continueVk")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
