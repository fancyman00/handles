"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence, LayoutGroup } from "motion/react";
import {
  centresForHandle,
  colorsForHandle,
  collectionSpecKey,
  getFinish,
  isCatalogFinishId,
  quotePriceForHandle,
  translateCollection,
  type Finish,
  uniqueCollectionsFrom,
} from "@/lib/handles";
import { HandleCard } from "@/components/HandleCard";
import { SelectionSteps } from "@/components/SelectionSteps";
import { cn, formatPrice } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";
import Link from "next/link";
import type { Handle } from "@/lib/handles";
import { LocalizedDocumentTitle } from "@/components/LocalizedDocumentTitle";

type Sort = "curated" | "new" | "price-asc" | "price-desc";

/** Light and dark swatches both need an edge against the page. */
const SWATCH_OUTLINE =
  "inset 0 0 0 1px rgba(255,255,255,0.35), 0 0 0 1px color-mix(in oklab, var(--color-bone) 35%, transparent)";

export function Catalog({ handles }: { handles: Handle[] }) {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const collections = useMemo(() => uniqueCollectionsFrom(handles), [handles]);
  const finishes = useMemo(() => {
    const options = new Map<string, { id: Finish["id"]; label: string; dot: string }>();
    for (const handle of handles) {
      for (const color of colorsForHandle(handle)) {
        if (!isCatalogFinishId(color.id) || options.has(color.id)) continue;
        options.set(color.id, {
          id: color.id,
          label: t(`finishes.${color.id}`),
          dot: getFinish(color.id).hex,
        });
      }
    }
    return Array.from(options.values());
  }, [handles, t]);
  const lengths = useMemo(() => {
    const set = new Set<number>();
    for (const handle of handles) {
      for (const n of centresForHandle(handle)) set.add(n);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [handles]);

  const initialProfile = searchParams.get("profile");
  const initialFinish = searchParams.get("finish");
  const initialLength = Number(searchParams.get("length"));

  const [collection, setCollection] = useState<string | null>(() =>
    initialProfile && collections.includes(initialProfile) ? initialProfile : null
  );
  const [finish, setFinish] = useState<Finish["id"] | null>(() =>
    initialFinish && finishes.some((f) => f.id === initialFinish)
      ? initialFinish
      : null
  );
  const [lengthMm, setLengthMm] = useState<number | null>(() =>
    Number.isFinite(initialLength) && lengths.includes(initialLength)
      ? initialLength
      : null
  );
  const [sort, setSort] = useState<Sort>("curated");
  const [view, setView] = useState<"grid" | "index">("grid");

  const filtered = useMemo(() => {
    let list = [...handles];
    if (collection) list = list.filter((h) => h.collection === collection);
    if (finish) {
      list = list.filter((h) =>
        colorsForHandle(h).some((color) => color.id === finish)
      );
    }
    if (lengthMm != null) {
      list = list.filter((h) => centresForHandle(h).includes(lengthMm));
    }
    switch (sort) {
      case "new":
        list.sort((a, b) => b.year - a.year);
        break;
      case "price-asc":
        list.sort(
          (a, b) =>
            quotePriceForHandle(a, finish, lengthMm).price -
            quotePriceForHandle(b, finish, lengthMm).price
        );
        break;
      case "price-desc":
        list.sort(
          (a, b) =>
            quotePriceForHandle(b, finish, lengthMm).price -
            quotePriceForHandle(a, finish, lengthMm).price
        );
        break;
    }
    return list;
  }, [collection, finish, lengthMm, sort, handles]);

  const displayed = useMemo(
    () =>
      filtered.flatMap((handle) => {
        const colors = (finish
          ? colorsForHandle(handle).filter((color) => color.id === finish)
          : colorsForHandle(handle)
        ).filter((color) => isCatalogFinishId(color.id));

        return colors.map((color) => ({
          ...handle,
          finish: color.id,
          modelUrl: color.modelUrl ?? handle.modelUrl,
          finishTextureUrl: null,
        }));
      }),
    [filtered, finish]
  );

  const totalDisplayed = useMemo(
    () => handles.reduce((total, handle) => total + colorsForHandle(handle).length, 0),
    [handles]
  );

  return (
    <div className="pt-28">
      <LocalizedDocumentTitle translationKey="pageTitle.catalog" />
      {/* header */}
      <section className="relative border-b border-[color:var(--color-ink-3)] pb-8">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-8">
              <p className="mb-4 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
                <span className="block h-px w-10 bg-[color:var(--color-brass)]" />
                {t("catalog.kicker")}
              </p>
              <h1 className="font-[family-name:var(--font-editorial)] text-5xl leading-[0.95] tracking-tight text-[color:var(--color-bone)] md:text-7xl">
                {t("catalog.titleA")}
                {t("catalog.titleEm") && (
                  <>
                    {" "}
                    <em className="italic text-brass-gradient">
                      {t("catalog.titleEm")}
                    </em>
                  </>
                )}
              </h1>
            </div>
            <div className="md:col-span-4">
              <p className="max-w-sm font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)]">
                {t("catalog.body")}
              </p>
            </div>
          </div>

          <SelectionSteps
            active={
              !collection ? "profile" : lengthMm == null ? "length" : finish ? "finish" : "length"
            }
            className="mt-8"
          />

          {/* filter bar — profile → length → finish */}
          <div className="mt-10 flex flex-col gap-5">
            <FilterRow
              label={t("catalog.collection")}
              options={[
                { id: null, label: t("catalog.all") },
                ...collections.map((c) => {
                  const specKey = collectionSpecKey(c);
                  const spec = specKey ? t(specKey) : "";
                  return {
                    id: c,
                    label: translateCollection(c, t),
                    sublabel: spec || undefined,
                  };
                }),
              ]}
              active={collection}
              onChange={(v) => setCollection(v as string | null)}
            />
            <FilterRow
              label={t("catalog.length")}
              options={[
                { id: null, label: t("catalog.all") },
                ...lengths.map((n) => ({
                  id: String(n),
                  label: `${n} ${t("common.mm")}`,
                })),
              ]}
              active={lengthMm == null ? null : String(lengthMm)}
              onChange={(v) => setLengthMm(v == null ? null : Number(v))}
            />
            <FilterRow
              label={t("catalog.finish")}
              options={[
                { id: null, label: t("catalog.all"), dot: undefined },
                ...finishes.map((f) => ({
                  id: f.id,
                  label: f.label,
                  dot: f.dot,
                })),
              ]}
              active={finish}
              onChange={(v) => setFinish(v as Finish["id"] | null)}
            />

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[color:var(--color-ink-3)] pt-4">
              <div className="flex flex-wrap items-center gap-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
                <span className="text-[color:var(--color-bone-2)]">
                  {t("catalog.showing")} {displayed.length} {t("catalog.of")}{" "}
                  {totalDisplayed}
                </span>
                {(collection || finish || lengthMm != null) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCollection(null);
                      setFinish(null);
                      setLengthMm(null);
                    }}
                    className="text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition hover:decoration-[color:var(--color-brass)]"
                  >
                    {t("catalog.clear")}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-6">
                <div className="flex items-center gap-3">
                  <span className="font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                    {t("catalog.sort")}
                  </span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as Sort)}
                    className="rounded-none border-b border-[color:var(--color-ink-3)] bg-transparent py-1 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.2em] text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none"
                  >
                    <option value="curated">{t("catalog.sortCurated")}</option>
                    <option value="new">{t("catalog.sortNew")}</option>
                    <option value="price-asc">{t("catalog.sortAsc")}</option>
                    <option value="price-desc">{t("catalog.sortDesc")}</option>
                  </select>
                </div>

                <div className="flex items-center gap-1 rounded-[2px] border border-[color:var(--color-ink-3)] p-1">
                  <ViewBtn active={view === "grid"} onClick={() => setView("grid")}>
                    {t("catalog.viewGrid")}
                  </ViewBtn>
                  <ViewBtn active={view === "index"} onClick={() => setView("index")}>
                    {t("catalog.viewIndex")}
                  </ViewBtn>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* results */}
      <section className="pb-40">
        <div className="mx-auto max-w-[1600px] px-6 md:px-12">
          <LayoutGroup>
            <AnimatePresence mode="popLayout">
              {view === "grid" ? (
                <motion.div
                  key="grid"
                  layout
                  className="grid grid-cols-1 gap-8 pt-10 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {displayed.map((handle, i) => (
                    <HandleCard
                      key={`${handle.slug}-${handle.finish}`}
                      handle={handle}
                      index={i}
                      lengthMm={lengthMm}
                    />
                  ))}
                </motion.div>
              ) : (
                <motion.div key="index" layout className="pt-12">
                  <IndexView items={displayed} lengthMm={lengthMm} />
                </motion.div>
              )}
            </AnimatePresence>
          </LayoutGroup>

          {displayed.length === 0 && (
            <div className="flex flex-col items-center py-32 text-center">
              <p className="font-[family-name:var(--font-editorial)] text-5xl italic text-[color:var(--color-bone-3)]">
                {t("catalog.empty")}
              </p>
              <p className="mt-4 max-w-sm font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
                {t("catalog.emptyHint")}
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function FilterRow<T extends string | null>({
  label,
  options,
  active,
  onChange,
}: {
  label: string;
  options: { id: T; label: string; dot?: string; sublabel?: string }[];
  active: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-32 shrink-0 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {options.map((o) => {
          const isActive = active === o.id;
          return (
            <button
              key={(o.id as string) ?? "all"}
              type="button"
              onClick={() => onChange(o.id as T)}
              className={cn(
                "group relative flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.16em] transition",
                isActive
                  ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)] text-[color:var(--color-ink)]"
                  : "border-[color:var(--color-ink-3)] text-[color:var(--color-bone-2)] hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-brass)]"
              )}
            >
              {o.dot && (
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ background: o.dot, boxShadow: SWATCH_OUTLINE }}
                />
              )}
              <span>{o.label}</span>
              {o.sublabel && (
                <span
                  className={cn(
                    "text-[13px] tracking-[0.1em] opacity-60",
                    isActive ? "text-[color:var(--color-ink)]" : "text-[color:var(--color-mute)]"
                  )}
                >
                  {o.sublabel}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ViewBtn({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-[2px] px-3 py-1.5 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.2em] transition",
        active
          ? "bg-[color:var(--color-brass)] text-[color:var(--color-ink)]"
          : "text-[color:var(--color-bone-2)] hover:text-[color:var(--color-brass)]"
      )}
    >
      {children}
    </button>
  );
}

function IndexView({ items, lengthMm }: { items: Handle[]; lengthMm: number | null }) {
  const { t } = useI18n();
  return (
    <div className="divide-y divide-[color:var(--color-ink-3)] border-y border-[color:var(--color-ink-3)]">
      {items.map((h, i) => {
        const quote = quotePriceForHandle(h, h.finish, lengthMm);
        return (
        <motion.div
          layout
          key={`${h.slug}-${h.finish}-${i}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: (i % 10) * 0.03 }}
        >
          <Link
            href={`/handle/${h.slug}?finish=${encodeURIComponent(h.finish)}`}
            className="group grid grid-cols-12 items-center gap-4 py-6 transition hover:bg-[color:var(--color-ink-2)]/60"
          >
            <div className="col-span-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.28em] text-[color:var(--color-brass)]">
              {t("catalog.nf")}
              {String(i + 1).padStart(2, "0")}
            </div>
            <div className="col-span-4 md:col-span-3">
              <div className="font-[family-name:var(--font-editorial)] text-3xl italic leading-none tracking-tight text-[color:var(--color-bone)] transition group-hover:text-[color:var(--color-brass)]">
                {translateCollection(h.collection, t)}
              </div>
              <div className="mt-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                {h.availableColors?.find((c) => c.id === h.finish)?.label || t(`finishes.${h.finish}`)}
              </div>
            </div>
            <div className="col-span-3 hidden font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-bone-3)] md:block">
              {translateCollection(h.collection, t)}
            </div>
            <div className="col-span-3 hidden font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-bone-3)] md:block">
              {lengthMm ?? h.dimensions.length} × {h.dimensions.width} ×{" "}
              {h.dimensions.projection} {t("common.mm")}
            </div>
            <div className="col-span-7 text-right font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] md:col-span-2">
              {quote.exact
                ? formatPrice(quote.price, quote.currency)
                : t("common.priceFrom", {
                    price: formatPrice(quote.price, quote.currency),
                  })}
              <div className="mt-1 text-[color:var(--color-mute)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition group-hover:text-[color:var(--color-brass)] group-hover:decoration-[color:var(--color-brass)]">
                {t("catalog.view")}
              </div>
            </div>
          </Link>
        </motion.div>
        );
      })}
    </div>
  );
}
