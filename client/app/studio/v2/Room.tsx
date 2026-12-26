"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Piece, Room } from "./studio";

type RoomProps = { room: Room } & Pick<Piece, "kind" | "w" | "d" | "h">;

const palette = {
  gallery: { wall: "#ded6c9", floor: "#b29675", trim: "#d2cabc", rug: "#cfc2ae" },
  loft: { wall: "#555351", floor: "#787673", trim: "#282728", rug: "#454442" },
  paris: { wall: "#ece4da", floor: "#9b7250", trim: "#f5eee4", rug: "#d9d4cc" },
  japandi: { wall: "#ece2cb", floor: "#ceb28b", trim: "#997451", rug: "#c7b598" },
};

function randomSequence(seed = 193) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function surface(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas.getContext("2d")!;
}

function texture(ctx: CanvasRenderingContext2D, repeat = 1) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.anisotropy = 4;
  return map;
}

// Stable, local material maps. Only the room selection invalidates them.
function plaster(base: string, concrete: boolean) {
  const ctx = surface(512);
  const rand = randomSequence();
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  for (const n of [16, 64, 256, 512]) {
    const layer = surface(n);
    const pixels = layer.createImageData(n, n);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = rand() * 255;
      pixels.data[i + 3] = 255;
    }
    layer.putImageData(pixels, 0, 0);
    ctx.globalAlpha = concrete ? 0.075 : 0.034;
    ctx.drawImage(layer.canvas, 0, 0, 512, 512);
  }
  ctx.globalAlpha = 1;
  if (concrete) {
    ctx.strokeStyle = "#28252570";
    ctx.strokeRect(0, 0, 512, 512);
    for (const x of [36, 476])
      for (const y of [42, 470]) {
        ctx.fillStyle = "#322f2c88";
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  return texture(ctx, concrete ? 10 : 6);
}

function floorMap(room: Room) {
  const base = palette[room].floor;
  if (room === "loft") return plaster(base, true);
  const ctx = surface(1024);
  const parquet = room === "paris";
  const length = parquet ? 256 : 512;
  const width = parquet ? 64 : 128;
  ctx.fillStyle = "#594739";
  ctx.fillRect(0, 0, 1024, 1024);
  function plank(x: number, y: number, rotated: boolean, seed: number) {
    const rand = randomSequence(seed);
    ctx.save();
    ctx.translate(x, y);
    if (rotated) ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.rect(0.65, 0.65, length - 1.3, width - 1.3);
    ctx.clip();
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, length, width);
    ctx.fillStyle = rand() > 0.45 ? "#fff6e3" : "#391a0a";
    ctx.globalAlpha = rand() * 0.18;
    ctx.fillRect(0, 0, length, width);
    const phase = rand() * 7;
    for (let i = 0; i < width * 2; i++) {
      const row = rand() * width;
      ctx.strokeStyle = rand() > 0.45 ? "#3d2815" : "#ffeccb";
      ctx.globalAlpha = 0.03 + rand() * 0.105;
      ctx.lineWidth = rand() * 1.6;
      ctx.beginPath();
      for (let j = 0; j <= length; j += 16) {
        ctx.lineTo(j, row + 2 * Math.sin(j * 0.025 + phase + row * 0.06) + rand());
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (parquet) {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * length,
          y = j * length;
        for (let k = 0; k < 4; k++) {
          const seed = i * 17407 + j * 8573 + k * 5953;
          if ((i + j) % 2) plank(x + (k + 1) * width, y, true, seed);
          else plank(x, y + k * width, false, seed);
        }
      }
  } else {
    const rand = randomSequence();
    for (let y = 0; y < 1024; y += width) {
      // Stagger the joints without a continuous seam across the repeat.
      const offset = Math.floor(rand() * length);
      plank(offset - length, y, false, y);
      plank(offset, y, false, y + 6581);
      plank(offset + length, y, false, y);
    }
  }
  return texture(ctx, 7);
}

function linenMap() {
  const c = surface(256);
  const rand = randomSequence();
  c.fillStyle = "#eceae6";
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) {
    c.fillStyle = `rgba(81, 64, 36, ${rand() * 0.26})`;
    c.fillRect(0, i, 256, 1);
    c.fillRect(i, 0, 1, 256);
  }
  return texture(c, 4);
}

function printMap() {
  const c = surface(512);
  c.fillStyle = "#ebe4d6";
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = "#d5c3a7";
  c.fillRect(52, 48, 408, 416);
  c.fillStyle = "#9e5437";
  c.beginPath();
  c.arc(337, 160, 73, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#323b32";
  c.beginPath();
  c.arc(205, 310, 153, Math.PI, 2 * Math.PI);
  c.lineTo(358, 464);
  c.lineTo(52, 464);
  c.fill();
  c.strokeStyle = "#fbecd5";
  c.lineWidth = 2;
  for (let i = 0; i < 21; i++) {
    c.beginPath();
    c.moveTo(117 + 7 * i, 464);
    c.bezierCurveTo(117 + 7 * i, 310, 257, 316 + 5 * i, 460, 243 + 7 * i);
    c.stroke();
  }
  return texture(c);
}

function fadeMap() {
  const c = surface(128);
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.48, "#ffffff91");
  g.addColorStop(1, "#ffffff00");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return texture(c);
}

function useRoomMaps(room: Room) {
  const maps = useMemo(
    () => ({
      wall: plaster(palette[room].wall, room === "loft"),
      floor: floorMap(room),
      art: room === "gallery" ? printMap() : null,
      fade: fadeMap(),
      rug: linenMap(),
    }),
    [room],
  );
  useEffect(() => () => Object.values(maps).forEach((map) => map?.dispose()), [maps]);
  return maps;
}

type Point = [number, number, number];

// Batch static props and architectural profiles by surface, not by object.
function batch() {
  const parts: THREE.BufferGeometry[] = [];
  function add(shape: THREE.BufferGeometry, color: string, at: Point) {
    const c = new THREE.Color(color);
    const n = shape.getAttribute("position").count;
    const colors = new THREE.BufferAttribute(new Float32Array(3 * n), 3);
    for (let i = 0; i < n; i++) colors.setXYZ(i, c.r, c.g, c.b);
    shape.setAttribute("color", colors);
    parts.push(shape.translate(...at));
  }
  function box(color: string, size: Point, at: Point, yaw = 0) {
    add(new THREE.BoxGeometry(...size).rotateY(yaw), color, at);
  }
  function frame(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    t: number,
    d: number,
  ) {
    for (const s of [-1, 1]) {
      box(color, [w, t, d], [x, y + (s * (h - t)) / 2, z]);
      box(color, [t, h - 2 * t, d], [x + (s * (w - t)) / 2, y, z]);
    }
  }
  return { add, box, frame, merge: () => (parts.length ? mergeGeometries(parts) : null) };
}

type Batch = ReturnType<typeof batch>;

// Olive branches in a wheel-thrown vessel. Units are metres.
function arrangement(b: Batch, color: string, at: Point, scale: number) {
  const [x, y, z] = at;
  const rand = randomSequence();
  const profile = [
    [0, 0],
    [55, 0],
    [57, 7],
    [74, 26],
    [82, 53],
    [84, 83],
    [78, 114],
    [64, 137],
    [42, 155],
    [26, 169],
    [22, 185],
    [23, 204],
    [19, 204],
    [17, 179],
    [0, 160],
  ].map(([r, h]) => new THREE.Vector2((r * scale) / 1000, (h * scale) / 1000));
  b.add(new THREE.LatheGeometry(profile, 36), color, at);
  for (let i = 0; i < 6; i++) {
    const direction = i * 2.4;
    const dx = Math.cos(direction) * (0.09 + rand() * 0.16);
    const dz = Math.sin(direction) * 0.07;
    const end = 0.34 + rand() * 0.23;
    const stem = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.165, 0),
      new THREE.Vector3(dx * 0.065, 0.236, dz * 0.1),
      new THREE.Vector3(dx * 0.41, end * 0.76, dz * 0.52),
      new THREE.Vector3(dx, end, dz),
    ]);
    const twig = new THREE.TubeGeometry(stem, 9, 0.0015, 5);
    b.add(twig.scale(scale, scale, scale), "#685033", at);
    for (let j = 0; j < 11; j++) {
      const p = stem.getPoint(0.44 + j * 0.055).multiplyScalar(scale);
      const leaf = new THREE.SphereGeometry(1, 7, 4)
        .scale(0.009 * scale, (0.019 + rand() * 0.013) * scale, 0.002 * scale)
        .rotateZ((j % 2 ? 1 : -1) * (0.5 + rand() * 0.95))
        .rotateY(rand() * Math.PI);
      const offset = new THREE.Vector3().fromBufferAttribute(leaf.getAttribute("position"), 0);
      b.add(leaf, ["#687244", "#424d2d", "#8d945c", "#4b5a3a"][j % 4], [
        x + p.x + offset.x,
        y + p.y + offset.y,
        z + p.z + offset.z,
      ]);
    }
  }
}

function books(b: Batch, x: number, h: number, z: number) {
  for (const [i, color] of ["#4c443c", "#a76d49", "#d7c6a9"].entries()) {
    const yaw = [-0.08, 0.04, 0.22][i];
    const y = h + i * 0.029;
    const w = 0.232 - i * 0.015;
    b.box("#e2d9c6", [w - 0.006, 0.025, 0.157], [x, y + 0.0145, z], yaw);
    for (const edge of [0.001, 0.028]) {
      b.box(color, [w, 0.002, 0.166], [x, y + edge, z], yaw);
    }
    b.box(
      color,
      [w, 0.025, 0.004],
      [x + 0.081 * Math.sin(yaw), y + 0.0145, z + 0.081 * Math.cos(yaw)],
      yaw,
    );
  }
}

function kitchenShelf(b: Batch, wallZ: number, w: number, color: string) {
  const y = 1.43;
  const z = wallZ + 0.125;
  b.box(color, [w * 0.86, 0.041, 0.25], [0, y - 0.0205, z]);
  for (let i = 0; i < 4; i++) {
    const rim = [
      [0, 0],
      [0.058, 0],
      [0.064, 0.012],
      [0.109, 0.021],
      [0.109, 0.024],
      [0.072, 0.019],
      [0, 0.019],
    ].map(([r, h]) => new THREE.Vector2(r, h));
    b.add(new THREE.LatheGeometry(rim, 32), "#e8d9bd", [-w * 0.23, y + 0.019 * i, z]);
  }
  for (let i = 0; i < 3; i++) {
    const h = 0.19 - i * 0.035;
    const x = w * 0.05 + 0.116 * i;
    b.add(new THREE.CylinderGeometry(0.048, 0.048, h, 28), "#c9bea6", [x, y + h / 2, z]);
    b.add(new THREE.CylinderGeometry(0.049, 0.049, 0.018, 28), "#745331", [x, y + h + 0.009, z]);
  }
}

function interior({ room, w, d, h, kind }: RoomProps) {
  const walls = batch(),
    decor = batch(),
    metal = batch();
  const trim = palette[room].trim;
  const z = -d / 2 - 0.045;
  const topFree = !["wardrobe", "vanity", "kitchen"].includes(kind);
  const bay = w + 0.27;
  const artWidth = THREE.MathUtils.clamp(w * 0.58, 0.48, 0.91);
  const artX = topFree ? -0.15 * w : w / 2 + artWidth / 2 + 0.14;
  const artY = topFree ? h + 0.15 + artWidth * 0.6 : 1.42;
  walls.box(trim, [14, 0.092, 0.012], [0, 0.046, z + 0.006]);

  if (room === "gallery") {
    decor.frame("#725639", artX, artY, z + 0.016, artWidth, artWidth * 1.2, 0.013, 0.032);
    decor.box(
      "#352921",
      [artWidth - 0.026, artWidth * 1.2 - 0.026, 0.016],
      [artX, artY, z + 0.012],
    );
  } else if (room === "loft") {
    const dark = "#282827";
    for (const sign of [-1, 1]) {
      const railX = (sign * bay) / 2;
      walls.box(dark, [0.066, 4, 0.036], [railX, 2, z + 0.018]);
      metal.box("#9e7447", [0.009, 4, 0.009], [railX, 2, z + 0.04]);
      for (let i = 1; i <= 20; i++) {
        const x = railX + sign * i * 0.06;
        walls.box(dark, [0.054, 4, 0.018], [x, 2, z + 0.009]);
      }
    }
  } else if (room === "paris") {
    for (let i = -3; i <= 3; i++) {
      const width = i === 0 ? bay : 0.76;
      const x = i === 0 ? 0 : Math.sign(i) * (bay / 2 + (Math.abs(i) - 0.5) * width);
      walls.frame(trim, x, 1.538, z + 0.011, width - 0.073, 2.74, 0.028, 0.022);
      walls.frame(trim, x, 1.538, z + 0.008, width - 0.155, 2.658, 0.011, 0.016);
    }
    const brass = "#c39a5c";
    for (const side of [-1, 1]) {
      const x = side * (bay / 2 + 0.15);
      const y = topFree ? h + 0.34 : 1.5;
      metal.add(new THREE.CylinderGeometry(0.054, 0.054, 0.03, 32).rotateX(Math.PI / 2), brass, [
        x,
        y - 0.104,
        z + 0.016,
      ]);
      metal.box(brass, [0.015, 0.015, 0.12], [x, y - 0.104, z + 0.084]);
      metal.add(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 16), brass, [x, y - 0.16, z + 0.14]);
      metal.add(new THREE.CylinderGeometry(0.045, 0.034, 0.021, 24), brass, [
        x,
        y - 0.067,
        z + 0.14,
      ]);
    }
  } else {
    // Paper screen on one side, a deep ribbed oak return on the other.
    const screenX = -w * (topFree ? 0.27 : 0.51);
    for (let i = 0; i < 27; i++) {
      walls.box(trim, [0.019, 3.64, 0.022], [screenX - i * 0.21, 1.91, z + 0.011]);
    }
    for (let i = 1; i <= 11; i++) {
      walls.box(trim, [5.47, 0.014, 0.012], [screenX - 2.73, 0.09 + i * 0.29, z + 0.024]);
    }
    const slatsX = w * (topFree ? 0.34 : 0.51);
    walls.box("#614933", [2.4, 3.6, 0.006], [slatsX + 1.2, 1.89, z + 0.003]);
    for (let i = 0; i < 60; i++) {
      walls.box(
        i % 3 === 0 ? "#b48861" : "#c0966d",
        [0.029, 3.6, 0.023],
        [slatsX + 0.015 + i * 0.04, 1.89, z + 0.018],
      );
    }
  }

  if (kind === "kitchen") kitchenShelf(decor, z, w, room === "loft" ? "#332f2c" : "#906d49");
  const vaseColor = { gallery: "#a4937d", paris: "#d8d1c5", japandi: "#4b4338", loft: "#998371" }[
    room
  ];
  if (topFree) {
    arrangement(decor, vaseColor, [w * 0.26, h, -d * 0.075], Math.min(1.13, 0.63 + w * 0.36));
    if (w >= 0.58) books(decor, -w * 0.25, h, d * 0.054);
  } else if (kind === "wardrobe" || kind === "vanity") {
    arrangement(decor, vaseColor, [-w / 2 - 0.355, 0, -0.032], 1.97);
  }
  return {
    wall: walls.merge()!,
    decor: decor.merge(),
    metal: metal.merge(),
    artX,
    artY,
    artWidth,
    lampX: bay / 2 + 0.15,
    lampY: topFree ? h + 0.34 : 1.5,
  };
}

export function StudioRoom({ room, w, d, h, kind }: RoomProps) {
  const maps = useRoomMaps(room);
  const parts = useMemo(() => interior({ room, w, d, h, kind }), [room, w, d, h, kind]);
  useEffect(
    () => () => {
      parts.wall.dispose();
      parts.decor?.dispose();
      parts.metal?.dispose();
    },
    [parts],
  );
  const z = -d / 2 - 0.045;
  const flat = -Math.PI / 2;
  return (
    <group>
      <mesh position={[0, 0, z]} receiveShadow>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial map={maps.wall} roughness={0.91} />
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[flat, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial map={maps.floor} roughness={room === "loft" ? 0.76 : 0.56} />
      </mesh>
      <mesh position={[0, 0.0007, 0]} rotation={[flat, 0, 0]}>
        <planeGeometry args={[w * 1.65 + 0.12, d * 1.72]} />
        <meshBasicMaterial
          map={maps.fade}
          transparent
          opacity={0.54}
          color="#201911"
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, h * 0.45, z + 0.001]}>
        <planeGeometry args={[w * 1.6 + 0.18, h * 1.52]} />
        <meshBasicMaterial
          map={maps.fade}
          transparent
          opacity={0.34}
          color="#201911"
          depthWrite={false}
        />
      </mesh>
      {kind !== "kitchen" && kind !== "vanity" && (
        <group position={[0, 0.005, d / 2 + 0.94]}>
          <mesh receiveShadow>
            <boxGeometry args={[w + 0.82, 0.01, 1.43]} />
            <meshStandardMaterial map={maps.rug} color={palette[room].rug} roughness={1} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[s * (w / 2 + 0.32), 0.0055, 0]}
              rotation={[flat, 0, 0]}
              receiveShadow
            >
              <planeGeometry args={[0.024, 1.43]} />
              <meshStandardMaterial color={palette[room].trim} roughness={1} />
            </mesh>
          ))}
        </group>
      )}
      <mesh geometry={parts.wall} receiveShadow castShadow>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </mesh>
      {parts.decor && (
        <mesh geometry={parts.decor} receiveShadow castShadow>
          <meshStandardMaterial vertexColors roughness={0.67} />
        </mesh>
      )}
      {parts.metal && (
        <mesh geometry={parts.metal} receiveShadow castShadow>
          <meshStandardMaterial vertexColors metalness={0.83} roughness={0.32} />
        </mesh>
      )}
      {maps.art && (
        <mesh position={[parts.artX, parts.artY, z + 0.021]} receiveShadow>
          <planeGeometry args={[parts.artWidth - 0.03, parts.artWidth * 1.2 - 0.03]} />
          <meshStandardMaterial map={maps.art} roughness={0.9} />
        </mesh>
      )}
      {room === "paris" &&
        [-1, 1].map((s) => (
          <group key={s} position={[parts.lampX * s, parts.lampY, z]}>
            <mesh position={[0, 0, 0.14]}>
              <sphereGeometry args={[0.073, 28, 16]} />
              <meshStandardMaterial color="#fff4e2" emissive="#ffdaa3" emissiveIntensity={2.2} />
            </mesh>
            <mesh position={[0, 0, 0.001]}>
              <planeGeometry args={[0.69, 0.8]} />
              <meshBasicMaterial
                map={maps.fade}
                color="#ffd19e"
                blending={THREE.AdditiveBlending}
                transparent
                depthWrite={false}
                opacity={0.42}
              />
            </mesh>
          </group>
        ))}
    </group>
  );
}
