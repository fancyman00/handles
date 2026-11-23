"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { formatRuPhoneInput } from "@/lib/ru-phone";
import { Field, Notice, inputClass, primaryButtonClass } from "./ui";

export function ProfileTab() {
  const { t } = useI18n();
  const { customer, updateProfile, loading } = useAuth();
  const [firstName, setFirstName] = useState(customer?.first_name ?? "");
  const [lastName, setLastName] = useState(customer?.last_name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("idle");
    setError(null);
    const res = await updateProfile({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      phone: phone.trim(),
    });
    if (res.ok) {
      setStatus("saved");
    } else {
      setStatus("error");
      setError(res.message || t("account.genericError"));
    }
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      <p className="text-sm text-[color:var(--color-mute)]">
        {t("account.profileIntro")}
      </p>

      {status === "saved" && (
        <Notice tone="success">{t("account.profileSaved")}</Notice>
      )}
      {status === "error" && <Notice tone="error">{error}</Notice>}

      <Field label={t("account.email")}>
        <input
          type="email"
          value={customer?.email ?? ""}
          readOnly
          className={`${inputClass} opacity-70`}
        />
      </Field>
      <p className="-mt-2 text-[15px] text-[color:var(--color-mute)]">
        {t("account.emailReadonly")}
      </p>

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

      <button type="submit" disabled={loading} className={primaryButtonClass}>
        {t("account.save")}
      </button>
    </form>
  );
}
