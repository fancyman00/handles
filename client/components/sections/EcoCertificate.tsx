"use client";

import Image from "next/image";
import { Reveal } from "@/components/Reveal";
import { EcoMark, ECO_CERTIFICATE_URL } from "@/components/EcoBadge";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

/**
 * The eco-product certificate of conformity: what it covers, its number and
 * validity, and the scanned document itself. Rendered on About under
 * #documents; every eco badge on the site links here.
 */
export function EcoCertificate({ className }: { className?: string }) {
  const { t } = useI18n();
  const rows: [string, string][] = [
    [t("eco.regLabel"), t("eco.reg")],
    [t("eco.validLabel"), t("eco.valid")],
    [t("eco.scopeLabel"), t("eco.scope")],
    [t("eco.gostLabel"), t("eco.gost")],
    [t("eco.bodyLabel"), t("eco.body")],
    [t("eco.protocolLabel"), t("eco.protocol")],
  ];

  return (
    <section
      id="documents"
      className={cn(
        "scroll-mt-28 border-t border-[color:var(--color-ink-3)]",
        className
      )}
    >
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-12 px-6 py-24 md:grid-cols-12 md:px-12">
        <div className="md:col-span-7">
          <Reveal>
            <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
              {t("eco.kicker")}
            </p>
            <h2 className="flex items-start gap-4 font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
              <EcoMark size={44} className="mt-2 text-[color:var(--color-eco)] md:mt-3" />
              <span>{t("eco.title")}</span>
            </h2>
            <p className="mt-8 max-w-2xl font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
              {t("eco.lead")}
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            <dl className="mt-10 grid grid-cols-1 gap-x-8 gap-y-5 border-t border-[color:var(--color-ink-3)] pt-6 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.2em] sm:grid-cols-2">
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[color:var(--color-mute)]">— {label}</dt>
                  <dd className="mt-1 leading-relaxed text-[color:var(--color-bone)]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-mute)]">
              {t("eco.verify")}
            </p>
          </Reveal>
        </div>

        <div className="md:col-span-5">
          <Reveal delay={0.15}>
            <a
              href={ECO_CERTIFICATE_URL}
              target="_blank"
              rel="noopener"
              className="group block overflow-hidden rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] transition hover:border-[color:var(--color-eco)]/70"
            >
              <div className="relative aspect-[3/4] w-full">
                <Image
                  src={ECO_CERTIFICATE_URL}
                  alt={t("eco.title")}
                  fill
                  sizes="(min-width: 768px) 40vw, 100vw"
                  className="object-cover object-top transition duration-700 group-hover:scale-[1.015]"
                />
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-[color:var(--color-ink-3)] px-4 py-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em]">
                <span className="text-[color:var(--color-eco)] transition group-hover:text-[color:var(--color-bone)]">
                  {t("eco.open")} ↗
                </span>
                <span className="text-[color:var(--color-mute)]">{t("eco.file")}</span>
              </div>
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
