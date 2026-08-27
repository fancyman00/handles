"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { BagLink } from "./cart/BagLink";

export function Nav() {
  const { t } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  const items = [
    { href: "/catalog", label: t("nav.catalog"), idx: "01" },
    { href: "/studio", label: t("nav.studio"), idx: "02" },
    { href: "/about", label: t("nav.about"), idx: "03" },
    { href: "/delivery-payment", label: t("nav.delivery"), idx: "04" },
    { href: "/contacts", label: t("nav.contacts"), idx: "05" },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-[100] transition-all duration-500",
        scrolled ? "py-3" : "py-5"
      )}
    >
      <div
        className={cn(
          "mx-4 flex items-center justify-between gap-4 rounded-[2px] border px-5 py-3 transition-all duration-500 md:mx-8",
          scrolled
            ? "glass border-[color:color-mix(in_oklab,var(--color-bone)_10%,transparent)]"
            : "border-transparent"
        )}
      >
        <Link
          href="/"
          className="group flex items-baseline gap-3 font-[family-name:var(--font-editorial)]"
        >
          <span className="text-2xl italic leading-none tracking-tight text-[color:var(--color-bone)]">
            {t("brand.wordmark")}
          </span>
          <span className="hidden font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)] lg:inline">
            {t("brand.since")}
          </span>
        </Link>

        <nav className="hidden items-center gap-5 md:flex 3xl:gap-8">
          {items.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className="group relative flex items-baseline gap-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-bone-2)] transition hover:text-[color:var(--color-brass)]"
            >
              <span className="text-[9px] text-[color:var(--color-mute)]">
                {it.idx}
              </span>
              <span>{it.label}</span>
              <span className="absolute -bottom-2 left-0 h-px w-0 bg-[color:var(--color-brass)] transition-all duration-500 group-hover:w-full" />
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href="tel:+79616655188"
            className="hidden font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.18em] text-[color:var(--color-bone-2)] transition hover:text-[color:var(--color-brass)] xl:inline"
          >
            +7 961 665 51 88
          </a>
          <Link
            href="/contacts#help"
            className="hidden rounded-[2px] border border-[color:var(--color-brass)]/40 px-3 py-1.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-brass)] transition hover:border-[color:var(--color-brass)] hover:bg-[color:var(--color-brass)]/10 lg:inline"
          >
            {t("nav.help")}
          </Link>
          <LocaleSwitcher />
          <BagLink />
          <button
            type="button"
            className="grid h-8 w-8 place-items-center text-[color:var(--color-bone-2)] md:hidden"
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.2em]">
              {open ? "×" : "☰"}
            </span>
          </button>
        </div>
      </div>

      {open && (
        <nav className="mx-4 mt-2 rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)]/95 px-5 py-4 backdrop-blur md:hidden">
          {items.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              onClick={() => setOpen(false)}
              className="flex items-baseline gap-3 py-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.22em] text-[color:var(--color-bone-2)]"
            >
              <span className="text-[9px] text-[color:var(--color-mute)]">{it.idx}</span>
              {it.label}
            </Link>
          ))}
          <Link
            href="/contacts#help"
            onClick={() => setOpen(false)}
            className="mt-2 block py-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.22em] text-[color:var(--color-brass)]"
          >
            {t("nav.help")}
          </Link>
        </nav>
      )}
    </header>
  );
}
