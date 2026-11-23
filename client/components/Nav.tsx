"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { BagLink } from "./cart/BagLink";
import { AccountLink } from "./AccountLink";

export function Nav() {
  const { t } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // Product pages live under the catalogue, so the tab stays lit there too.
  const catalogActive =
    pathname === "/catalog" || pathname.startsWith("/catalog/") || pathname.startsWith("/handle/");
  const isActive = (href: string) => {
    const path = href.split("#")[0];
    return path !== "/" && (pathname === path || pathname.startsWith(`${path}/`));
  };

  const primaryItems = [
    { href: "/#profiles", label: t("nav.profiles") },
    { href: "/studio", label: t("nav.studio") },
  ];

  const secondaryItems = [
    { href: "/about", label: t("nav.about") },
    { href: "/delivery-payment", label: t("nav.delivery") },
    { href: "/contacts", label: t("nav.contacts") },
    { href: "/contacts#help", label: t("nav.help") },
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
        scrolled ? "py-2" : "py-4"
      )}
    >
      <div
        className={cn(
          "mx-4 flex items-center justify-between gap-3 rounded-[2px] border px-4 py-2.5 transition-all duration-500 md:mx-8 md:px-6 md:py-3",
          scrolled
            ? "glass border-[color:color-mix(in_oklab,var(--color-bone)_10%,transparent)]"
            : "border-transparent"
        )}
      >
        <Link
          href="/"
          className="group flex shrink-0 items-baseline gap-2 font-[family-name:var(--font-editorial)]"
        >
          <span className="text-xl italic leading-none tracking-tight text-[color:var(--color-bone)] md:text-2xl">
            {t("brand.wordmark")}
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <Link
            href="/catalog"
            aria-current={catalogActive ? "page" : undefined}
            className={cn(
              "rounded-[2px] px-4 py-2 font-[family-name:var(--font-mono)] text-[15px] uppercase tracking-[0.18em] transition",
              catalogActive
                ? "bg-[color:var(--color-brass)] text-[color:var(--color-ink)] hover:opacity-90"
                : "border border-[color:var(--color-brass)]/50 text-[color:var(--color-brass)] hover:border-[color:var(--color-brass)]"
            )}
          >
            {t("nav.catalog")}
          </Link>
          {primaryItems.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              aria-current={isActive(it.href) ? "page" : undefined}
              className={cn(
                "px-3 py-2 font-[family-name:var(--font-mono)] text-[15px] uppercase tracking-[0.16em] transition hover:text-[color:var(--color-brass)]",
                isActive(it.href)
                  ? "text-[color:var(--color-brass)]"
                  : "text-[color:var(--color-bone-2)]"
              )}
            >
              {it.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <LocaleSwitcher compact />
          {/* `cn` is plain clsx, so a `hidden` passed down here would lose to the
              component's own `inline-flex`. Hide it from the outside instead. */}
          <span className="hidden sm:contents">
            <AccountLink />
          </span>
          <BagLink />
          <button
            type="button"
            className="grid h-9 w-9 place-items-center text-[color:var(--color-bone-2)] md:hidden"
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="font-[family-name:var(--font-mono)] text-[16px] uppercase tracking-[0.2em]">
              {open ? "×" : "☰"}
            </span>
          </button>
        </div>
      </div>

      {open && (
        <nav className="mx-4 mt-2 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)]/95 px-5 py-4 backdrop-blur md:hidden">
          <Link
            href="/catalog"
            onClick={() => setOpen(false)}
            aria-current={catalogActive ? "page" : undefined}
            className={cn(
              "mb-3 block rounded-[2px] px-4 py-3 text-center font-[family-name:var(--font-mono)] text-[15px] uppercase tracking-[0.18em]",
              catalogActive
                ? "bg-[color:var(--color-brass)] text-[color:var(--color-ink)]"
                : "border border-[color:var(--color-brass)]/50 text-[color:var(--color-brass)]"
            )}
          >
            {t("nav.catalog")}
          </Link>
          {primaryItems.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              onClick={() => setOpen(false)}
              className="block py-2.5 font-[family-name:var(--font-mono)] text-[16px] uppercase tracking-[0.18em] text-[color:var(--color-bone-2)]"
            >
              {it.label}
            </Link>
          ))}
          <div className="my-3 border-t border-[color:var(--color-ink-3)] pt-3">
            <p className="mb-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
              {t("nav.more")}
            </p>
            {secondaryItems.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                onClick={() => setOpen(false)}
                className="block py-2 font-[family-name:var(--font-mono)] text-[15px] uppercase tracking-[0.18em] text-[color:var(--color-bone-3)]"
              >
                {it.label}
              </Link>
            ))}
          </div>
          <div className="my-3 border-t border-[color:var(--color-ink-3)] pt-3">
            <AccountLink className="w-full justify-center" />
          </div>
          <a
            href="tel:+79616655188"
            className="mt-2 block py-2 font-[family-name:var(--font-mono)] text-[15px] tracking-[0.06em] text-[color:var(--color-brass)]"
          >
            {t("nav.phone")}
          </a>
        </nav>
      )}
    </header>
  );
}
