"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Component, useMemo, useState, type ReactNode } from "react";
import { preload } from "react-dom";
import { motion } from "motion/react";
import {
  colorsForHandle,
  getFinish,
  type Handle,
  type HandleColorOption,
} from "@/lib/handles";
import { EDGE_PULL_LENGTHS_MM } from "@/lib/handle-spec";
import { MountingExplorer } from "@/components/MountingDiagram";
import { useI18n } from "@/lib/i18n/provider";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";
import { EcoBadge } from "@/components/EcoBadge";
import { CartMoney } from "@/components/cart/CartMoney";

const Handle3D = dynamic(
  () => import("@/components/three/Handle3D").then((m) => m.Handle3D),
  { ssr: false }
);

type Props = { handles: Handle[] };

export function HomeStage1({ handles }: Props) {
  const { t } = useI18n();
  const feature =
    handles.find((h) => h.slug === "handles") ??
    handles.find((h) => h.slug === "pryamaya") ??
    handles[0];
  const colorOptions = useMemo(
    () => (feature ? colorsForHandle(feature) : []),
    [feature]
  );
  const [webglFailed, setWebglFailed] = useState(false);
  const activeColor =
    colorOptions.find((o) => o.id === feature?.finish) ?? colorOptions[0];
  // Start the hero GLB download with the HTML instead of after the three.js
  // chunk has loaded and mounted — the model is the largest thing on the page.
  const heroModelUrl = activeColor?.modelUrl ?? feature?.modelUrl ?? null;
  if (heroModelUrl) preload(heroModelUrl, { as: "fetch", crossOrigin: "anonymous" });
  const heroHandle = feature
    ? {
        ...feature,
        finish: activeColor?.id ?? feature.finish,
        modelUrl: activeColor?.modelUrl ?? feature.modelUrl,
        finishTextureUrl: null,
      }
    : null;

  // The finishes the Seller set up in Admin (name + swatch), in Admin order;
  // the same finish on several handles is shown once.
  const displayFinishes = useMemo(() => {
    const seen = new Map<string, HandleColorOption>();
    for (const h of handles) {
      for (const c of colorsForHandle(h)) {
        if (!seen.has(c.id)) seen.set(c.id, c);
      }
    }
    return Array.from(seen.values());
  }, [handles]);

  return (
    <>
      <LocalizedDocumentTitle translationKey="pageTitle.home" />

      {/* Hero */}
      <section className="relative isolate flex min-h-[100svh] flex-col overflow-hidden pt-28">
        <div className="relative z-10 mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 items-start gap-10 px-6 pb-16 md:grid-cols-12 md:px-12 md:pb-20">
          <div className="flex flex-col justify-center md:col-span-6">
            <p className="mb-6 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
              {t("hero.kicker")}
            </p>
            <h1 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-7xl">
              {t("hero.titleA")}
              <br />
              {t("hero.titleB")}{" "}
              <em className="italic text-brass-gradient">{t("hero.titleBem")}</em>
            </h1>
            <p className="mt-6 max-w-xl font-[family-name:var(--font-body)] text-lg leading-relaxed text-[color:var(--color-bone-2)]">
              {t("hero.descriptor")}
            </p>
            <p className="mt-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.2em] text-[color:var(--color-brass)]">
              {t("hero.coords")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/catalog"
                className="rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] px-8 py-4 font-[family-name:var(--font-mono)] text-[16px] font-medium uppercase tracking-[0.2em] text-[color:var(--color-bone)] transition hover:border-[color:var(--color-brass-deep)] hover:bg-[color:var(--color-brass-deep)] hover:text-[color:var(--color-ink)]"
              >
                {t("hero.cta")}
              </Link>
              <Link
                href="/#profiles"
                className="rounded-[2px] border border-[color:var(--color-brass)]/50 px-5 py-4 font-[family-name:var(--font-mono)] text-[15px] uppercase tracking-[0.2em] text-[color:var(--color-brass)] transition hover:border-[color:var(--color-brass)]"
              >
                {t("hero.try")}
              </Link>
            </div>
            <HeroDelivery className="mt-8 md:hidden" />
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <p className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
                {t("hero.trust")}
              </p>
              <EcoBadge />
            </div>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-[color:var(--color-ink-3)] pt-6">
              {[1, 2, 3].map((n) => (
                <div key={n}>
                  <div className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
                    {t(`hero.stat${n}n`)}
                  </div>
                  <div className="mt-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
                    {t(`hero.stat${n}l`)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative flex flex-col md:col-span-6 md:min-h-[calc(100svh-11rem)]">
            <HeroDelivery className="mb-5 hidden md:mb-6 md:block" />
            <div className="flex flex-1 items-center justify-center">
              <div className="mx-auto aspect-square w-[min(100%,58svh)] min-w-0 overflow-hidden rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] md:w-[min(100%,calc(100svh-24rem))]">
                {heroHandle && !webglFailed ? (
                  <WebGlGuard onFail={() => setWebglFailed(true)}>
                    <Handle3D
                      handle={heroHandle}
                      autoRotate
                      lengthMm={396}
                    />
                  </WebGlGuard>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
                    <div
                      className="h-24 w-24 rounded-full border border-[color:var(--color-bone)]/35"
                      style={{
                        background: getFinish(activeColor?.id ?? "matte-gold").hex,
                      }}
                    />
                    <p className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                      {t("hero.hudCaption")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Privileges */}
      <section
        id="privileges"
        className="scroll-mt-28 border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-24"
      >
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-4 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            {t("home.privilegesKicker")}
          </p>
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="max-w-3xl font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
                {t("home.privilegesTitle")}
              </h2>
              <p className="mt-5 max-w-2xl font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
                {t("home.privilegesBody")}
              </p>
            </div>
            <Link
              href="/account"
              className="shrink-0 self-start font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition hover:decoration-[color:var(--color-brass)]"
            >
              {t("home.privilegesCta")} →
            </Link>
          </div>
          <ol className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { threshold: 50_000, percent: 3 },
              { threshold: 100_000, percent: 5 },
              { threshold: 250_000, percent: 10 },
              { threshold: 500_000, percent: 15 },
            ].map(({ threshold, percent }) => (
              <li
                key={threshold}
                className="border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)]/40 p-5 md:p-6"
              >
                <span className="font-[family-name:var(--font-editorial)] text-4xl italic text-[color:var(--color-brass)] md:text-5xl">
                  −{percent}%
                </span>
                <p className="mt-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.16em] text-[color:var(--color-bone-2)]">
                  {t("home.privilegesFrom")}{" "}
                  <CartMoney amount={threshold} currencyCode="RUB" />
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-5 max-w-3xl font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-mute)]">
            {t("home.privilegesHint")}
          </p>
        </div>
      </section>

      {/* Profiles */}
      <section
        id="profiles"
        className="scroll-mt-28 border-t border-[color:var(--color-ink-3)] py-24"
      >
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-4 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            {t("home.profilesKicker")}
          </p>
          <h2 className="max-w-3xl font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
            {t("home.profilesTitle")}
          </h2>
          <p className="mt-5 max-w-2xl font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
            {t("home.profilesBody")}
          </p>

          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
            <ProfileCard
              title={t("home.profile39Title")}
              spec={t("home.profile39Spec")}
              body={t("home.profile39Body")}
              dims={t("home.profile39Dims")}
              href="/catalog?profile=concealed"
              cta={t("home.profileCta")}
            />
            <ProfileCard
              title={t("home.profile32Title")}
              spec={t("home.profile32Spec")}
              body={t("home.profile32Body")}
              dims={t("home.profile32Dims")}
              href="/catalog?profile=straight"
              cta={t("home.profileCta")}
            />
          </div>
        </div>
      </section>

      {/* Why */}
      <section className="border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-24">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-4 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            {t("home.whyKicker")}
          </p>
          <h2 className="max-w-3xl font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
            {t("home.whyTitle")}
          </h2>
          <p className="mt-5 max-w-2xl font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
            {t("home.whyBody")}
          </p>
          <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <li
                key={n}
                className="rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)]/40 px-5 py-4 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)]"
              >
                {t(`home.why${n}`)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Sizes — copy on the left, drawing fills the right, as on /atelier */}
      <section className="border-t border-[color:var(--color-ink-3)] py-24">
        <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-12 px-6 md:px-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="mb-4 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              {t("home.sizesKicker")}
            </p>
            <h2 className="max-w-3xl font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
              {t("home.sizesTitle")}
            </h2>
            <p className="mt-5 max-w-md font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
              {t("home.sizesBody")}
            </p>
          </div>
          <MountingExplorer
            className="lg:col-span-7"
            sizesMm={[...EDGE_PULL_LENGTHS_MM]}
            initialMm={296}
          />
        </div>
      </section>

      {/* Finishes */}
      <section className="border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-24">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-4 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            {t("home.finishesKicker")}
          </p>
          <h2 className="max-w-3xl font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
            {t("home.finishesTitle")}
          </h2>
          <p className="mt-5 max-w-2xl font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
            {t("home.finishesBody")}
          </p>
          <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {displayFinishes.map((color) => (
              <Link
                key={color.id}
                href={`/catalog?finish=${color.id}`}
                className="group rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)]/30 p-4 transition hover:-translate-y-0.5 hover:border-[color:var(--color-brass)]"
              >
                <div
                  className="aspect-square rounded-sm border border-[color:var(--color-bone)]/35 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28),0_6px_18px_-8px_rgba(0,0,0,0.6)]"
                  style={{
                    background: color.textureUrl
                      ? `url(${JSON.stringify(color.textureUrl)}) center / cover, ${getFinish(color.id).hex}`
                      : getFinish(color.id).hex,
                  }}
                />
                <p className="mt-3 flex items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-bone-2)] group-hover:text-[color:var(--color-brass)]">
                  <span>{color.label || t(`finishes.${color.id}`)}</span>
                  <span aria-hidden className="text-[color:var(--color-brass)]">→</span>
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Mounting */}
      <section className="border-t border-[color:var(--color-ink-3)] py-24">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-4 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            {t("home.mountKicker")}
          </p>
          <h2 className="max-w-3xl font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
            {t("home.mountTitle")}
          </h2>
          <p className="mt-5 max-w-2xl font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
            {t("home.mountBody")}
          </p>
          <Link
            href="/atelier"
            className="mt-8 inline-flex font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition hover:decoration-[color:var(--color-brass)]"
          >
            {t("home.mountCta")} →
          </Link>
        </div>
      </section>

      {/* Pro path */}
      <section className="border-t border-[color:var(--color-ink-3)] py-24">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <p className="mb-4 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            {t("home.proKicker")}
          </p>
          <h2 className="max-w-3xl font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-5xl">
            {t("home.proTitle")}
          </h2>
          <p className="mt-5 max-w-2xl font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
            {t("home.proBody")}
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href="/studio"
              className="rounded-[2px] bg-[color:var(--color-brass)] px-5 py-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-bone)] transition hover:bg-[color:var(--color-brass-deep)] hover:text-[color:var(--color-ink)]"
            >
              {t("home.proStudio")}
            </Link>
            <Link
              href="/atelier#sizing"
              className="rounded-[2px] border border-[color:var(--color-brass)]/50 px-5 py-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] transition hover:border-[color:var(--color-brass)]"
            >
              {t("home.proGuide")}
            </Link>
            <Link
              href="/contacts#help"
              className="rounded-[2px] border border-[color:var(--color-ink-3)] px-5 py-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-bone-2)] transition hover:border-[color:var(--color-brass)]/50 hover:text-[color:var(--color-brass)]"
            >
              {t("home.proHelp")}
            </Link>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-28">
        <div className="mx-auto max-w-[1600px] px-6 text-center md:px-12">
          <h2 className="mx-auto max-w-3xl font-[family-name:var(--font-editorial)] text-4xl leading-tight tracking-tight text-[color:var(--color-bone)] md:text-6xl">
            {t("home.finalTitle")}
          </h2>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link
              href="/catalog"
              className="rounded-[2px] bg-[color:var(--color-brass)] px-5 py-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-bone)] transition hover:bg-[color:var(--color-brass-deep)] hover:text-[color:var(--color-ink)]"
            >
              {t("home.finalCatalog")}
            </Link>
            <Link
              href="/contacts#help"
              className="rounded-[2px] border border-[color:var(--color-brass)]/50 px-5 py-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] transition hover:border-[color:var(--color-brass)] hover:bg-[color:var(--color-brass)]/10"
            >
              {t("home.finalHelp")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function HeroDelivery({ className }: { className?: string }) {
  const { t } = useI18n();
  const methods = [
    t("hero.deliveryYandex"),
    t("hero.deliveryOzon"),
    t("hero.deliveryWb"),
    t("hero.deliveryPickup"),
  ];

  return (
    <Link
      href="/delivery-payment"
      className={`group block ${className ?? ""}`}
    >
      <p className="flex items-center gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
        <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
        {t("hero.deliveryKicker")}
      </p>
      <p className="mt-3 font-[family-name:var(--font-editorial)] text-2xl italic leading-tight tracking-tight text-[color:var(--color-bone)] md:text-3xl">
        {t("hero.deliveryTitle")}
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {methods.map((method) => (
          <li
            key={method}
            className="rounded-[2px] border border-[color:var(--color-brass)]/45 px-3 py-1.5 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.16em] text-[color:var(--color-bone-2)]"
          >
            {method}
          </li>
        ))}
      </ul>
      <p className="mt-3 max-w-md font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-mute)]">
        {t("hero.deliveryNote")}
      </p>
      <p className="mt-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition group-hover:decoration-[color:var(--color-brass)]">
        {t("hero.deliveryLink")} →
      </p>
    </Link>
  );
}

function ProfileCard({
  title,
  spec,
  body,
  dims,
  href,
  cta,
}: {
  title: string;
  spec: string;
  body: string;
  dims: string;
  href: string;
  cta: string;
}) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.7 }}
      className="flex flex-col rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-6 md:p-8"
    >
      <h3 className="font-[family-name:var(--font-editorial)] text-3xl italic tracking-tight text-[color:var(--color-bone)]">
        {title}
      </h3>
      <p className="mt-2 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
        {spec}
      </p>
      <p className="mt-4 flex-1 font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)]">
        {body}
      </p>
      <p className="mt-4 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.16em] text-[color:var(--color-mute)]">
        {dims}
      </p>
      <Link
        href={href}
        className="mt-8 inline-flex font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition hover:decoration-[color:var(--color-brass)]"
      >
        {cta} →
      </Link>
    </motion.article>
  );
}

class WebGlGuard extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}
