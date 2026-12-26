"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FRONT_DEPTH, type Piece, type Profile } from "./studio";
import type { CabinetMaterials } from "./materials";

const fittings = {
  reveal: { color: "#1d1714", roughness: 0.96 },
  bronze: { color: "#c29c66", metalness: 0.85, roughness: 0.28 },
  iron: { color: "#37302c", metalness: 0.64, roughness: 0.38 },
  china: { color: "#fffdf6", roughness: 0.23 },
  mirror: { color: "#f0efea", metalness: 0.94, roughness: 0.14 },
  steel: { color: "#a7a5a2", metalness: 0.82, roughness: 0.34 },
  glass: { color: "#15171a", metalness: 0.22, roughness: 0.17 },
  etching: { color: "#888888", roughness: 0.52 },
};
type Surface = keyof CabinetMaterials | keyof typeof fittings;
function isFitting(surface: Surface): surface is keyof typeof fittings {
  return surface in fittings;
}

type XYZ = [number, number, number];
const signs = [-1, 1] as const;
const up = new THREE.Vector3(0, 1, 0);

// Assemble static joinery into a single draw call per surface. Positions, grain
// and vertex occlusion stay in furniture space even when a finish is changed.
class Joinery {
  readonly parts = new Map<Surface, THREE.BufferGeometry[]>();

  add(surface: Surface, geometry: THREE.BufferGeometry, [x, y, z]: XYZ, shade = 1) {
    if (!geometry.hasAttribute("color")) {
      const colors = new Float32Array(geometry.getAttribute("position").count * 3);
      geometry.setAttribute("color", new THREE.BufferAttribute(colors.fill(shade), 3));
    }
    geometry.translate(x, y, z);
    const group = this.parts.get(surface) ?? [];
    group.push(geometry.index ? geometry.toNonIndexed() : geometry);
    this.parts.set(surface, group);
  }

  board(surface: Surface, size: XYZ, center: XYZ, radius = 0.002, shade = 1) {
    const geo = radius
      ? new RoundedBoxGeometry(...size, 2, radius)
      : new THREE.BoxGeometry(...size);
    this.add(surface, geo, center, shade);
  }

  rod(surface: Surface, from: XYZ, to: XYZ, bottom: number, top = bottom) {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    const geo = new THREE.CylinderGeometry(
      top,
      bottom,
      direction.length(),
      bottom > 0.08 ? 80 : 24,
    );
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()));
    const center = start.lerp(end, 0.5);
    this.add(surface, geo, [center.x, center.y, center.z]);
  }
}

// Roll each bead into the panel itself. A few rows suffice for a soft reveal
// at all four edges while the wider centre catches the room's reflections.
function insetPanel(width: number, height: number, fluted: boolean) {
  const count = fluted ? Math.max(4, Math.round(width / 0.018)) : 1;
  const steps = fluted ? count * 10 : 3;
  const geo = new THREE.PlaneGeometry(width, height, steps, 3);
  const position = geo.getAttribute("position");
  const shade = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const xs = [-width / 2, -width / 2 + 0.009, width / 2 - 0.009, width / 2];
  const ys = [height / 2, height / 2 - 0.01, -height / 2 + 0.01, -height / 2];
  for (let i = 0; i < position.count; i++) {
    const col = i % (steps + 1);
    const row = Math.floor(i / (steps + 1));
    const edge = row === 0 || row === 3 || col === 0 || col === steps;
    const bead = fluted ? 0.5 - 0.5 * Math.cos((2 * Math.PI * col) / 10) : 1;
    position.setXYZ(i, fluted ? position.getX(i) : xs[col], ys[row], fluted ? bead * 0.005 : 0);
    const ao = (edge ? 0.55 : 1) * (0.76 + 0.24 * bead);
    shade.setXYZ(i, ao, ao, ao);
  }
  geo.setAttribute("color", shade);
  geo.computeVertexNormals();
  return geo;
}

function addFront(body: Joinery, front: Piece["fronts"][number], profile: Profile, z: number) {
  const { x, y, w, h } = front;
  const t = FRONT_DEPTH;
  if (profile === "flat") {
    body.board("front", [w, h, t], [x, y, z - t / 2], 0.0025);
    return;
  }
  const fluted = profile === "fluted";
  const border = profile === "frame" ? Math.min(0.062, h * 0.23) : 0.021;
  const span = w - border * 2;
  for (const sign of signs) {
    body.board("side", [border, h, t], [x + (sign * (w - border)) / 2, y, z - t / 2], 0.0015);
    body.board("rail", [span, border, t], [x, y + (sign * (h - border)) / 2, z - t / 2], 0.0015);
  }
  const depth = fluted ? 0.0065 : 0.005;
  // Extend the inset behind the bevels, including at a grazing camera angle.
  body.add(fluted ? "front" : "panel", insetPanel(span + 0.002, h - border * 2 + 0.002, fluted), [
    x,
    y,
    z - depth,
  ]);
}

function addBase(body: Joinery, { w, d, h, top, base, kind }: Piece) {
  if (kind === "vanity") {
    // Bridge the 45 mm gap to the wall with a recessed hanging rail.
    body.board(
      "plinth",
      [w - 0.08, h - base - top - 0.06, 0.045],
      [0, (base + h - top) / 2, -d / 2 - 0.0225],
    );
    return;
  }
  if (kind === "kitchen" || kind === "wardrobe" || kind === "drawer") {
    body.board("plinth", [w - 0.05, base, d - 0.08], [0, base / 2, -0.02], 0.001, 0.68);
    body.board("reveal", [w - 0.048, 0.008, d - 0.078], [0, 0.004, -0.02], 0);
    return;
  }
  const legX = w / 2 - 0.063;
  const legZ = d / 2 - 0.06;
  if (kind === "console") {
    // Folded steel sleds with a central brace for the long span.
    for (const x of [-legX, 0, legX]) {
      for (const sign of signs) {
        body.board("iron", [0.026, base, 0.026], [x, base / 2, legZ * sign], 0.001);
      }
      body.board("iron", [0.026, 0.02, legZ * 2], [x, 0.01, 0], 0.001);
    }
    return;
  }
  const wood = kind !== "double-door";
  const radius = wood ? 0.028 : 0.018;
  for (const sx of signs) {
    for (const sz of signs) {
      const x = legX * sx;
      const z = legZ * sz;
      const footX = x + sx * 0.018;
      const footZ = z + sz * 0.018;
      body.rod("bronze", [footX, 0, footZ], [footX, 0.02, footZ], radius * 0.55, radius * 0.62);
      body.rod(wood ? "side" : "iron", [footX, 0.018, footZ], [x, base, z], radius * 0.58, radius);
      body.rod("iron", [x, base - 0.008, z], [x, base, z], radius + 0.006);
    }
    body.board(
      wood ? "rail" : "iron",
      [legX * 2, 0.026, 0.022],
      [0, base - 0.013, legZ * sx],
      0.0015,
      0.68,
    );
  }
}

function addKitchen(body: Joinery, { w, d, h, top }: Piece) {
  body.board("stone", [w, 0.39, 0.038], [0, h + 0.195, -d / 2 - 0.026], 0.002);
  // Cut through the stone so the drain and the inside of the sink are visible.
  const x = w / 3;
  const rim = w / 2 + 0.01;
  const front = -(d / 2 + 0.01);
  const back = d / 2 + 0.043;
  const shape = new THREE.Shape();
  shape.moveTo(-rim, front).lineTo(-rim, back).lineTo(rim, back).lineTo(rim, front).closePath();
  const cut = new THREE.Path();
  cut
    .moveTo(-x - 0.24, -0.23)
    .lineTo(-x + 0.24, -0.23)
    .lineTo(-x + 0.24, 0.15)
    .lineTo(-x - 0.24, 0.15)
    .closePath();
  shape.holes.push(cut);
  const counter = new THREE.ExtrudeGeometry(shape, {
    depth: top - 0.004,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  body.add("stone", counter.rotateX(-Math.PI / 2), [0, h - top + 0.002, 0]);
  for (const sign of signs) {
    body.board("steel", [0.008, 0.17, 0.38], [-x + 0.239 * sign, h - 0.085, 0.04]);
    body.board("steel", [0.48, 0.17, 0.008], [-x, h - 0.085, 0.04 + sign * 0.189]);
  }
  body.board("steel", [0.48, 0.01, 0.38], [-x, h - 0.17, 0.04], 0.002, 0.5);
  body.rod("iron", [-x, h - 0.166, 0.04], [-x, h - 0.163, 0.04], 0.04);
  const neck = new THREE.CatmullRomCurve3(
    [
      [-x, h, -0.216],
      [-x, h + 0.24, -0.216],
      [-x, h + 0.31, -0.19],
      [-x, h + 0.34, -0.11],
      [-x, h + 0.31, -0.03],
      [-x, h + 0.22, -0.01],
    ].map(([px, py, pz]) => new THREE.Vector3(px, py, pz)),
  );
  body.add("steel", new THREE.TubeGeometry(neck, 36, 0.013, 16), [0, 0, 0]);
  body.rod("steel", [-x, h, -0.216], [-x, h + 0.118, -0.216], 0.026);
  body.rod("steel", [-x, h + 0.08, -0.216], [-x + 0.047, h + 0.08, -0.216], 0.016);
  body.rod("steel", [-x + 0.04, h + 0.08, -0.216], [-x + 0.04, h + 0.18, -0.216], 0.005);
  body.board("glass", [0.59, 0.006, 0.515], [x, h + 0.003, 0], 0.002);
  for (const sx of signs) {
    for (const sz of signs) {
      const zone = new THREE.RingGeometry(0.098, 0.0995, 48);
      zone.rotateX(-Math.PI / 2);
      body.add("etching", zone, [x + sx * 0.141, h + 0.0062, sz * 0.114 - 0.024]);
    }
  }
  for (let i = -4; i <= 4; i++) {
    body.board("etching", [0.011, 0.0004, 0.003], [x + i * 0.015, h + 0.0061, 0.218], 0);
  }
}

function addVanity(body: Joinery, { h, d }: Piece) {
  const back = -d / 2 - 0.045;
  body.rod("bronze", [0, 1.525, back], [0, 1.525, back + 0.032], 0.333);
  body.rod("mirror", [0, 1.525, back + 0.032], [0, 1.525, back + 0.033], 0.326);

  const bowl = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.102, 0],
      [0.126, 0.008],
      [0.149, 0.04],
      [0.167, 0.087],
      [0.172, 0.123],
      [0.171, 0.127],
      [0.164, 0.127],
      [0.162, 0.123],
      [0.156, 0.084],
      [0.141, 0.052],
      [0.114, 0.03],
      [0.078, 0.021],
      [0, 0.019],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    64,
  );
  body.add("china", bowl.scale(1.48, 1, 1), [0, h, 0.038]);
  body.rod("bronze", [0, h + 0.019, 0.038], [0, h + 0.023, 0.038], 0.026);
  // Counter-mounted brass mixer, spout set behind the vessel's rim.
  const z = -0.186;
  body.rod("bronze", [0, h, z], [0, h + 0.009, z], 0.029);
  body.rod("bronze", [0, h, z], [0, h + 0.258, z], 0.02);
  body.rod("bronze", [0, h + 0.223, z], [0, h + 0.223, 0.008], 0.012);
  body.rod("bronze", [0, h + 0.2, 0], [0, h + 0.223, 0], 0.01);
  body.rod("bronze", [0, h + 0.259, z], [0.083, h + 0.259, z], 0.005);
}

function buildCase(piece: Piece, profile: Profile) {
  const { kind, w, d, h, top, base, fronts } = piece;
  const body = new Joinery();
  const stone = kind === "kitchen" || kind === "drawer" || kind === "vanity";
  const caseH = h - base - top;
  const midY = base + caseH / 2;
  const z = d / 2;
  const overhang = stone ? 0.012 : 0.004;
  const rear = kind === "vanity" ? 0.045 : overhang;
  addBase(body, piece);
  if (kind === "kitchen") {
    // Open carcass accommodates the plumbing below the counter.
    for (const sign of signs) {
      body.board("side", [0.018, caseH, d - 0.023], [sign * (w / 2 - 0.009), midY, -0.0115]);
    }
    body.board("side", [w - 0.036, caseH, 0.018], [0, midY, -d / 2 + 0.009]);
    addKitchen(body, piece);
  } else {
    body.board("side", [w, caseH, d - 0.023], [0, midY, -0.0115]);
    body.board(
      stone ? "stone" : "rail",
      [w + 2 * overhang, top, d + overhang + rear],
      [0, h - top / 2, (overhang - rear) / 2],
      0.003,
    );
  }
  body.board("reveal", [w - 0.002, caseH - 0.002, 0.003], [0, midY, z - 0.0215], 0);
  for (const front of fronts) addFront(body, front, profile, z);
  if (kind === "vanity") addVanity(body, piece);

  return Array.from(body.parts, ([surface, pieces]) => ({
    surface,
    geometry: mergeGeometries(pieces),
  }));
}

export function Cabinetry({
  piece,
  mats,
  profile,
}: {
  piece: Piece;
  mats: CabinetMaterials;
  profile: Profile;
}) {
  const meshes = useMemo(() => buildCase(piece, profile), [piece, profile]);
  useEffect(
    () => () => {
      for (const mesh of meshes) mesh.geometry.dispose();
    },
    [meshes],
  );

  return (
    <group>
      {meshes.map(({ geometry, surface }) =>
        isFitting(surface) ? (
          <mesh key={surface} geometry={geometry} castShadow receiveShadow>
            <meshStandardMaterial {...fittings[surface]} vertexColors />
          </mesh>
        ) : (
          <mesh
            key={surface}
            geometry={geometry}
            material={mats[surface]}
            castShadow
            receiveShadow
          />
        ),
      )}
    </group>
  );
}
