import * as THREE from "three";
import type { Finish } from "@/lib/handles";

export type HandleSurfaceKind = "brushed" | "shagreen" | "smooth" | "pbr";

export type HandleSurface = {
  kind: HandleSurfaceKind;
  colorUrl: string | null;
  metalnessUrl: string | null;
  normalUrl: string | null;
  roughnessUrl: string | null;
  anisotropy: number;
  normalScale: number;
  mmPerTile: number;
  profileTiles: number;
  envMapIntensity: number;
  clearcoat: number;
  clearcoatRoughness: number;
};

const BRUSHED_NORMAL = "/materials/ruchka/brushed-normal.webp";
const BRUSHED_ROUGH = "/materials/ruchka/brushed-roughness.webp";

const GOLD_COLOR = "/materials/blendkit/gold-color.webp";
const GOLD_METAL = "/materials/blendkit/gold-metalness.webp";
const GOLD_NORMAL = "/materials/blendkit/gold-normal.webp";
const GOLD_ROUGH = "/materials/blendkit/gold-roughness.webp";

const BLACK_COLOR = "/materials/blendkit/black-color.webp";
const BLACK_METAL = "/materials/blendkit/black-metalness.webp";
const BLACK_NORMAL = "/materials/blendkit/black-normal.webp";
const BLACK_ROUGH = "/materials/blendkit/black-roughness.webp";

const WHITE_COLOR = "/materials/blendkit/white-color.webp";
const WHITE_METAL = "/materials/blendkit/white-metalness.webp";
const WHITE_NORMAL = "/materials/blendkit/white-normal.webp";
const WHITE_ROUGH = "/materials/blendkit/white-roughness.webp";

const SURFACES: Record<string, HandleSurface> = {
  "brushed-silver": {
    kind: "brushed",
    colorUrl: null,
    metalnessUrl: null,
    normalUrl: BRUSHED_NORMAL,
    roughnessUrl: BRUSHED_ROUGH,
    anisotropy: 0.92,
    normalScale: 0.24,
    mmPerTile: 72,
    profileTiles: 1,
    envMapIntensity: 1.38,
    clearcoat: 0,
    clearcoatRoughness: 0.52,
  },
  "matte-gold": {
    kind: "brushed",
    colorUrl: null,
    metalnessUrl: null,
    normalUrl: BRUSHED_NORMAL,
    roughnessUrl: BRUSHED_ROUGH,
    anisotropy: 0.88,
    normalScale: 0.28,
    mmPerTile: 72,
    profileTiles: 1,
    envMapIntensity: 1.34,
    clearcoat: 0.02,
    clearcoatRoughness: 0.55,
  },
  brass: {
    kind: "pbr",
    colorUrl: GOLD_COLOR,
    metalnessUrl: GOLD_METAL,
    normalUrl: GOLD_NORMAL,
    roughnessUrl: GOLD_ROUGH,
    anisotropy: 0,
    normalScale: 1,
    mmPerTile: 140,
    profileTiles: 1,
    envMapIntensity: 1.15,
    clearcoat: 0,
    clearcoatRoughness: 0.5,
  },
  "matte-black-premium": {
    kind: "pbr",
    colorUrl: null,
    metalnessUrl: null,
    normalUrl: null,
    roughnessUrl: null,
    anisotropy: 0,
    normalScale: 0.42,
    mmPerTile: 78,
    profileTiles: 1,
    envMapIntensity: 0.78,
    clearcoat: 0.04,
    clearcoatRoughness: 0.72,
  },
  "matte-white": {
    kind: "pbr",
    colorUrl: WHITE_COLOR,
    metalnessUrl: WHITE_METAL,
    normalUrl: WHITE_NORMAL,
    roughnessUrl: WHITE_ROUGH,
    anisotropy: 0,
    normalScale: 0.38,
    mmPerTile: 120,
    profileTiles: 1,
    envMapIntensity: 0.82,
    clearcoat: 0.035,
    clearcoatRoughness: 0.68,
  },
  "matte-black": {
    kind: "pbr",
    colorUrl: BLACK_COLOR,
    metalnessUrl: BLACK_METAL,
    normalUrl: BLACK_NORMAL,
    roughnessUrl: BLACK_ROUGH,
    anisotropy: 0,
    normalScale: 0.3,
    mmPerTile: 110,
    profileTiles: 1,
    envMapIntensity: 0.88,
    clearcoat: 0.025,
    clearcoatRoughness: 0.7,
  },
};

const DEFAULT_SURFACE = SURFACES["brushed-silver"]!;

export function getHandleSurface(finishId: string): HandleSurface {
  return SURFACES[finishId] ?? DEFAULT_SURFACE;
}

export function surfaceHasMaps(surface: HandleSurface): boolean {
  return Boolean(
    surface.colorUrl || surface.metalnessUrl || surface.normalUrl || surface.roughnessUrl
  );
}

function configureMap(
  tex: THREE.Texture,
  kind: "color" | "data",
  repeatU: number,
  repeatV: number
) {
  const map = tex.clone();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatU, repeatV);
  map.anisotropy = 8;
  map.colorSpace = kind === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.needsUpdate = true;
  return map;
}

export type HandleSurfaceMaps = {
  color?: THREE.Texture | null;
  metalness?: THREE.Texture | null;
  normal?: THREE.Texture | null;
  roughness?: THREE.Texture | null;
};

export function buildHandleMaterial(options: {
  finish: Finish;
  surface: HandleSurface;
  maps?: HandleSurfaceMaps;
  lengthMm?: number;
}): THREE.MeshPhysicalMaterial {
  const { finish, surface, maps = {}, lengthMm = 200 } = options;
  const lengthTiles = Math.max(1, lengthMm / Math.max(surface.mmPerTile, 1));
  const shagreen = surface.kind === "shagreen";
  const colorMap = maps.color
    ? configureMap(maps.color, "color", lengthTiles, surface.profileTiles)
    : null;
  const metalnessMap = maps.metalness
    ? configureMap(maps.metalness, "data", lengthTiles, surface.profileTiles)
    : null;
  const normalMap = maps.normal
    ? configureMap(maps.normal, "data", lengthTiles, surface.profileTiles)
    : null;
  const roughnessMap = maps.roughness
    ? configureMap(maps.roughness, "data", lengthTiles, surface.profileTiles)
    : null;

  return new THREE.MeshPhysicalMaterial({
    color: colorMap ? new THREE.Color("#ffffff") : new THREE.Color(finish.hex),
    map: colorMap,
    // A metalness texture modulates this scalar; the finish still determines
    // whether the surface is fundamentally a metal or a dielectric coating.
    metalness: finish.metalness,
    metalnessMap,
    roughness: roughnessMap ? 1 : finish.roughness,
    roughnessMap,
    normalMap,
    normalScale: new THREE.Vector2(surface.normalScale, surface.normalScale),
    anisotropy: surface.anisotropy,
    clearcoat: surface.clearcoat,
    clearcoatRoughness: surface.clearcoatRoughness,
    envMapIntensity: surface.envMapIntensity,
    specularIntensity: shagreen ? 0.65 : 1,
    ior: shagreen ? 1.46 : 1.5,
  });
}
