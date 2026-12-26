"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  FINISHES,
  centresForHandle,
  colorsForHandle,
  getFinish,
  materialsForFinish,
  pickVariantForHandle,
  profileLabelKey,
  profileSpecKey,
  translateCollection,
  type Finish,
  type Handle,
} from "@/lib/handles";
import { formatPrice } from "@/lib/utils";
import { AddToBagButton } from "@/components/cart/AddToBagButton";
import { ProductBagSummary } from "@/components/cart/ProductBagSummary";
import { HandleCard } from "@/components/HandleCard";
import { MountingDiagram } from "@/components/MountingDiagram";
import { SelectionSteps } from "@/components/SelectionSteps";
import { Reveal } from "@/components/Reveal";
import { EcoBadge, EcoMark, ECO_CERTIFICATE_ANCHOR } from "@/components/EcoBadge";
import {
  formatMountingLabel,
  mountingForLength,
} from "@/lib/handle-mounting";
import { useI18n } from "@/lib/i18n/provider";

const Handle3D = dynamic(
  () => import("@/components/three/Handle3D").then((m) => m.Handle3D),
  { ssr: false }
);

type Props = { handle: Handle; allHandles: Handle[] };

export function ProductDetail({ handle, allHandles }: Props) {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const colorOptions = useMemo(() => colorsForHandle(handle), [handle]);
  const sizeOptions = useMemo(() => centresForHandle(handle), [handle]);
  const [finishId, setFinishId] = useState<Finish["id"]>(() => {
    const fromQuery = searchParams.get("finish");
    if (fromQuery && colorOptions.some((option) => option.id === fromQuery)) {
      return fromQuery;
    }
    return (
      colorOptions.find((option) => option.id === handle.finish)?.id ??
      colorOptions[0]?.id ??
      handle.finish
    );
  });
  const [autoRotate, setAutoRotate] = useState(true);
  const [media, setMedia] = useState<"3d" | string>("3d");
  const [centres, setCentres] = useState(() => {
    const fromStudio = Number(searchParams.get("size"));
    if (sizeOptions.includes(fromStudio)) return fromStudio;
    const preferred = handle.dimensions.length;
    if (sizeOptions.includes(preferred)) return preferred;
    return sizeOptions[Math.min(4, sizeOptions.length - 1)] ?? 128;
  });
  const [qty, setQty] = useState(1);

  const finish = useMemo(() => getFinish(finishId), [finishId]);
  const materials = useMemo(
    () => materialsForFinish(handle.materials, finishId, t),
    [handle.materials, finishId, t]
  );

  const current = useMemo(
    () => ({
      ...handle,
      finish: finishId,
      modelUrl: colorOptions.find((option) => option.id === finishId)?.modelUrl ?? handle.modelUrl,
      finishTextureUrl: null,
    }),
    [handle, finishId, colorOptions]
  );

  const descKey = `handles.${handle.slug}-d`;
  const translatedDesc = t(descKey);
  const description =
    translatedDesc !== descKey ? translatedDesc : (handle.description ?? "");

  const quoteKey = `handles.${handle.slug}-m`;
  const translatedQuote = t(quoteKey);
  const manifesto =
    translatedQuote !== quoteKey
      ? translatedQuote
      : (handle.manifestoQuote ?? description);

  const related = allHandles.filter((h) => h.slug !== handle.slug).slice(0, 4);
  const selectedVariant = pickVariantForHandle(handle, finishId, centres);
  const unitPrice = selectedVariant?.price ?? handle.price;
  const unitCurrency = selectedVariant?.currency ?? handle.currency;
  const mountingGuide = handle.mountingGuide;
  const selectedMounting = mountingForLength(centres, mountingGuide);
  const mountingLabel = selectedMounting
    ? formatMountingLabel(selectedMounting, t, t("common.mm"))
    : null;

  return (
    <div className="pt-28">
      {/* Breadcrumb */}
      <div className="mx-auto max-w-[1600px] px-6 pb-6 md:px-12">
        <nav className="flex items-center gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
          <Link href="/catalog" className="hover:text-[color:var(--color-brass)]">
            {t("product.crumbCatalog")}
          </Link>
          <span>/</span>
          <span>{translateCollection(handle.collection, t)}</span>
          <span>/</span>
          <span className="text-[color:var(--color-bone)]">{handle.name}</span>
        </nav>
      </div>

      <section className="mx-auto grid max-w-[1600px] grid-cols-1 gap-12 px-6 pb-28 md:grid-cols-12 md:px-12">
        {/* 3D */}
        <div className="relative md:col-span-7">
          <div className="sticky top-28 aspect-square overflow-hidden rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)]">
            {media === "3d" ? (
              <Handle3D
                handle={current}
                autoRotate={autoRotate}
                lengthMm={centres}
              />
            ) : (
              <img
                src={media}
                alt={handle.name}
                className="h-full w-full object-contain p-6 md:p-10"
              />
            )}

            <div className="pointer-events-none absolute inset-0">
              <svg
                aria-hidden
                className="h-full w-full text-[color:var(--color-brass)]/30"
                fill="none"
              >
                <line x1="50%" y1="0" x2="50%" y2="20" stroke="currentColor" />
                <line x1="50%" y1="100%" x2="50%" y2="calc(100% - 20px)" stroke="currentColor" />
                <line x1="0" y1="50%" x2="20" y2="50%" stroke="currentColor" />
                <line x1="100%" y1="50%" x2="calc(100% - 20px)" y2="50%" stroke="currentColor" />
              </svg>
            </div>

            {/* The 3D hints only make sense while the 3D view is showing. */}
            {media === "3d" && (
              <div className="absolute left-4 top-4 flex items-center gap-3 rounded-[2px] bg-[color:var(--color-ink)]/72 px-2 py-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-bone)] backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-[color:var(--color-brass)] shadow-[0_0_12px_rgba(122,128,136,0.9)]" />
                {t("product.live")}
              </div>
            )}

            <div className="absolute bottom-4 left-4 z-10 flex max-w-[55%] gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setMedia("3d")}
                className={`h-12 min-w-12 rounded-[2px] border bg-[color:var(--color-ink)]/80 font-[family-name:var(--font-mono)] text-[12px] uppercase text-[color:var(--color-bone)] backdrop-blur ${media === "3d" ? "border-[color:var(--color-brass)]" : "border-[color:var(--color-ink-3)]"}`}
              >
                3D
              </button>
              {(handle.images ?? [])
                .filter((image) => !image.finish || image.finish === finishId)
                .map(({ url }, index) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setMedia(url)}
                  className={`h-12 min-w-12 overflow-hidden rounded-[2px] border ${media === url ? "border-[color:var(--color-brass)]" : "border-[color:var(--color-ink-3)]"}`}
                  aria-label={`Фото ${index + 1}`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
                ))}
            </div>

            <div className="absolute bottom-4 right-4 flex items-center gap-2">
              {media === "3d" && (
                <button
                  type="button"
                  onClick={() => setAutoRotate((a) => !a)}
                  className="rounded-full border border-[color:var(--color-brass)]/40 bg-[color:var(--color-ink)]/60 px-3 py-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-bone-2)] backdrop-blur transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-brass)]"
                >
                  {autoRotate ? t("product.pause") : t("product.play")}
                </button>
              )}
              <Link
                href={{
                  pathname: "/studio",
                  query: { handle: handle.slug, finish: finishId, size: centres },
                }}
                className="rounded-full border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] px-3 py-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-ink)] hover:text-[color:var(--color-brass)]"
              >
                {t("product.tryOn")}
              </Link>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="md:col-span-5">
          <Reveal>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
                <span className="block h-px w-8 bg-[color:var(--color-brass)]" />
                {t(profileLabelKey(handle))}
              </p>
              <EcoBadge />
            </div>
            <h1 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.92] tracking-tight text-[color:var(--color-bone)] md:text-6xl">
              {t("product.titleTemplate", {
                profile: t(profileLabelKey(handle)),
                finish: t(`finishes.${finishId}`),
                length: String(centres),
              })}
            </h1>
            <p className="mt-2 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
              {t(profileSpecKey(handle))}
            </p>
            <p className="mt-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
              {t("product.subtitleTemplate", {
                length: String(centres),
                mounting: mountingLabel ?? "—",
              })}
            </p>
            <p className="mt-4 font-[family-name:var(--font-body)] text-base leading-relaxed text-[color:var(--color-bone-2)]">
              {description}
            </p>
            <p className="mt-3 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-mute)]">
              {t("product.originNote")}
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            {manifesto.trim() ? (
              <blockquote className="mt-6 border-l border-[color:var(--color-brass)] pl-4 font-[family-name:var(--font-editorial)] text-xl italic leading-snug text-[color:var(--color-bone-3)]">
                &ldquo;{manifesto}&rdquo;
                {handle.designer && handle.designer !== "—" ? (
                  <footer className="mt-2 font-[family-name:var(--font-mono)] text-[13px] uppercase not-italic tracking-[0.25em] text-[color:var(--color-mute)]">
                    — {handle.designer}
                    {handle.year ? `, ${handle.year}` : ""}
                  </footer>
                ) : null}
              </blockquote>
            ) : null}
          </Reveal>

          {/* Configurator: length → finish → quantity. Not sticky: the 3D
              viewer already pins on the left, and a pinned panel here would
              slide over the specs and mounting diagram scrolling beneath it. */}
          <div className="mt-8 rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)] p-5 md:p-6">
            <SelectionSteps active="qty" className="mb-6" />

            {/* Length picker */}
            <div>
              <div className="mb-3 flex items-center justify-between gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
                <span>{t("product.sizeLength")}</span>
                <span className="text-[color:var(--color-brass)]">
                  {centres} {t("common.mm")}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {sizeOptions.map((c) => {
                  const variant = pickVariantForHandle(handle, finishId, c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCentres(c)}
                      className={`min-w-[80px] flex-1 rounded-[2px] border px-2 py-2.5 font-[family-name:var(--font-mono)] uppercase transition ${
                        centres === c
                          ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/10 text-[color:var(--color-brass)]"
                          : "border-[color:var(--color-ink-3)] text-[color:var(--color-bone-2)] hover:border-[color:var(--color-brass)]/50"
                      }`}
                    >
                      <span className="block text-[13px] tracking-[0.22em]">{c} мм</span>
                      <span className="mt-0.5 block text-[12px] tracking-[0.08em] opacity-75">
                        {formatPrice(variant?.price ?? handle.price, variant?.currency ?? handle.currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
              {mountingLabel ? (
                <p className="mt-3 font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)]">
                  <span className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-brass)]">
                    {t("product.mounting")}
                  </span>
                  <span className="mx-2 text-[color:var(--color-mute)]">·</span>
                  {mountingLabel}
                </p>
              ) : null}
            </div>

            {/* Finish picker */}
            <div className="mt-6 border-t border-[color:var(--color-ink-3)] pt-6">
              <div className="mb-4 flex items-center justify-between font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em]">
                <span className="text-[color:var(--color-mute)]">
                  {t("product.finish")}
                </span>
                <AnimatePresence mode="wait">
                  <motion.span
                    key={finishId}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.3 }}
                    className="text-[color:var(--color-brass)]"
                  >
                    {t(`finishes.${finishId}`)}
                  </motion.span>
                </AnimatePresence>
              </div>
              <motion.div className="grid grid-cols-5 gap-2">
                {colorOptions.map((opt) => {
                  const f = FINISHES.find((x) => x.id === opt.id) ?? FINISHES[0]!;
                  const isActive = opt.id === finishId;
                  const swatchBackground = opt.textureUrl
                    ? `url(${JSON.stringify(opt.textureUrl)}) center / cover`
                    : `radial-gradient(120% 80% at 30% 20%, ${lighten(
                        f.hex,
                        40
                      )} 0%, ${f.hex} 50%, ${darken(f.hex, 40)} 100%)`;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-label={t(`finishes.${opt.id}`)}
                      onClick={() => setFinishId(opt.id)}
                      className={`group relative aspect-square rounded-full border-2 transition hover:z-20 focus-visible:z-20 ${
                        isActive
                          ? "border-[color:var(--color-brass)] scale-110"
                          : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]"
                      }`}
                    >
                      <span
                        className="absolute inset-1 rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,0.3),0_0_0_1px_rgba(0,0,0,0.25)]"
                        style={{ background: swatchBackground }}
                      />
                      {/* Enlarged texture preview: the 60px swatch hides the brushing, so hover blows it up. */}
                      <span
                        aria-hidden
                        className="pointer-events-none absolute bottom-full left-1/2 mb-3 block w-44 -translate-x-1/2 translate-y-2 scale-95 rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-2 opacity-0 shadow-[0_18px_40px_rgba(0,0,0,0.45)] transition duration-200 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                      >
                        <span
                          className="block aspect-square w-full rounded-[2px]"
                          style={{
                            background: opt.textureUrl
                              ? `url(${JSON.stringify(opt.textureUrl)}) center / 200%`
                              : swatchBackground,
                          }}
                        />
                        <span className="mt-2 block text-center font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.25em] text-[color:var(--color-bone-2)]">
                          {t(`finishes.${opt.id}`)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            </div>

            {/* Purchase */}
            <div className="mt-6 border-t border-[color:var(--color-ink-3)] pt-6">
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex-1">
                  <p className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-bone-2)]">
                    {t("product.perPiece")}
                  </p>
                  {/* Price in the darkest ink, bold sans: the grey italic serif got lost on the light theme. */}
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <p className="font-[family-name:var(--font-body)] text-4xl font-bold leading-none tabular-nums tracking-tight text-[color:var(--color-bone)] md:text-5xl">
                      {formatPrice(unitPrice, unitCurrency)}
                    </p>
                    <p className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
                      {t("product.tax")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-[2px] border border-[color:var(--color-ink-3)] p-1">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 font-[family-name:var(--font-mono)] text-[15px] text-[color:var(--color-bone-2)] transition hover:text-[color:var(--color-brass)]"
                    aria-label={t("product.decrease")}
                  >
                    –
                  </button>
                  <span className="min-w-[2ch] text-center font-[family-name:var(--font-mono)] text-sm text-[color:var(--color-bone)]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    className="px-3 py-2 font-[family-name:var(--font-mono)] text-[15px] text-[color:var(--color-bone-2)] transition hover:text-[color:var(--color-brass)]"
                    aria-label={t("product.increase")}
                  >
                    +
                  </button>
                </div>
              </div>

              <AddToBagButton
                handle={handle}
                finishId={finishId}
                sizeMm={centres}
                quantity={qty}
              />
            </div>

            <ProductBagSummary handle={handle} />
          </div>

          <Link
            href="/contacts#help"
            className="mt-3 inline-flex font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition hover:decoration-[color:var(--color-brass)]"
          >
            {t("product.helpSize")} →
          </Link>

          {/* Specs */}
          <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-4 border-t border-[color:var(--color-ink-3)] pt-6 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em]">
            <Spec label={t("product.length")} value={`${centres} ${t("common.mm")}`} />
            <Spec label={t("product.mounting")} value={mountingLabel ?? "—"} />
            <Spec label={t("product.width")} value={`${handle.dimensions.width} ${t("common.mm")}`} />
            <Spec label={t("product.projection")} value={`${handle.dimensions.projection} ${t("common.mm")}`} />
            <Spec label={t("product.weight")} value={`${handle.weight} ${t("common.g")}`} />
            {handle.madeIn ? <Spec label={t("product.madeIn")} value={handle.madeIn} /> : null}
            <Spec label={t("product.edition")} value={handle.edition ?? t("product.editionOpen")} />
            <Spec
              label={t("product.lead")}
              value={t("common.ships", { n: String(handle.leadDays) })}
            />
          </div>

          <div className="mt-6 border-t border-[color:var(--color-ink-3)] pt-6">
            <p className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-mute)]">
              {t("product.mountingHint")}{" "}
              <Link
                href="/atelier#sizing"
                className="text-[color:var(--color-brass)] underline-offset-4 hover:underline"
              >
                {t("product.mountingGuide")}
              </Link>
            </p>
            <MountingDiagram
              className="mt-5"
              entry={selectedMounting ?? { lengthMm: centres }}
              widthMm={handle.dimensions.width}
              maxLengthMm={Math.max(...sizeOptions, centres)}
            />
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-mute)] sm:grid-cols-3">
            <Perk icon="◎" label={t("product.perk1")} />
            <Perk icon="↺" label={t("product.perk2")} />
            <Perk icon="✦" label={t("product.perk3")} />
            <Perk icon="+" label={t("product.perk4")} />
            <Perk icon="=" label={t("product.perk5")} />
            <Link
              href={ECO_CERTIFICATE_ANCHOR}
              title={t("eco.badgeHint")}
              className="flex items-center gap-2.5 border-[1.5px] border-[color:var(--color-eco)] bg-[color:var(--color-eco)]/12 px-3 py-3 font-medium text-[color:var(--color-eco)] transition hover:bg-[color:var(--color-eco)]/22"
            >
              <EcoMark size={22} />
              <span>{t("eco.perk")}</span>
            </Link>
          </div>

          {materials.length > 0 ? (
          <div className="mt-10 border-t border-[color:var(--color-ink-3)] pt-6">
            <h3 className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              {t("product.materials")}
            </h3>
            <ul className="mt-3 space-y-1">
              {materials.map((m, i) => (
                <li
                  key={i}
                  className="flex items-center gap-3 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)]"
                >
                  <span className="h-px w-4 bg-[color:var(--color-brass)]" />
                  {m}
                </li>
              ))}
            </ul>
          </div>
          ) : null}
        </div>
      </section>

      {/* Related */}
      <section className="border-t border-[color:var(--color-ink-3)] py-24">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-[family-name:var(--font-editorial)] text-4xl italic tracking-tight text-[color:var(--color-bone)] md:text-6xl">
              {t("product.relA")}{" "}
              <span className="text-brass-gradient">{t("product.relB")}</span>
            </h2>
            <Link
              href="/catalog"
              className="hidden font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition hover:decoration-[color:var(--color-brass)] md:inline"
            >
              {t("product.relAll")}
            </Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4 md:gap-8">
            {related.map((h, i) => (
              <HandleCard key={h.slug} handle={h} index={i} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[color:var(--color-mute)]">— {label}</dt>
      <dd className="mt-1 text-[color:var(--color-bone)]">{value}</dd>
    </div>
  );
}

function Perk({ icon, label }: { icon: string; label: string }) {
  return (
    <div className="flex items-center gap-2 border border-[color:var(--color-ink-3)] px-3 py-3">
      <span className="text-[color:var(--color-brass)]">{icon}</span>
      <span>{label}</span>
    </div>
  );
}

function lighten(hex: string, amt: number) {
  return shift(hex, amt);
}
function darken(hex: string, amt: number) {
  return shift(hex, -amt);
}
function shift(hex: string, amt: number) {
  const n = hex.replace("#", "");
  const r = clamp(parseInt(n.slice(0, 2), 16) + amt);
  const g = clamp(parseInt(n.slice(2, 4), 16) + amt);
  const b = clamp(parseInt(n.slice(4, 6), 16) + amt);
  return `#${r.toString(16).padStart(2, "0")}${g
    .toString(16)
    .padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}
function clamp(v: number) {
  return Math.max(0, Math.min(255, v));
}
