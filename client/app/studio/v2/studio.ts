export type Profile = "flat" | "frame" | "fluted" | "slim";
export type Room = "gallery" | "loft" | "paris" | "japandi";
export type View = "perspective" | "front" | "detail";
export type CabinetKind =
  | "drawer"
  | "double-door"
  | "wardrobe"
  | "console"
  | "bedside"
  | "vanity"
  | "kitchen"
  | "dresser";
export type Front = { x: number; y: number; w: number; h: number };
export type Piece = {
  kind: CabinetKind;
  w: number;
  d: number;
  h: number;
  base: number;
  top: number;
  fronts: Front[];
};

export const ROOMS: Room[] = ["gallery", "japandi", "paris", "loft"];
export const PROFILES: Profile[] = ["flat", "slim", "frame", "fluted"];
export const VIEWS: View[] = ["perspective", "front", "detail"];
export const MM = 0.001;
export const FRONT_DEPTH = 18 * MM;

// Input dimensions in mm. Each row weight is a share of the free height, bottom first.
// Model, mounting points, allowed lengths, and the printout use the same layout.
function cabinet(
  kind: CabinetKind,
  width: number,
  depth: number,
  height: number,
  feet: number,
  cap: number,
  columns: number,
  rows: number[],
): Piece {
  const gap = 4;
  const w = width / columns - gap;
  const available = height - feet - cap - gap * (rows.length + 1);
  const weight = rows.reduce((a, b) => a + b, 0);
  let y = feet + gap;
  const fronts = rows.flatMap((row) => {
    const h = (row / weight) * available;
    const panels = Array.from({ length: columns }, (_, i) => ({
      x: ((i + 0.5) / columns - 0.5) * width * MM,
      y: (y + h / 2) * MM,
      w: w * MM,
      h: h * MM,
    }));
    y += h + gap;
    return panels;
  });
  return {
    kind,
    w: width * MM,
    d: depth * MM,
    h: height * MM,
    base: feet * MM,
    top: cap * MM,
    fronts,
  };
}

export const PIECES = [
  cabinet("double-door", 900, 420, 900, 155, 22, 2, [1]),
  cabinet("dresser", 1450, 480, 840, 160, 24, 2, [1, 1, 1]),
  cabinet("drawer", 600, 560, 870, 100, 36, 1, [2, 2, 1]),
  cabinet("bedside", 500, 400, 525, 110, 20, 1, [1, 1]),
  cabinet("wardrobe", 900, 580, 2220, 80, 26, 2, [1]),
  cabinet("console", 1800, 430, 540, 150, 22, 3, [1]),
  cabinet("vanity", 1200, 510, 840, 332, 36, 1, [1, 1]),
  cabinet("kitchen", 2400, 620, 910, 105, 36, 3, [2, 2, 1]),
];

export function edgeLength(piece: Piece, vertical: boolean) {
  return Math.round(Math.min(...piece.fronts.map((f) => (vertical ? f.h : f.w))) / MM);
}

export function fitLengths(
  sizes: number[],
  maximum: number,
  preferred: number,
  available?: number[],
) {
  const fits = sizes.filter((s) => s <= maximum && (!available || available.includes(s)));
  const length = fits.reduce(
    (best, n) => (!best || Math.abs(n - preferred) < Math.abs(best - preferred) ? n : best),
    0,
  );
  return { fits, length };
}

export function mountPoint(f: Front, vertical: boolean) {
  // The GLB origin is on the lower side of the 17 mm flange. Leave 1 mm
  // above the edge for the aluminium lip, and 2 mm between opposing lips.
  const side = Math.sign(f.x);
  return vertical
    ? { x: f.x - side * (f.w / 2 - 16 * MM), y: f.y }
    : { x: f.x, y: f.y + f.h / 2 - 16 * MM };
}
