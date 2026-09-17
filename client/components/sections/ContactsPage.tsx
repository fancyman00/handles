"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";

export function ContactsPage() {
  const { t } = useI18n();
  const [sent, setSent] = useState(false);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const subject = encodeURIComponent("LONSO — помощь с выбором");
    const body = encodeURIComponent(
      [
        `Имя: ${data.get("name") ?? ""}`,
        `Контакт: ${data.get("phone") ?? ""}`,
        `Фасад: ${data.get("facadeWidth") ?? ""}`,
        `Количество фасадов: ${data.get("facadeCount") ?? ""}`,
        `Отверстия: ${data.get("existingHoles") ?? ""}`,
        `Фото: ${data.get("photo") ?? ""}`,
        "",
        String(data.get("comment") ?? ""),
      ].join("\n")
    );
    window.location.href = `mailto:hello@xn--k1aecbo.xn--p1ai?subject=${subject}&body=${body}`;
    setSent(true);
  }

  return (
    <div className="pt-28">
      <LocalizedDocumentTitle translationKey="pageTitle.contacts" />
      <section className="mx-auto grid max-w-[1200px] grid-cols-1 gap-16 px-6 pb-32 md:grid-cols-12 md:px-12">
        <div className="md:col-span-5">
          <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
            {t("contacts.kicker")}
          </p>
          <h1 className="font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
            {t("contacts.title")}
          </h1>
          <p className="mt-6 font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
            {t("contacts.body")}
          </p>
          <dl className="mt-10 space-y-4 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
            <div>
              <dt>{t("contacts.phone")}</dt>
              <dd className="mt-1 text-[color:var(--color-bone)]">
                <a href="tel:+79616655188">+7 961 665 51 88</a>
              </dd>
            </div>
            <div>
              <dt>{t("contacts.email")}</dt>
              <dd className="mt-1 text-[color:var(--color-bone)]">
                <a href="mailto:hello@xn--k1aecbo.xn--p1ai">hello@лонсо.рф</a>
              </dd>
            </div>
            <div>
              <dt>{t("footer.legalNameLabel")}</dt>
              <dd className="mt-1 text-[color:var(--color-bone)]">{t("footer.legalName")}</dd>
            </div>
            <div>
              <dt>{t("footer.innLabel")}</dt>
              <dd className="mt-1 text-[color:var(--color-bone)]">{t("footer.inn")}</dd>
            </div>
            <div>
              <dt>{t("footer.addressLabel")}</dt>
              <dd className="mt-1 normal-case tracking-normal text-[color:var(--color-bone)]">{t("footer.address")}</dd>
            </div>
          </dl>
        </div>

        <div id="help" className="scroll-mt-28 md:col-span-7">
          <h2 className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
            {t("contacts.formTitle")}
          </h2>
          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <Field name="name" label={t("contacts.name")} required />
            <Field name="phone" label={t("contacts.phoneOrMessenger")} required />
            <Field name="facadeWidth" label={t("contacts.facadeWidth")} />
            <Field name="facadeCount" label={t("contacts.facadeCount")} type="number" />
            <label className="block">
              <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
                {t("contacts.existingHoles")}
              </span>
              <select
                name="existingHoles"
                className="mt-2 w-full border-b border-[color:var(--color-ink-3)] bg-transparent py-2 font-[family-name:var(--font-body)] text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none"
              >
                <option value="unknown">{t("contacts.existingUnknown")}</option>
                <option value="yes">{t("contacts.existingYes")}</option>
                <option value="no">{t("contacts.existingNo")}</option>
              </select>
            </label>
            <Field name="photo" label={t("contacts.photo")} />
            <label className="block">
              <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
                {t("contacts.comment")}
              </span>
              <textarea
                name="comment"
                rows={4}
                className="mt-2 w-full border-b border-[color:var(--color-ink-3)] bg-transparent py-2 font-[family-name:var(--font-body)] text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none"
              />
            </label>
            <label className="flex items-start gap-3 text-sm text-[color:var(--color-bone-2)]">
              <input type="checkbox" name="consent" required className="mt-1" />
              <span>
                {t("contacts.consent")}{" "}
                <Link href="/legal/consent" className="text-[color:var(--color-brass)]">
                  {t("contacts.consentLink")}
                </Link>
              </span>
            </label>
            <button
              type="submit"
              className="rounded-[2px] bg-[color:var(--color-brass)] px-5 py-3 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-ink)]"
            >
              {t("contacts.submit")}
            </button>
            {sent && (
              <p className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)]">
                {t("contacts.submitted")}
              </p>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}

function Field({
  name,
  label,
  required,
  type = "text",
}: {
  name: string;
  label: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
        {label}
      </span>
      <input
        name={name}
        type={type}
        required={required}
        className="mt-2 w-full border-b border-[color:var(--color-ink-3)] bg-transparent py-2 font-[family-name:var(--font-body)] text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none"
      />
    </label>
  );
}
