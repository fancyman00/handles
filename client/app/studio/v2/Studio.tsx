"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Expand, FileText, Printer, RotateCcw, Shrink, X } from "lucide-react";
import {
  centresForHandle,
  colorsForHandle,
  getFinish,
  isCatalogFinishId,
  quotePriceForHandle,
  seriesNameForHandle,
  type Handle,
} from "@/lib/handles";
import { formatPrice } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";
import { modelUrlForColor } from "@/lib/handle-spec";
import { formatMountingLabel, mountingForLength } from "@/lib/handle-mounting";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";
import { labels } from "./labels";
import {
  PIECES,
  ROOMS,
  PROFILES,
  VIEWS,
  MM,
  edgeLength,
  fitLengths,
  type Piece,
  type View,
  type Profile,
  type Room,
} from "./studio";
import { SURFACES } from "./studio-surfaces";
import styles from "./Studio.module.css";

const FurnitureScene = dynamic(() => import("./FurnitureScene").then((m) => m.FurnitureScene), {
  ssr: false,
});
const PANELS = ["furniture", "facade", "hardware"] as const;
function Elevation({ piece }: { piece: Piece }) {
  const { w, h, top, base, kind } = piece;
  const scale = Math.min(51 / w, 36 / h);
  const x = (58 - w * scale) / 2;
  const y = 41 - h * scale;
  return (
    <svg
      viewBox="0 0 58 45"
      width="56"
      height="44"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      <rect x={x} y={y} width={w * scale} height={(h - base) * scale} rx="1" />
      {kind !== "vanity" &&
        [-1, 1].map((side) => (
          <path key={side} d={`M${29 + side * w * scale * 0.41} ${41 - base * scale}V41`} />
        ))}
      {kind === "vanity" && <path d="M19 11h20l-3 5H22zM28 11V5h4" />}
      <path d={`M${x} ${y + top * scale + 1}h${w * scale}`} />
      {piece.fronts.map((f, i) => {
        const left = 29 + (f.x - f.w / 2) * scale;
        const edge = 41 - (f.y + f.h / 2) * scale;
        const doors = kind === "double-door" || kind === "wardrobe";
        return (
          <g key={i}>
            {f.x > 0 && <path d={`M${left} ${edge}v${f.h * scale}`} />}
            {f.y - f.h / 2 > base + 0.01 && (
              <path d={`M${left} ${edge + f.h * scale}h${f.w * scale}`} />
            )}
            <path
              d={
                doors
                  ? `M${29 + Math.sign(f.x) * 2.8} ${edge + f.h * scale * 0.39}v${f.h * scale * 0.24}`
                  : `M${29 + (f.x - f.w * 0.12) * scale} ${edge + f.h * scale * 0.46 + 0.65}h${f.w * scale * 0.24}`
              }
            />
          </g>
        );
      })}
    </svg>
  );
}

function ProfileIcon({ profile }: { profile: Profile }) {
  const inset = profile === "frame" ? 6 : 3;
  return (
    <svg
      width="35"
      height="36"
      viewBox="0 0 34 36"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.3"
      aria-hidden
    >
      <rect x="3" y="2" width="28" height="32" rx="1" />
      {profile !== "flat" && (
        <rect x={3 + inset} y={2 + inset} width={28 - inset * 2} height={32 - inset * 2} />
      )}
      {profile === "fluted" &&
        [10, 13.5, 17, 20.5, 24].map((x) => <path key={x} d={`M${x} 5v26`} />)}
    </svg>
  );
}

export function Studio({ handles }: { handles: Handle[] }) {
  const { t, locale } = useI18n();
  const search = useSearchParams();
  const copy = labels[locale];
  const sceneRef = useRef<HTMLDivElement>(null);
  const spec = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState<(typeof PANELS)[number]>("furniture");
  const [room, setRoom] = useState<Room>("gallery");
  const [piece, setPiece] = useState(() =>
    Number(search.get("size")) > edgeLength(PIECES[0], true)
      ? PIECES.find((p) => p.kind === "wardrobe")!
      : PIECES[0],
  );
  const [onStile, setOnStile] = useState(true);
  const [profile, setProfile] = useState<Profile>("slim");
  const [surface, setSurface] = useState(SURFACES[0]);
  const [view, setView] = useState<View>("perspective");
  const [detailIndex, setDetailIndex] = useState<number>();
  const [reset, setReset] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [slug, setSlug] = useState(search.get("handle"));
  const [preferredFinish, setPreferredFinish] = useState(search.get("finish"));
  const [preferredSize, setPreferredSize] = useState(Number(search.get("size")) || 296);
  const handle = handles.find((h) => h.slug === slug) ?? handles[0];
  const colors = colorsForHandle(handle);
  const color =
    colors.find((c) => c.id === preferredFinish) ??
    colors.find((c) => c.id === handle.finish) ??
    colors[0];
  const finish = getFinish(color.id);
  const finishLabel = isCatalogFinishId(finish.id) ? t(`finishes.${finish.id}`) : color.label;
  const vertical = piece.kind === "wardrobe" || (piece.kind === "double-door" && onStile);
  const max = edgeLength(piece, vertical);
  const sizes = centresForHandle(handle);
  const variants = handle.variants?.filter(
    (v) => v.sizeMm && (!v.finish || v.finish === finish.id),
  );
  const available = handle.variants?.some((v) => v.sizeMm)
    ? variants?.map((v) => v.sizeMm!)
    : undefined;
  const { fits, length } = fitLengths(sizes, max, preferredSize, available);
  const sku = variants?.find((v) => v.sizeMm === length)?.sku;
  const { price, currency, exact } = quotePriceForHandle(handle, finish.id, length);
  const amount = (quantity: number) =>
    length ? (exact ? "" : copy.from + " ") + formatPrice(price * quantity, currency) : "—";
  const count = piece.fronts.length;
  const series = seriesNameForHandle(handle);
  const mm = copy.mm;
  const size = [piece.w, piece.d, piece.h].map((v) => Math.round(v / MM)).join(" × ") + " " + mm;
  const mounting = mountingForLength(length, handle.mountingGuide);
  const rows = [
    [copy.room, copy.rooms[room]],
    [copy.furniture, copy.kind[piece.kind]],
    [copy.dimensions, size],
    [copy.profile, copy.profiles[profile]],
    [copy.material, surface[locale]],
    [copy.piece, series],
    ...(sku ? [[t("checkout.sku"), sku]] : []),
    [copy.finish, finishLabel],
    [copy.length, length + " " + mm],
    [t("product.width"), handle.dimensions.width + " " + mm],
    [t("product.projection"), handle.dimensions.projection + " " + mm],
    ...(length === handle.dimensions.length && handle.weight > 0
      ? [[t("product.weight"), handle.weight + " " + t("common.g")]]
      : []),
    [copy.placement, copy[vertical ? "vertical" : "horizontal"]],
    ...(mounting ? [[copy.mounting, formatMountingLabel(mounting, t, mm)]] : []),
    [copy.count, String(count)],
    [copy.price, amount(1)],
    [copy.total, amount(count)],
  ];

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === sceneRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      document.body.style.overflow = was;
    };
  }, [expanded]);
  async function toggleFullscreen() {
    if (expanded) return setExpanded(false);
    if (fullscreen) return document.exitFullscreen();
    try {
      await sceneRef.current!.requestFullscreen();
    } catch {
      setExpanded(true);
    }
  }
  const screenLabel = copy[fullscreen || expanded ? "exitFullscreen" : "fullscreen"];
  const resetView = (v: View, index?: number) => {
    setDetailIndex(index);
    setView(v);
    setReset((r) => r + 1);
  };
  const url = `/handle/${handle.slug}?${new URLSearchParams({ finish: finish.id, size: String(length) })}`;

  return (
    <div className={styles.studio}>
      <LocalizedDocumentTitle translationKey="pageTitle.studio" />
      <header className={styles.heading}>
        <h1>
          {copy.title} <em>3D</em>
        </h1>
        <button onClick={() => spec.current?.showModal()} disabled={!length}>
          <FileText size={17} />
          {copy.specSheet}
        </button>
      </header>
      <section className={styles.workspace}>
        <div className={styles.stage}>
          <div className={styles.scene} data-expanded={expanded} ref={sceneRef}>
            <FurnitureScene
              piece={piece}
              surface={surface.id}
              profile={profile}
              room={room}
              vertical={vertical}
              resetKey={reset}
              view={view}
              length={length}
              shape={handle.shape}
              finish={finish}
              modelUrl={modelUrlForColor(handle, finish.id)}
              detailIndex={detailIndex}
              onDetail={(index) =>
                view === "detail" ? resetView("perspective") : resetView("detail", index)
              }
              loadingLabel={copy.loading}
              errorLabel={copy.error}
            />
            <div className={styles.tools}>
              <button
                aria-label={copy.resetView}
                title={copy.resetView}
                onClick={() => resetView("perspective")}
              >
                <RotateCcw size={17} />
              </button>
              <button aria-label={screenLabel} title={screenLabel} onClick={toggleFullscreen}>
                {fullscreen || expanded ? <Shrink size={17} /> : <Expand size={17} />}
              </button>
            </div>
            <div className={styles.views}>
              {VIEWS.map((id) => (
                <button
                  key={id}
                  disabled={id === "detail" && !length}
                  aria-pressed={view === id}
                  onClick={() => resetView(id)}
                >
                  {copy.views[id]}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.rooms} role="group" aria-label={copy.room}>
            {ROOMS.map((id) => (
              <button key={id} aria-pressed={room === id} onClick={() => setRoom(id)}>
                <span style={{ backgroundImage: `url(/materials/studio/${id}-room.webp)` }} />
                {copy.rooms[id]}
              </button>
            ))}
          </div>
          <p className={styles.hint}>{copy.hint}</p>
        </div>
        <aside className={styles.panel}>
          <div className={styles.tabs}>
            {PANELS.map((id) => (
              <button key={id} aria-pressed={panel === id} onClick={() => setPanel(id)}>
                {copy[id]}
              </button>
            ))}
          </div>
          <div className={styles.options}>
            {panel === "furniture" && (
              <>
                <div className={styles.pieces}>
                  {PIECES.map((p) => (
                    <button
                      key={p.kind}
                      aria-pressed={piece === p}
                      onClick={() => {
                        setPiece(p);
                        setDetailIndex(undefined);
                      }}
                    >
                      <Elevation piece={p} />
                      {copy.kind[p.kind]}
                    </button>
                  ))}
                </div>
                <p className={styles.row}>
                  <span>{copy.dimensions}</span>
                  <b>{size}</b>
                </p>
                {piece.kind === "double-door" && (
                  <div className={styles.two} role="group" aria-label={copy.placement}>
                    {[true, false].map((v) => (
                      <button
                        key={String(v)}
                        aria-pressed={onStile === v}
                        onClick={() => setOnStile(v)}
                      >
                        {copy[v ? "vertical" : "horizontal"]}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            {panel === "facade" && (
              <>
                <p className={styles.row}>{copy.profile}</p>
                <div className={styles.two}>
                  {PROFILES.map((id) => (
                    <button key={id} aria-pressed={profile === id} onClick={() => setProfile(id)}>
                      <ProfileIcon profile={id} />
                      {copy.profiles[id]}
                    </button>
                  ))}
                </div>
                <p className={styles.row}>
                  <span>{copy.material}</span>
                  <b>{surface[locale]}</b>
                </p>
                <div className={styles.swatches}>
                  {SURFACES.map((s) => (
                    <button
                      key={s.id}
                      aria-label={s[locale]}
                      title={s[locale]}
                      aria-pressed={surface.id === s.id}
                      style={{ background: s.swatch, backgroundBlendMode: "multiply" }}
                      onClick={() => setSurface(s)}
                    >
                      {surface.id === s.id && <Check size={18} />}
                    </button>
                  ))}
                </div>
              </>
            )}
            {panel === "hardware" && (
              <>
                <p className={styles.row}>{copy.piece}</p>
                <div className={styles.two}>
                  {handles.map((h) => (
                    <button
                      key={h.slug}
                      aria-pressed={handle === h}
                      onClick={() => {
                        setSlug(h.slug);
                        setPreferredFinish(finish.id);
                      }}
                    >
                      {seriesNameForHandle(h)} · {h.dimensions.projection} {mm}
                    </button>
                  ))}
                </div>
                <p className={styles.row}>
                  <span>{copy.finish}</span>
                  <b>{finishLabel}</b>
                </p>
                <div className={styles.finishes}>
                  {colors.map((c) => {
                    const name = isCatalogFinishId(c.id) ? t(`finishes.${c.id}`) : c.label;
                    return (
                      <button
                        key={c.id}
                        title={name}
                        aria-label={name}
                        aria-pressed={finish.id === c.id}
                        style={{
                          backgroundColor: getFinish(c.id).hex,
                          backgroundImage: c.textureUrl
                            ? `url(${JSON.stringify(c.textureUrl)})`
                            : undefined,
                        }}
                        onClick={() => setPreferredFinish(c.id)}
                      >
                        {finish.id === c.id && <Check size={18} />}
                      </button>
                    );
                  })}
                </div>
                <p className={styles.row}>
                  {copy.length}, {mm}
                </p>
                <div className={styles.lengths}>
                  {sizes.map((n) => (
                    <button
                      key={n}
                      disabled={!fits.includes(n)}
                      aria-pressed={length === n}
                      onClick={() => setPreferredSize(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className={styles.note}>{copy.fit.replace("{length}", String(max))}</p>
              </>
            )}
          </div>
          <div className={styles.receipt} aria-live="polite">
            {length !== preferredSize && (
              <p className={styles.notice}>
                {length ? copy.adjusted.replace("{length}", String(length)) : copy.noFit}
              </p>
            )}
            <div className={styles.row}>
              <b>
                {series}
                {length ? " · " + length + " " + mm : ""}
              </b>
              <b>{amount(count)}</b>
            </div>
            <div className={styles.row}>
              <span>{finishLabel}</span>
              <span>
                {count} × {amount(1)}
              </span>
            </div>
            {length > 0 && (
              <Link className={styles.order} href={url}>
                {copy.order}
                <ArrowUpRight size={19} />
              </Link>
            )}
          </div>
        </aside>
      </section>
      <dialog ref={spec} className={styles.sheet} aria-labelledby="studio-spec-title">
        <button
          className={styles.close}
          aria-label={copy.close}
          onClick={() => spec.current?.close()}
        >
          <X size={20} />
        </button>
        <h2 id="studio-spec-title">{copy.specSheet} · LONSO</h2>
        <dl>
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <button className={styles.order} onClick={() => window.print()}>
          <Printer size={16} /> {copy.print}
        </button>
      </dialog>
    </div>
  );
}
