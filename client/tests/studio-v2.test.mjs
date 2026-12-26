import test from "node:test";
import assert from "node:assert/strict";
import { MM, PIECES, ROOMS, edgeLength, fitLengths, mountPoint } from "../app/studio/v2/studio.ts";
import { SURFACES, SURFACE_MAPS } from "../app/studio/v2/studio-surfaces.ts";
import { existsSync } from "node:fs";

const sizes = [146, 196, 296, 396, 496, 596, 800, 1000, 1180];
const piece = (kind) => PIECES.find((p) => p.kind === kind);
const tolerance = 1e-8;

test("the billed quantity matches the number of fronts on each piece", () => {
  assert.deepEqual(Object.fromEntries(PIECES.map((p) => [p.kind, p.fronts.length])), {
    "double-door": 2,
    dresser: 6,
    drawer: 3,
    bedside: 2,
    wardrobe: 2,
    console: 3,
    vanity: 2,
    kitchen: 9,
  });
});

test("fronts stay inside the case, with space for the pull lips", () => {
  for (const { fronts, w, h, top, base, kind } of PIECES) {
    for (const [i, a] of fronts.entries()) {
      assert.ok(Math.abs(a.x) + a.w / 2 <= w / 2 + tolerance, kind);
      assert.ok(a.y - a.h / 2 >= base - tolerance, kind);
      assert.ok(a.y + a.h / 2 <= h - top + tolerance, kind);
      for (const b of fronts.slice(i + 1)) {
        const dx = Math.abs(b.x - a.x) - (b.w + a.w) / 2;
        const dy = Math.abs(b.y - a.y) - (b.h + a.h) / 2;
        assert.ok(Math.max(dx, dy) >= 4 * MM - tolerance, kind);
      }
      const horizontal = mountPoint(a, false);
      assert.equal(horizontal.x, a.x);
      assert.ok(Math.abs(horizontal.y + 17 * MM - (a.y + a.h / 2 + MM)) < tolerance);
    }
  }
});

test("the two vertical flanges leave a 2 mm centre gap", () => {
  for (const kind of ["double-door", "wardrobe"]) {
    const [left, right] = piece(kind).fronts.map((f) => mountPoint(f, true));
    assert.equal(left.y, right.y);
    assert.ok(Math.abs(right.x - left.x - 2 * 17 * MM - 2 * MM) < tolerance);
    assert.ok(Math.abs(left.x + right.x) < tolerance);
  }
});

test("the same preference adapts to a smaller front and restores on a wardrobe", () => {
  const preferred = 1180;
  for (const [kind, vertical, expected] of [
    ["wardrobe", true, 1180],
    ["bedside", false, 496],
    ["double-door", true, 596],
    ["double-door", false, 396],
    ["kitchen", false, 596],
    ["wardrobe", true, 1180],
  ]) {
    const max = edgeLength(piece(kind), vertical);
    assert.equal(fitLengths(sizes, max, preferred).length, expected);
  }
});

test("only catalogued lengths that fit the current finish are offered", () => {
  assert.deepEqual(fitLengths(sizes, 496, 396, [296, 496, 596]), { fits: [296, 496], length: 296 });
  assert.deepEqual(fitLengths(sizes, 496, 396, []), { fits: [], length: 0 });
  assert.equal(fitLengths(sizes, 145, 146).length, 0);
});

test("each room preview and finish map is shipped with the studio", () => {
  const urls = [
    ...Object.values(SURFACE_MAPS),
    ...ROOMS.map((r) => `/materials/studio/${r}-room.webp`),
  ];
  for (const url of urls) assert.ok(existsSync(new URL("../public" + url, import.meta.url)), url);
  assert.equal(new Set(SURFACES.map((s) => s.id)).size, SURFACES.length);
});
