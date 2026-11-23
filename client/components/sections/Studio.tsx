"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Expand, RotateCcw, Shrink } from "lucide-react";
import {
  centresForHandle,
  colorsForHandle,
  getFinish,
  type Finish,
  type Handle,
} from "@/lib/handles";
import { cn, formatPrice } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";
import { modelUrlForColor } from "@/lib/handle-spec";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";
import { HandleMountDebugPanel } from "@/components/three/HandleMountDebugPanel";
import {
  DEFAULT_HANDLE_MOUNT_DEBUG,
  DEFAULT_DRAWER_HANDLE_MOUNT_DEBUG,
  HANDLE_MOUNT_DEBUG_KEY,
  HANDLE_DRAWER_MOUNT_DEBUG_KEY,
  normalizeHandleMountDebug,
  type HandleMountDebug,
} from "@/lib/handle-mount-debug";

const FurnitureScene = dynamic(
  () =>
    import("@/components/three/FurnitureScene").then((m) => m.FurnitureScene),
  { ssr: false }
);

type Cabinet = "drawer" | "double-door" | "wardrobe";

const CABINET_SIZE_MM: Record<Cabinet, { w: number; d: number; h: number }> = {
  drawer: { w: 600, d: 560, h: 870 },
  "double-door": { w: 900, d: 420, h: 900 },
  wardrobe: { w: 900, d: 580, h: 2220 },
};

const CABINET_WOODS: { id: string; color: string }[] = [
  { id: "walnut", color: "#6e4530" },
  { id: "oak", color: "#8a7358" },
  { id: "ash", color: "#d9c9a8" },
  { id: "ebony", color: "#1c1a18" },
];

export function Studio({ handles }: { handles: Handle[] }) {
  const { t } = useI18n();
  const [cabinet, setCabinet] = useState<Cabinet>("double-door");
  const [doorHandleLayout, setDoorHandleLayout] = useState<"stile" | "edge-top">(
    "stile"
  );
  const [wood, setWood] = useState(CABINET_WOODS[1]);
  const [selectedSlug, setSelectedSlug] = useState(handles[0]?.slug ?? "");
  const [finishId, setFinishId] = useState<Finish["id"]>(handles[0]?.finish ?? "brass");
  const [selectedSizeMm, setSelectedSizeMm] = useState<number | undefined>(
    handles[0]?.dimensions.length
  );
  const [showSpec, setShowSpec] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showMountDebug, setShowMountDebug] = useState(false);
  const [pairMountDebug, setPairMountDebug] = useState<HandleMountDebug>(DEFAULT_HANDLE_MOUNT_DEBUG);
  const [drawerMountDebug, setDrawerMountDebug] = useState<HandleMountDebug>(DEFAULT_DRAWER_HANDLE_MOUNT_DEBUG);
  const sceneRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const [sceneHeight, setSceneHeight] = useState<number | null>(null);

  useEffect(() => {
    try {
      const pairRaw = sessionStorage.getItem(HANDLE_MOUNT_DEBUG_KEY);
      if (pairRaw) setPairMountDebug(normalizeHandleMountDebug(JSON.parse(pairRaw)));

      const drawerRaw = sessionStorage.getItem(HANDLE_DRAWER_MOUNT_DEBUG_KEY);
      if (drawerRaw) {
        setDrawerMountDebug(
          normalizeHandleMountDebug(
            JSON.parse(drawerRaw),
            DEFAULT_DRAWER_HANDLE_MOUNT_DEBUG
          )
        );
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem(
      HANDLE_MOUNT_DEBUG_KEY,
      JSON.stringify(pairMountDebug)
    );
  }, [pairMountDebug]);

  useEffect(() => {
    sessionStorage.setItem(
      HANDLE_DRAWER_MOUNT_DEBUG_KEY,
      JSON.stringify(drawerMountDebug)
    );
  }, [drawerMountDebug]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === sceneRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  useEffect(() => {
    const panel = rightPanelRef.current;
    if (!panel) return;

    const apply = () => {
      if (window.matchMedia("(min-width: 768px)").matches) {
        setSceneHeight(Math.round(panel.getBoundingClientRect().height));
      } else {
        setSceneHeight(null);
      }
    };

    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(panel);
    window.addEventListener("resize", apply);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, []);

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

  const representativeHandle = useMemo(
    () => handles.find((handle) => handle.slug === selectedSlug) ?? handles[0]!,
    [selectedSlug, handles]
  );
  const shape = representativeHandle.shape;
  const finishOptions = useMemo(
    () => colorsForHandle(representativeHandle),
    [representativeHandle]
  );
  const textureUrl = finishOptions.find((option) => option.id === finishId)?.textureUrl;
  const sizeOptions = useMemo(
    () => centresForHandle(representativeHandle),
    [representativeHandle]
  );

  useEffect(() => {
    const options = sizeOptions;
    const preferred = sizeOptions.includes(196)
      ? 196
      : representativeHandle.dimensions.length;
    setSelectedSizeMm((current) => {
      if (current != null && options.includes(current)) return current;
      return options.includes(preferred) ? preferred : options[0];
    });
  }, [representativeHandle.slug, representativeHandle.dimensions.length, sizeOptions]);
  const cabinetOption = CABINETS.find((option) => option.id === cabinet)!;
  const cabinetSize = CABINET_SIZE_MM[cabinet];
  const cabinetSizeLabel = `${cabinetSize.w} × ${cabinetSize.d} × ${cabinetSize.h} ${t("common.mm")}`;
  const handleCount = cabinet === "drawer" ? 3 : 2;
  const usesDrawerMount =
    cabinet === "drawer" ||
    (cabinet === "double-door" && doorHandleLayout === "edge-top");
  const activeMountDebug = usesDrawerMount ? drawerMountDebug : pairMountDebug;

  const toggleFullscreen = async () => {
    if (!sceneRef.current) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await sceneRef.current.requestFullscreen();
  };

  const exportSpecification = () => {
    const popup = window.open("", "_blank", "width=900,height=720");
    if (!popup) return;
    popup.opener = null;
    const rows = [
      [t("studio.sPiece"), representativeHandle.name],
      [t("studio.sFinish"), finishOptions.find((option) => option.id === finish.id)?.label || t(`finishes.${finish.id}`)],
      [t("studio.sDim"), `${representativeHandle.dimensions.length} × ${representativeHandle.dimensions.width} × ${representativeHandle.dimensions.projection} ${t("common.mm")}`],
      [t("studio.sWeight"), `${representativeHandle.weight} ${t("common.g")}`],
      [t("studio.sCabinet"), cabinetOption.label],
      [t("studio.sFurn"), `${t("studio.sFurnAxes")} · ${cabinetSizeLabel}`],
      [t("studio.sWood"), WOOD_LABELS[wood.id]],
      [t("studio.sRef"), `LONSO-${representativeHandle.slug}`],
      [t("studio.quantity"), String(handleCount)],
      [t("studio.total"), formatPrice(representativeHandle.price * handleCount, representativeHandle.currency)],
    ];
    popup.document.title = `LONSO — ${representativeHandle.name}`;
    popup.document.body.innerHTML = `
      <main style="max-width:760px;margin:64px auto;padding:0 32px;color:#171717;font-family:Arial,sans-serif">
        <p style="font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:#777">LONSO · ${escapeHtml(t("studio.specSheet"))}</p>
        <h1 style="margin:18px 0 8px;font-family:Georgia,serif;font-size:54px;font-weight:400">${escapeHtml(representativeHandle.name)}</h1>
        <p style="margin:0 0 42px;color:#777">${escapeHtml(`LONSO-${representativeHandle.slug}`)}</p>
        <div>${rows.map(([label, value]) => `<div style="display:grid;grid-template-columns:220px 1fr;border-top:1px solid #ddd;padding:15px 0"><span style="font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#777">${escapeHtml(label)}</span><strong style="font-size:13px;font-weight:500">${escapeHtml(value)}</strong></div>`).join("")}</div>
        <p style="margin-top:48px;font-size:11px;line-height:1.6;color:#888">${escapeHtml(t("studio.printHint"))}</p>
      </main>`;
    popup.document.close();
    popup.focus();
    window.setTimeout(() => popup.print(), 250);
  };

  return (
    <div className="pt-24">
      <LocalizedDocumentTitle translationKey="pageTitle.studio" />
      {/* header */}
      <section className="mx-auto max-w-[1360px] px-6 pb-8 md:px-12 3xl:max-w-[1800px]">
        <div className="grid items-end gap-6 md:grid-cols-12 md:gap-10">
          <div className="md:col-span-7">
            <p className="mb-3 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
              {t("studio.kicker")}
            </p>
            <h1 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-6xl 3xl:text-7xl">
              {t("studio.titleA")}{" "}
              <em className="italic text-brass-gradient">
                {t("studio.titleEm")}
              </em>
            </h1>
          </div>
          <p className="max-w-lg font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)] md:col-span-5 md:text-base">
            {t("studio.body")}
          </p>
        </div>
      </section>

      {/* Workbench */}
      <section className="mx-auto grid max-w-[1360px] grid-cols-1 gap-8 px-6 pb-28 md:grid-cols-12 md:px-12 3xl:max-w-[1800px] 3xl:gap-6">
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
                  aria-pressed={cabinet === c.id}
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
                    <div className="mt-1 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                      {c.layout}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "text-[15px]",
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
            <AnimatePresence mode="wait">
              <motion.p
                key={cabinet}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="mt-3 font-[family-name:var(--font-body)] text-[15px] leading-relaxed text-[color:var(--color-mute)]"
              >
                {cabinetOption.desc}
              </motion.p>
            </AnimatePresence>
            <p className="mt-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-bone-3)]">
              {t("studio.sFurnAxes")} · {cabinetSizeLabel}
            </p>

            {cabinet === "double-door" && (
              <div className="mt-4">
                <p className="mb-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                  {t("studio.handleLayout")}
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      ["stile", "studio.layoutStile"],
                      ["edge-top", "studio.layoutEdgeTop"],
                    ] as const
                  ).map(([id, labelKey]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDoorHandleLayout(id)}
                      aria-pressed={doorHandleLayout === id}
                      className={cn(
                        "rounded-[2px] border px-3 py-2 text-left font-[family-name:var(--font-body)] text-[15px] transition",
                        doorHandleLayout === id
                          ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/10 text-[color:var(--color-brass)]"
                          : "border-[color:var(--color-ink-3)] text-[color:var(--color-bone-2)] hover:border-[color:var(--color-brass)]/40"
                      )}
                    >
                      {t(labelKey)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <SideHeader idx="02" title={t("studio.s2")} className="mt-8" />
            <div className="mt-3 grid grid-cols-4 gap-2">
              {CABINET_WOODS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWood(w)}
                  aria-label={WOOD_LABELS[w.id]}
                  aria-pressed={wood.id === w.id}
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
            <p className="mt-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
              {WOOD_LABELS[wood.id]}
            </p>
          </div>
        </aside>

        {/* Center — canvas */}
        <div className="md:col-span-6">
          <div
            ref={sceneRef}
            style={
              !isFullscreen && sceneHeight
                ? { height: sceneHeight }
                : undefined
            }
            className="relative aspect-[4/3] w-full overflow-hidden rounded-sm border border-[color:var(--color-ink-3)] bg-[#1c1e20] fullscreen:aspect-auto fullscreen:h-screen fullscreen:w-screen fullscreen:rounded-none fullscreen:border-0 md:aspect-auto"
          >
            <FurnitureScene
              cabinet={cabinet}
              woodColor={wood.color}
              woodId={wood.id}
              shape={shape}
              finish={finish}
              modelUrl={modelUrlForColor(representativeHandle, finishId)}
              textureUrl={null}
              resetKey={resetKey}
              handleLengthMm={selectedSizeMm ?? representativeHandle.dimensions.length}
              mountDebug={activeMountDebug}
              doorHandleLayout={
                cabinet === "double-door" ? doorHandleLayout : "stile"
              }
            />

            {/* HUD — top */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
              <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-brass)]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[color:var(--color-brass)] shadow-[0_0_12px_rgba(122,128,136,0.85)]" />
                {t("studio.hudLive")}
              </div>
              <div className="flex items-start gap-3">
                <div className="text-right font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-bone-3)]">
                  <div>{representativeHandle.name}</div>
                  <div className="text-[color:var(--color-mute)]">
                    {representativeHandle.dimensions.length} ×{" "}
                    {representativeHandle.dimensions.width} {t("common.mm")}
                  </div>
                </div>
                {process.env.NEXT_PUBLIC_LONSO_DEBUG === "1" && (
                  <button
                    type="button"
                    onClick={() => setShowMountDebug((open) => !open)}
                    className="pointer-events-auto grid h-8 place-items-center rounded-full border border-white/15 bg-[color:var(--color-ink)]/60 px-2.5 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] text-[color:var(--color-bone-2)] backdrop-blur transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-brass)]"
                    aria-pressed={showMountDebug}
                  >
                    Debug
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setResetKey((value) => value + 1)}
                  className="pointer-events-auto grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[color:var(--color-ink)]/60 text-[color:var(--color-bone-2)] backdrop-blur transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-brass)]"
                  aria-label={t("studio.resetView")}
                  title={t("studio.resetView")}
                >
                  <RotateCcw size={13} strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="pointer-events-auto grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[color:var(--color-ink)]/60 text-[color:var(--color-bone-2)] backdrop-blur transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-brass)]"
                  aria-label={isFullscreen ? t("studio.exitFullscreen") : t("studio.fullscreen")}
                  title={isFullscreen ? t("studio.exitFullscreen") : t("studio.fullscreen")}
                >
                  {isFullscreen ? <Shrink size={13} strokeWidth={1.6} /> : <Expand size={13} strokeWidth={1.6} />}
                </button>
              </div>
            </div>

            {process.env.NEXT_PUBLIC_LONSO_DEBUG === "1" && showMountDebug && (
              <HandleMountDebugPanel
                value={activeMountDebug}
                onChange={(next) =>
                  usesDrawerMount
                    ? setDrawerMountDebug(next)
                    : setPairMountDebug(next)
                }
                pair={!usesDrawerMount}
                defaults={
                  usesDrawerMount
                    ? DEFAULT_DRAWER_HANDLE_MOUNT_DEBUG
                    : DEFAULT_HANDLE_MOUNT_DEBUG
                }
              />
            )}

            {/* HUD — bottom */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-4">
              <div className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
                <div className="text-[color:var(--color-bone-3)]">
                  {t("studio.sFurnAxes")} · {cabinetSizeLabel}
                </div>
                <div className="mt-1">{t("studio.hudHint")}</div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowSpec((s) => !s)}
                  className="pointer-events-auto rounded-full border border-[color:var(--color-brass)]/40 bg-[color:var(--color-ink)]/60 px-3 py-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-bone-2)] backdrop-blur transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-brass)]"
                >
                  {showSpec ? t("studio.hide") : t("studio.show")} {t("studio.spec")}
                </button>
                <button
                  type="button"
                  onClick={exportSpecification}
                  className="pointer-events-auto rounded-full border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] px-3 py-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-brass-deep)]"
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
                    <Spec
                      label={t("studio.sFurn")}
                      value={`${t("studio.sFurnAxes")} · ${cabinetSizeLabel}`}
                    />
                    <Spec label={t("studio.sWood")} value={WOOD_LABELS[wood.id]} />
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
          <div
            ref={rightPanelRef}
            className="rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-5"
          >
            <SideHeader idx="03" title={t("studio.s4")} />
            <div className="mt-4 grid grid-cols-2 gap-2">
              {handles.map((handle) => (
                <button
                  key={handle.slug}
                  type="button"
                  onClick={() => {
                    setSelectedSlug(handle.slug);
                    setFinishId(handle.finish);
                  }}
                  aria-pressed={selectedSlug === handle.slug}
                  className={cn(
                    "group relative overflow-hidden rounded-[2px] border px-3 py-4 text-left transition",
                    selectedSlug === handle.slug
                      ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/10"
                      : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/50"
                  )}
                >
                  <div
                    className={cn(
                      "font-[family-name:var(--font-editorial)] text-base italic leading-tight",
                      selectedSlug === handle.slug
                        ? "text-[color:var(--color-brass)]"
                        : "text-[color:var(--color-bone-2)]"
                    )}
                  >
                    {handle.name}
                  </div>
                </button>
              ))}
            </div>

            <SideHeader idx="04" title={t("studio.s5")} className="mt-8" />
            <div className="mt-3 space-y-1.5">
              {finishOptions.map((option) => {
                const f = getFinish(option.id);
                return (
                <button
                  key={f.id}
                  type="button"
                  onMouseEnter={() => setFinishId(f.id)}
                  onFocus={() => setFinishId(f.id)}
                  onClick={() => setFinishId(f.id)}
                  aria-pressed={finishId === f.id}
                  className={cn(
                    "group flex w-full items-center gap-3 rounded-[2px] border px-3 py-2 text-left transition",
                    finishId === f.id
                      ? "border-[color:var(--color-brass)]"
                      : "border-[color:var(--color-ink-3)]/60 hover:border-[color:var(--color-brass)]"
                  )}
                >
                  <span
                    className="h-5 w-5 shrink-0 rounded-full border border-[color:var(--color-bone)]/40 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.3)]"
                    style={{
                      background: option.textureUrl
                        ? `url(${JSON.stringify(option.textureUrl)}) center / cover`
                        : f.hex,
                    }}
                  />
                  <span
                    className={cn(
                      "flex-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em]",
                      finishId === f.id
                        ? "text-[color:var(--color-bone)]"
                        : "text-[color:var(--color-bone-3)]"
                    )}
                  >
                    {option.label || t(`finishes.${f.id}`)}
                  </span>
                </button>
                );
              })}
            </div>

            <SideHeader idx="05" title={t("product.sizeLength")} className="mt-8" />
            <div className="mt-3 grid grid-cols-3 gap-2">
              {sizeOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSizeMm(size)}
                  aria-pressed={selectedSizeMm === size}
                  className={cn(
                    "rounded-[2px] border px-2 py-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] transition",
                    selectedSizeMm === size
                      ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/10 text-[color:var(--color-brass)]"
                      : "border-[color:var(--color-ink-3)] text-[color:var(--color-bone-3)] hover:border-[color:var(--color-brass)]/50"
                  )}
                >
                  {size} {t("common.mm")}
                </button>
              ))}
            </div>

            <div className="mt-8 border-t border-[color:var(--color-ink-3)] pt-4">
              <div className="flex items-baseline justify-between font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em]">
                <span className="text-[color:var(--color-mute)]">
                  {t("studio.piecePrice")}
                </span>
                <span className="text-[color:var(--color-brass)]">
                  {formatPrice(representativeHandle.price, representativeHandle.currency)}
                </span>
              </div>
              <p className="mt-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                {t("studio.doubleHint")}
              </p>
              <Link
                href={`/handle/${representativeHandle.slug}`}
                className="mt-4 block w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-3 text-center font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-brass-deep)]"
              >
                {t("studio.orderFit")}
              </Link>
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
        "flex items-baseline justify-between font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em]",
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
    <div className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em]">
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

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[character]!);
}
