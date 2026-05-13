"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  FINISHES,
  HANDLES,
  getFinish,
  type Finish,
  type Handle,
  type HandleShape,
} from "@/lib/handles";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const FurnitureScene = dynamic(
  () =>
    import("@/components/three/FurnitureScene").then((m) => m.FurnitureScene),
  { ssr: false }
);

type Cabinet = "drawer" | "double-door" | "wardrobe";

const CABINET_WOODS: { id: string; color: string }[] = [
  { id: "walnut", color: "#3d2b1e" },
  { id: "oak", color: "#6b5137" },
  { id: "ash", color: "#d9c9a8" },
  { id: "ebony", color: "#12100d" },
];

export function Studio({ handles = HANDLES }: { handles?: Handle[] }) {
  const { t } = useI18n();
  const [cabinet, setCabinet] = useState<Cabinet>("double-door");
  const [wood, setWood] = useState(CABINET_WOODS[1]);
  const [shape, setShape] = useState<HandleShape>("arc-bow");
  const [finishId, setFinishId] = useState<Finish["id"]>("brass");
  const [showSpec, setShowSpec] = useState(false);
  const [bg, setBg] = useState<"studio" | "apartment" | "workshop">("studio");

  const finish = useMemo(() => getFinish(finishId), [finishId]);

  const CABINETS: { id: Cabinet; label: string; layout: string; desc: string }[] = [
    { id: "drawer", label: t("studio.c1l"), layout: t("studio.c1sub"), desc: t("studio.c1d") },
    { id: "double-door", label: t("studio.c2l"), layout: t("studio.c2sub"), desc: t("studio.c2d") },
    { id: "wardrobe", label: t("studio.c3l"), layout: t("studio.c3sub"), desc: t("studio.c3d") },
  ];

  const WOOD_LABELS: Record<string, string> = {
    walnut: t("studio.wWalnut"),
    oak: t("studio.wOak"),
    ash: t("studio.wAsh"),
    ebony: t("studio.wEbony"),
  };

  const ENV_LABELS: Record<string, string> = {
    studio: t("studio.envStudio"),
    apartment: t("studio.envApartment"),
    workshop: t("studio.envWorkshop"),
  };

  const SHAPES: [HandleShape, string][] = [
    ["knurled-cylinder", t("studio.shKnurled")],
    ["arc-bow", t("studio.shArc")],
    ["sphere-knob", t("studio.shSphere")],
    ["teardrop-pull", t("studio.shTear")],
    ["ribbed-finger-pull", t("studio.shRibbed")],
    ["architectural-bar", t("studio.shBar")],
    ["carved-nub", t("studio.shCarved")],
  ];

  const representativeHandle = useMemo(
    () => handles.find((h) => h.shape === shape) ?? handles[0]!,
    [shape, handles]
  );

  return (
    <div className="pt-24">
      {/* header */}
      <section className="mx-auto max-w-[1800px] px-6 pb-8 md:px-12">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <p className="mb-3 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
              {t("studio.kicker")}
            </p>
            <h1 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-7xl">
              {t("studio.titleA")}{" "}
              <em className="italic text-brass-gradient">
                {t("studio.titleEm")}
              </em>
            </h1>
          </div>
          <p className="max-w-lg font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)] md:text-base">
            {t("studio.body")}
          </p>
        </div>
      </section>

      {/* Workbench */}
      <section className="mx-auto grid max-w-[1800px] grid-cols-1 gap-6 px-6 pb-28 md:grid-cols-12 md:px-12">
        {/* Left — controls */}
        <aside className="md:col-span-3 md:sticky md:top-28 md:h-fit">
          <div className="rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-5">
            <SideHeader idx="01" title={t("studio.s1")} />
            <div className="mt-4 space-y-1.5">
              {CABINETS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCabinet(c.id)}
                  className={cn(
                    "group flex w-full items-center justify-between gap-2 border-b py-3 text-left transition",
                    cabinet === c.id
                      ? "border-[color:var(--color-brass)]"
                      : "border-[color:var(--color-ink-3)]"
                  )}
                >
                  <div>
                    <div
                      className={cn(
                        "font-[family-name:var(--font-editorial)] text-lg italic leading-none tracking-tight",
                        cabinet === c.id
                          ? "text-[color:var(--color-bone)]"
                          : "text-[color:var(--color-bone-3)]"
                      )}
                    >
                      {c.label}
                    </div>
                    <div className="mt-1 font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                      {c.layout}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "text-xs",
                      cabinet === c.id
                        ? "text-[color:var(--color-brass)]"
                        : "text-[color:var(--color-mute)]"
                    )}
                  >
                    ○
                  </span>
                </button>
              ))}
            </div>

            <SideHeader idx="02" title={t("studio.s2")} className="mt-8" />
            <div className="mt-3 grid grid-cols-4 gap-2">
              {CABINET_WOODS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWood(w)}
                  className={cn(
                    "group aspect-square rounded-[2px] border-2 transition",
                    wood.id === w.id
                      ? "border-[color:var(--color-brass)]"
                      : "border-transparent hover:border-[color:var(--color-brass)]/50"
                  )}
                >
                  <span
                    className="block h-full w-full rounded-[1px]"
                    style={{
                      background: `linear-gradient(135deg, ${w.color} 0%, ${shift(
                        w.color,
                        -30
                      )} 100%)`,
                      backgroundImage: `repeating-linear-gradient(90deg, ${shift(
                        w.color,
                        -10
                      )} 0px, ${shift(w.color, 10)} 2px, ${shift(
                        w.color,
                        -15
                      )} 3px)`,
                    }}
                  />
                </button>
              ))}
            </div>
            <p className="mt-2 font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
              {WOOD_LABELS[wood.id]}
            </p>

            <SideHeader idx="03" title={t("studio.s3")} className="mt-8" />
            <div className="mt-3 grid grid-cols-3 gap-1">
              {(["studio", "apartment", "workshop"] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBg(b)}
                  className={cn(
                    "rounded-[2px] border px-2 py-2 font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.22em] transition",
                    bg === b
                      ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/10 text-[color:var(--color-brass)]"
                      : "border-[color:var(--color-ink-3)] text-[color:var(--color-bone-2)] hover:border-[color:var(--color-brass)]/50"
                  )}
                >
                  {ENV_LABELS[b]}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Center — canvas */}
        <div className="md:col-span-6">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)]">
            <FurnitureScene
              cabinet={cabinet}
              woodColor={wood.color}
              shape={shape}
              finish={finish}
              background={bg}
            />

            {/* HUD — top */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
              <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-brass)]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[color:var(--color-brass)] shadow-[0_0_12px_rgba(122,128,136,0.85)]" />
                {t("studio.hudLive")}
              </div>
              <div className="text-right font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-bone-3)]">
                <div>{representativeHandle.name}</div>
                <div className="text-[color:var(--color-mute)]">
                  {representativeHandle.dimensions.length} ×{" "}
                  {representativeHandle.dimensions.width} {t("common.mm")}
                </div>
              </div>
            </div>

            {/* HUD — bottom */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-4">
              <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
                {t("studio.hudHint")}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowSpec((s) => !s)}
                  className="pointer-events-auto rounded-full border border-[color:var(--color-brass)]/40 bg-[color:var(--color-ink)]/60 px-3 py-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-bone-2)] backdrop-blur transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-brass)]"
                >
                  {showSpec ? t("studio.hide") : t("studio.show")} {t("studio.spec")}
                </button>
                <button
                  type="button"
                  className="pointer-events-auto rounded-full border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] px-3 py-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-brass-deep)]"
                >
                  {t("studio.exportPdf")}
                </button>
              </div>
            </div>

            {/* spec overlay */}
            <AnimatePresence>
              {showSpec && (
                <motion.div
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 40 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-auto absolute bottom-16 left-4 right-4 rounded-sm border border-[color:var(--color-brass)]/40 bg-[color:var(--color-ink-2)]/95 p-4 backdrop-blur"
                >
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 md:grid-cols-4">
                    <Spec label={t("studio.sPiece")} value={representativeHandle.name} />
                    <Spec label={t("studio.sFinish")} value={t(`finishes.${finish.id}`)} />
                    <Spec
                      label={t("studio.sDim")}
                      value={`${representativeHandle.dimensions.length}×${representativeHandle.dimensions.width}×${representativeHandle.dimensions.projection} ${t("common.mm")}`}
                    />
                    <Spec
                      label={t("studio.sWeight")}
                      value={`${representativeHandle.weight} ${t("common.g")}`}
                    />
                    <Spec
                      label={t("studio.sCabinet")}
                      value={CABINETS.find((c) => c.id === cabinet)!.label}
                    />
                    <Spec label={t("studio.sWood")} value={WOOD_LABELS[wood.id]} />
                    <Spec label={t("studio.sScene")} value={ENV_LABELS[bg]} />
                    <Spec
                      label={t("studio.sRef")}
                      value={`LONSO-${representativeHandle.slug}`}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right — handle / finish */}
        <aside className="md:col-span-3 md:sticky md:top-28 md:h-fit">
          <div className="rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-5">
            <SideHeader idx="04" title={t("studio.s4")} />
            <div className="mt-4 grid grid-cols-2 gap-2">
              {SHAPES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setShape(id)}
                  className={cn(
                    "group relative overflow-hidden rounded-[2px] border px-3 py-4 text-left transition",
                    shape === id
                      ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/10"
                      : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/50"
                  )}
                >
                  <div
                    className={cn(
                      "font-[family-name:var(--font-editorial)] text-base italic leading-tight",
                      shape === id
                        ? "text-[color:var(--color-brass)]"
                        : "text-[color:var(--color-bone-2)]"
                    )}
                  >
                    {label}
                  </div>
                </button>
              ))}
            </div>

            <SideHeader idx="05" title={t("studio.s5")} className="mt-8" />
            <div className="mt-3 space-y-1.5">
              {FINISHES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onMouseEnter={() => setFinishId(f.id)}
                  onFocus={() => setFinishId(f.id)}
                  onClick={() => setFinishId(f.id)}
                  className={cn(
                    "group flex w-full items-center gap-3 rounded-[2px] border px-3 py-2 text-left transition",
                    finishId === f.id
                      ? "border-[color:var(--color-brass)]"
                      : "border-transparent hover:border-[color:var(--color-ink-3)]"
                  )}
                >
                  <span
                    className="h-5 w-5 shrink-0 rounded-full border border-black/30"
                    style={{ background: f.hex }}
                  />
                  <span
                    className={cn(
                      "flex-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em]",
                      finishId === f.id
                        ? "text-[color:var(--color-bone)]"
                        : "text-[color:var(--color-bone-3)]"
                    )}
                  >
                    {t(`finishes.${f.id}`)}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-8 border-t border-[color:var(--color-ink-3)] pt-4">
              <div className="flex items-baseline justify-between font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em]">
                <span className="text-[color:var(--color-mute)]">
                  {t("studio.piecePrice")}
                </span>
                <span className="text-[color:var(--color-brass)]">
                  €{representativeHandle.price}
                </span>
              </div>
              <p className="mt-2 font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                {t("studio.doubleHint")}
              </p>
              <button
                type="button"
                className="mt-4 w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-brass-deep)]"
              >
                {t("studio.orderFit")}
              </button>
            </div>
          </div>
        </aside>
      </section>

      {/* Explainer */}
      <section
        id="finishes"
        className="relative border-t border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] py-24"
      >
        <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-10 px-6 md:grid-cols-3 md:px-12">
          <div>
            <div className="font-[family-name:var(--font-editorial)] text-5xl italic leading-none text-[color:var(--color-brass)]">
              {t("studio.e1n")}
            </div>
            <h3 className="mt-4 font-[family-name:var(--font-editorial)] text-2xl italic text-[color:var(--color-bone)]">
              {t("studio.e1t")}
            </h3>
            <p className="mt-2 font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-3)]">
              {t("studio.e1b")}
            </p>
          </div>
          <div>
            <div className="font-[family-name:var(--font-editorial)] text-5xl italic leading-none text-[color:var(--color-brass)]">
              {t("studio.e2n")}
            </div>
            <h3 className="mt-4 font-[family-name:var(--font-editorial)] text-2xl italic text-[color:var(--color-bone)]">
              {t("studio.e2t")}
            </h3>
            <p className="mt-2 font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-3)]">
              {t("studio.e2b")}
            </p>
          </div>
          <div>
            <div className="font-[family-name:var(--font-editorial)] text-5xl italic leading-none text-[color:var(--color-brass)]">
              {t("studio.e3n")}
            </div>
            <h3 className="mt-4 font-[family-name:var(--font-editorial)] text-2xl italic text-[color:var(--color-bone)]">
              {t("studio.e3t")}
            </h3>
            <p className="mt-2 font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-3)]">
              {t("studio.e3b")}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function SideHeader({
  idx,
  title,
  className,
}: {
  idx: string;
  title: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em]",
        className
      )}
    >
      <span className="text-[color:var(--color-brass)]">— {idx}</span>
      <span className="text-[color:var(--color-bone)]">{title}</span>
    </div>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em]">
      <div className="text-[color:var(--color-mute)]">— {label}</div>
      <div className="mt-1 text-[color:var(--color-bone)]">{value}</div>
    </div>
  );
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
