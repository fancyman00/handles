import type { HandleShape } from "@/lib/handles";

/** Height of the profile sitting on the 18 mm facade edge. */
export const EDGE_PULL_HEIGHT_MM = 17;

/** Straight edge-pull cross-section width (lip / grab). */
export const STRAIGHT_SECTION_WIDTH_MM = 32;

/** Arched edge-pull cross-section width. */
export const ARC_SECTION_WIDTH_MM = 39;

/** Overall handle lengths from the industrial-design spec. */
export const EDGE_PULL_LENGTHS_MM = [
  146, 196, 296, 396, 496, 596, 800, 1000, 1180,
] as const;

export function sectionWidthMmForShape(shape: HandleShape): number {
  return shape === "arc-bow" ? ARC_SECTION_WIDTH_MM : STRAIGHT_SECTION_WIDTH_MM;
}

/** GLB baked for the selected finish, else the product-level model. */
export function modelUrlForColor(
  handle: {
    modelUrl?: string | null;
    availableColors?: { id: string; modelUrl?: string }[];
  },
  finishId: string
): string | null {
  const color = handle.availableColors?.find((option) => option.id === finishId);
  return color?.modelUrl ?? handle.modelUrl ?? null;
}
