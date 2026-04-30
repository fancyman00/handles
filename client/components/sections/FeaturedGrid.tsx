"use client";

import Link from "next/link";
import type { Handle } from "@/lib/handles";
import { HANDLES } from "@/lib/handles";
import { HandleCard } from "@/components/HandleCard";
import { Reveal, RevealLines } from "@/components/Reveal";
import { useI18n } from "@/lib/i18n/provider";

type Props = { handles?: Handle[] };

export function FeaturedGrid({ handles = HANDLES }: Props) {
  const { t } = useI18n();
  const highlighted = handles.filter((h) => h.feature);
  const featured =
    highlighted.length > 0 ? highlighted : handles.slice(0, Math.min(3, handles.length));
  const remainder =
    highlighted.length > 0
      ? handles.filter((h) => !h.feature)
      : handles.slice(featured.length);
  const rest = remainder.slice(0, 5);

  return (
    <section className="relative border-t border-[color:var(--color-ink-3)] py-28 md:py-40">
      <div className="mx-auto max-w-[1600px] px-6 md:px-12">
        <div className="grid grid-cols-1 items-end gap-10 md:grid-cols-12">
          <div className="md:col-span-7">
            <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
              {t("featured.kicker")}
            </p>
            <h2 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-8xl">
              <RevealLines>{t("featured.titleA")}</RevealLines>
              <br />
              <span className="italic text-brass-gradient">
                <RevealLines>{t("featured.titleB")}</RevealLines>
              </span>
            </h2>
          </div>

          <div className="md:col-span-5 md:pl-12">
            <Reveal delay={0.2}>
              <p className="font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)] md:text-lg">
                {t("featured.body")}
              </p>
              <Link
                href="/catalog"
                className="mt-6 inline-flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]"
              >
                {t("featured.seeAll")}
              </Link>
            </Reveal>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-10">
          {featured.map((h, i) => (
            <HandleCard key={h.slug} handle={h} index={i} large />
          ))}
        </div>

        <div className="mt-24 grid grid-cols-2 gap-6 md:grid-cols-5 md:gap-8">
          {rest.map((h, i) => (
            <div
              key={h.slug}
              className={
                i === 1 ? "md:mt-16" : i === 3 ? "md:mt-24" : "md:mt-0"
              }
            >
              <HandleCard handle={h} index={i + 3} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
