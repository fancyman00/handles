"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Handle } from "@/lib/handles";
import {
  catalogHandleHref,
  getFinish,
  isPremiumFinish,
  profileLabelKey,
  profileSpecKey,
  quotePriceForHandle,
} from "@/lib/handles";
import { formatPrice } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const Handle3D = dynamic(
  () => import("@/components/three/Handle3D").then((module) => module.Handle3D),
  { ssr: false }
);

type Props = {
  handle: Handle;
  index?: number;
  large?: boolean;
  /** Length the visitor already filtered by — narrows the quoted price. */
  lengthMm?: number | null;
};

export function HandleCard({ handle, index = 0, large = false, lengthMm = null }: Props) {
  const { t } = useI18n();
  const finish = getFinish(handle.finish);
  const quote = quotePriceForHandle(handle, handle.finish, lengthMm);
  const priceLabel = quote.exact
    ? formatPrice(quote.price, quote.currency)
    : t("common.priceFrom", { price: formatPrice(quote.price, quote.currency) });
  const finishLabel =
    handle.availableColors?.find((color) => color.id === handle.finish)?.label ||
    t(`finishes.${finish.id}`);
  // The catalog card always shows the GLB when the product has one; photos
  // (a finish-tagged one first) only stand in for a product with no model.
  const productImage = handle.modelUrl
    ? null
    : handle.images?.find((image) => image.finish === handle.finish)?.url ??
      handle.thumbnailUrl ??
      handle.images?.find((image) => !image.finish)?.url ??
      null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-5% 0px" }}
      transition={{
        duration: 0.9,
        delay: (index % 6) * 0.08,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group relative"
    >
      <Link
        href={catalogHandleHref(handle, lengthMm)}
        className="block"
      >
        <div
          className="relative aspect-[4/5] overflow-hidden rounded-sm border border-[color:var(--color-ink-3)] transition group-hover:border-[color:var(--color-brass)] sm:aspect-[3/4]"
          style={{
            background: `radial-gradient(130% 80% at 50% 10%, color-mix(in oklab, ${finish.hex} 18%, transparent) 0%, transparent 55%), linear-gradient(180deg, var(--color-ink-2) 0%, var(--color-ink) 100%)`,
          }}
        >
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-[2px] bg-[color:var(--color-ink)]/72 px-2 py-1 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.16em] text-[color:var(--color-bone-2)] backdrop-blur-sm">
            {isPremiumFinish(handle.finish) ? (
              <>
                <span className="text-[color:var(--color-brass)]">{t("common.premium")}</span>
                <span aria-hidden>·</span>
              </>
            ) : null}
            {t(profileLabelKey(handle))}
          </div>

          {/* edition badge */}
          {handle.edition && (
            <div className="absolute right-4 top-4 z-10 rounded-full border border-[color:var(--color-brass)]/50 px-3 py-1 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.25em] text-[color:var(--color-brass)]">
              {t("common.ltd")}
            </div>
          )}

          {/* The uploaded GLB; admin photos only when there is no model. */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]">
            {productImage ? (
              <img
                src={productImage}
                alt={handle.name}
                className="h-full w-full object-contain p-6"
              />
            ) : (
              <VisibleHandle3D
                handle={handle}
                controls={false}
                autoRotate={false}
                cameraPosition={[0, 0.15, 4.2]}
                modelRotation={[0.1, -0.45, 0]}
                modelSize={1.9}
                lengthMm={lengthMm ?? undefined}
                height="100%"
                className="h-full w-full"
              />
            )}
          </div>

          {/* rising detail strip on hover */}
          <div className="absolute inset-x-0 bottom-0 z-20 translate-y-full bg-[color:var(--color-ink-2)]/95 px-4 py-3 backdrop-blur transition-transform duration-500 group-hover:translate-y-0">
            <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-bone-2)]">
              <span>{t("common.viewPiece")}</span>
              <span className="text-[color:var(--color-brass)]">
                {lengthMm ?? handle.dimensions.length}×{handle.dimensions.width}
                {t("common.mm")}
              </span>
            </div>
          </div>

          {/* corner crops */}
          <Corner className="left-2 top-2" />
          <Corner className="right-2 top-2 rotate-90" />
          <Corner className="right-2 bottom-2 rotate-180" />
          <Corner className="bottom-2 left-2 -rotate-90" />
        </div>

        {/* meta row — compact */}
        <div className="mt-3 flex items-baseline justify-between gap-3">
          <div>
            <h3 className="font-[family-name:var(--font-editorial)] text-xl italic leading-tight tracking-tight text-[color:var(--color-bone)] sm:text-2xl">
              {finishLabel}
            </h3>
            <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.16em] text-[color:var(--color-mute)]">
              {t(profileLabelKey(handle))} · {t(profileSpecKey(handle))}
            </p>
          </div>
          <div className="text-right">
            <p className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-brass)]">
              {priceLabel}
            </p>
            <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.16em] text-[color:var(--color-mute)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition group-hover:text-[color:var(--color-brass)] group-hover:decoration-[color:var(--color-brass)]">
              {t("common.viewPiece")} →
            </p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function VisibleHandle3D(props: {
  handle: Handle;
  controls?: boolean;
  autoRotate?: boolean;
  cameraPosition?: [number, number, number];
  modelRotation?: [number, number, number];
  modelSize?: number;
  lengthMm?: number;
  height?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "120px 0px", threshold: 0.01 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="h-full w-full">
      {visible ? <Handle3D {...props} /> : null}
    </div>
  );
}

function Corner({ className = "" }: { className?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      className={`absolute z-10 text-[color:var(--color-brass)]/60 ${className}`}
      fill="none"
    >
      <path d="M0 0 L14 0 M0 0 L0 14" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}
