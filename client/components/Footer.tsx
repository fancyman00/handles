"use client";

import Link from "next/link";
import { MarqueeStrip } from "./MarqueeStrip";
import { useI18n } from "@/lib/i18n/provider";
import { LocaleSwitcher } from "./LocaleSwitcher";

export function Footer() {
  const { t, tList } = useI18n();

  return (
    <footer className="relative mt-40 overflow-hidden border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)]">
      <div className="relative z-10">
        <MarqueeStrip items={tList("footer.marqueeCities")} size="sm" />
      </div>

      <div className="relative z-10 mx-auto grid max-w-[1600px] grid-cols-1 gap-12 px-6 pb-10 pt-20 md:grid-cols-12 md:px-12">
        <div className="md:col-span-5">
          <h3 className="font-[family-name:var(--font-editorial)] text-5xl italic leading-[0.95] tracking-tight md:text-7xl">
            {t("footer.headA")}
            <br />
            {t("footer.headB")}
            <br />
            <span className="text-brass-gradient">{t("footer.headC")}</span>
          </h3>
          <p className="mt-8 max-w-md font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)]">
            {t("footer.body")}
          </p>

          <form className="mt-8 flex max-w-md items-center border-b border-[color:var(--color-brass)]/30 pb-2">
            <input
              type="email"
              placeholder={t("footer.emailPlaceholder")}
              className="flex-1 bg-transparent font-[family-name:var(--font-mono)] text-sm text-[color:var(--color-bone)] placeholder:text-[color:var(--color-mute)] focus:outline-none"
            />
            <button
              type="submit"
              className="group flex items-center gap-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-brass)]"
            >
              {t("footer.subscribe")}
              <span className="transition group-hover:translate-x-1">→</span>
            </button>
          </form>

          <div className="mt-6 flex items-center gap-3">
            <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
              —
            </span>
            <LocaleSwitcher />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 md:col-span-7 md:grid-cols-4">
          <FooterCol
            title={t("footer.colShop")}
            links={[
              [t("footer.lShopCatalog"), "/catalog"],
              [t("footer.lShopNew"), "/catalog?sort=new"],
              [t("footer.lShopLtd"), "/catalog?edition=true"],
              [t("footer.lShopKit"), "/catalog"],
            ]}
          />
          <FooterCol
            title={t("footer.colAtelier")}
            links={[
              [t("footer.lAteStory"), "/atelier"],
              [t("footer.lAteMakers"), "/atelier#principles"],
              [t("footer.lAteProcess"), "/atelier#principles"],
              [t("footer.lAtePress"), "/atelier#care"],
            ]}
          />
          <FooterCol
            title={t("footer.colTools")}
            links={[
              [t("footer.lToolStudio"), "/studio"],
              [t("footer.lToolFinishes"), "/studio#finishes"],
              [t("footer.lToolTrade"), "/atelier"],
              [t("footer.lToolCare"), "/atelier#care"],
            ]}
          />
          <FooterCol
            title={t("footer.colContact")}
            links={[
              ["hello@lonso.studio", "mailto:hello@lonso.studio"],
              ["+7 961 665 51 88", "tel:+79616655188"],
              ["Instagram", "#"],
              ["Pinterest", "#"],
            ]}
          />
        </div>
      </div>

      <div className="relative z-10 mx-auto flex max-w-[1600px] items-end justify-between gap-4 border-t border-[color:var(--color-ink-3)] px-6 py-6 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)] md:px-12">
        <span>{t("footer.rights")}</span>
        <span className="hidden md:inline">{t("footer.builtIn")}</span>
        <span className="text-[color:var(--color-brass)]">
          {t("footer.siteTag")}
        </span>
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 flex select-none items-center justify-center overflow-hidden whitespace-nowrap font-[family-name:var(--font-display)] text-[clamp(12rem,36vw,38rem)] font-bold leading-none tracking-tighter text-[color:var(--color-bone)] opacity-[0.025]"
      >
        {t("brand.wordmarkBig")}
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: [string, string][];
}) {
  return (
    <div>
      <h4 className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-mute)]">
        {title}
      </h4>
      <ul className="mt-4 space-y-3">
        {links.map(([label, href]) => (
          <li key={label}>
            <Link
              href={href}
              className="group inline-flex items-center gap-1 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)] transition hover:text-[color:var(--color-brass)]"
            >
              <span className="h-px w-0 bg-[color:var(--color-brass)] transition-all duration-300 group-hover:w-3" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
