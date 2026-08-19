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
  const [time, setTime] = useState("");

  const items = [
    { href: "/catalog", label: t("nav.catalog"), idx: "01" },
    { href: "/studio", label: t("nav.studio"), idx: "02" },
    { href: "/atelier", label: t("nav.atelier"), idx: "03" },
    { href: "/delivery-payment", label: t("nav.delivery"), idx: "04" },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const tick = () => {
      const d = new Date();
      const hh = d.getUTCHours().toString().padStart(2, "0");
      const mm = d.getUTCMinutes().toString().padStart(2, "0");
      setTime(`${hh}:${mm} UTC`);
    };
    tick();
    const i = setInterval(tick, 30000);

    return () => {
      window.removeEventListener("scroll", onScroll);
      clearInterval(i);
    };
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
          "mx-4 flex items-center justify-between gap-6 rounded-[2px] border px-5 py-3 transition-all duration-500 md:mx-8",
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
          <span className="hidden font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)] sm:inline">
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

        <div className="flex items-center gap-3">
          <LocaleSwitcher />
          <span className="hidden font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-mute)] 3xl:inline">
            {time}
          </span>
          <BagLink />
        </div>
      </div>
    </header>
  );
}
