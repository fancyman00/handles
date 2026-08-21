/**
 * Handle length (overall) → facade fastening pattern.
 * Shared with Medusa catalog metadata `handles_mounting`.
 */
export type HandleMountingEntry = {
  lengthMm: number
  /** Two-hole centre-to-centre, or outer centres when `centerFastener`. */
  centresMm?: number
  /** Multi-screw pitch along long bars. */
  pitchMm?: number
  /** Extra fastener midway between the outer pair. */
  centerFastener?: boolean
};

export const DEFAULT_HANDLES_MOUNTING: HandleMountingEntry[] = [
  { lengthMm: 146, centresMm: 128 },
  { lengthMm: 196, centresMm: 160 },
  { lengthMm: 296, centresMm: 256 },
  { lengthMm: 396, centresMm: 320 },
  { lengthMm: 496, centresMm: 416 },
  { lengthMm: 596, centresMm: 512, centerFastener: true },
  { lengthMm: 800, pitchMm: 384 },
  { lengthMm: 1000, pitchMm: 480 },
  { lengthMm: 1180, pitchMm: 380 },
];

export function parseMountingGuide(raw: unknown): HandleMountingEntry[] {
  if (raw == null || raw === "") return [...DEFAULT_HANDLES_MOUNTING];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [...DEFAULT_HANDLES_MOUNTING];
    const out: HandleMountingEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const lengthMm = Math.round(Number(o.lengthMm ?? o.length ?? 0));
      if (!Number.isFinite(lengthMm) || lengthMm <= 0) continue;
      const centresRaw = o.centresMm ?? o.centres ?? o.cc;
      const pitchRaw = o.pitchMm ?? o.pitch;
      const centresMm =
        centresRaw == null ? undefined : Math.round(Number(centresRaw));
      const pitchMm = pitchRaw == null ? undefined : Math.round(Number(pitchRaw));
      const centerFastener = Boolean(
        o.centerFastener ?? o.center ?? o.centreFastener
      );
      out.push({
        lengthMm,
        ...(Number.isFinite(centresMm) && centresMm! > 0 ? { centresMm } : {}),
        ...(Number.isFinite(pitchMm) && pitchMm! > 0 ? { pitchMm } : {}),
        ...(centerFastener ? { centerFastener: true } : {}),
      });
    }
    return out.length ? out : [...DEFAULT_HANDLES_MOUNTING];
  } catch {
    return [...DEFAULT_HANDLES_MOUNTING];
  }
}

export function mountingForLength(
  lengthMm: number,
  entries: HandleMountingEntry[] = DEFAULT_HANDLES_MOUNTING
): HandleMountingEntry | undefined {
  return entries.find((e) => e.lengthMm === lengthMm);
}

/** Format mounting for UI; `t` keys under `mounting.*`. */
export function formatMountingLabel(
  entry: HandleMountingEntry,
  t: (key: string, vars?: Record<string, string>) => string,
  mm: string
): string {
  if (entry.pitchMm) {
    return t("mounting.pitch", { n: String(entry.pitchMm), unit: mm });
  }
  if (entry.centresMm && entry.centerFastener) {
    return t("mounting.ccPlusCenter", {
      n: String(entry.centresMm),
      unit: mm,
    });
  }
  if (entry.centresMm) {
    return t("mounting.cc", { n: String(entry.centresMm), unit: mm });
  }
  return "—";
}

export function mountingGuideForSizes(
  sizesMm: number[],
  entries: HandleMountingEntry[] = DEFAULT_HANDLES_MOUNTING
): HandleMountingEntry[] {
  const byLength = new Map(entries.map((e) => [e.lengthMm, e]));
  return sizesMm
    .map((lengthMm) => byLength.get(lengthMm) ?? { lengthMm })
    .sort((a, b) => a.lengthMm - b.lengthMm);
}
