import type { Finish } from "@/lib/handles";
import { getHandleSurface, type HandleSurface } from "@/lib/handle-surface";

export type HandleSurfaceTuning = {
  anisotropy: number;
  normalScale: number;
  mmPerTile: number;
  profileTiles: number;
  metalness: number;
  roughness: number;
  envMapIntensity: number;
  clearcoat: number;
  clearcoatRoughness: number;
};

export type HandleSurfaceDebugStore = {
  byFinish: Partial<Record<string, HandleSurfaceTuning>>;
};

export const HANDLE_SURFACE_DEBUG_KEY = "lonso-handle-surface-debug-v3";

export function defaultSurfaceTuning(
  finishId: string,
  finish: Finish
): HandleSurfaceTuning {
  const surface = getHandleSurface(finishId);
  return {
    anisotropy: surface.anisotropy,
    normalScale: surface.normalScale,
    mmPerTile: surface.mmPerTile,
    profileTiles: surface.profileTiles,
    metalness: finish.metalness,
    roughness: finish.roughness,
    envMapIntensity: surface.envMapIntensity,
    clearcoat: surface.clearcoat,
    clearcoatRoughness: surface.clearcoatRoughness,
  };
}

export function normalizeSurfaceTuning(
  raw: unknown,
  finishId: string,
  finish: Finish
): HandleSurfaceTuning {
  const base = defaultSurfaceTuning(finishId, finish);
  const parsed = (raw ?? {}) as Partial<HandleSurfaceTuning>;
  return {
    anisotropy: num(parsed.anisotropy, base.anisotropy),
    normalScale: num(parsed.normalScale, base.normalScale),
    mmPerTile: num(parsed.mmPerTile, base.mmPerTile),
    profileTiles: num(parsed.profileTiles, base.profileTiles),
    metalness: num(parsed.metalness, base.metalness),
    roughness: num(parsed.roughness, base.roughness),
    envMapIntensity: num(parsed.envMapIntensity, base.envMapIntensity),
    clearcoat: num(parsed.clearcoat, base.clearcoat),
    clearcoatRoughness: num(parsed.clearcoatRoughness, base.clearcoatRoughness),
  };
}

export function normalizeSurfaceDebugStore(raw: unknown): HandleSurfaceDebugStore {
  const parsed = (raw ?? {}) as Partial<HandleSurfaceDebugStore>;
  const byFinish: Partial<Record<string, HandleSurfaceTuning>> = {};
  if (parsed.byFinish && typeof parsed.byFinish === "object") {
    for (const [id, tuning] of Object.entries(parsed.byFinish)) {
      if (tuning && typeof tuning === "object") {
        byFinish[id] = tuning as HandleSurfaceTuning;
      }
    }
  }
  return { byFinish };
}

export function applySurfaceTuning(
  surface: HandleSurface,
  tuning: HandleSurfaceTuning
): HandleSurface {
  return {
    ...surface,
    anisotropy: tuning.anisotropy,
    normalScale: tuning.normalScale,
    mmPerTile: tuning.mmPerTile,
    profileTiles: tuning.profileTiles,
    envMapIntensity: tuning.envMapIntensity,
    clearcoat: tuning.clearcoat,
    clearcoatRoughness: tuning.clearcoatRoughness,
  };
}

export type HandleMaterialTuning = HandleSurfaceTuning;

function num(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
