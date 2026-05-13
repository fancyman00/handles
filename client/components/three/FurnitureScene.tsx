"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  OrbitControls,
  PresentationControls,
} from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Finish, HandleShape } from "@/lib/handles";
import { HandleGeometry } from "./HandleGeometry";

type Props = {
  cabinet: "drawer" | "double-door" | "wardrobe";
  woodColor: string;
  shape: HandleShape;
  finish: Finish;
  background?: "studio" | "apartment" | "workshop";
};

export function FurnitureScene({
  cabinet,
  woodColor,
  shape,
  finish,
  background = "studio",
}: Props) {
  const [bgColor, setBgColor] = useState("#0e1012");
  const [fogColor, setFogColor] = useState("#0e1012");
  const [floorColor, setFloorColor] = useState("#16191c");

  useEffect(() => {
    const root = document.documentElement;
    const styles = getComputedStyle(root);
    const read = (name: string, fallback: string) =>
      (styles.getPropertyValue(name).trim() || fallback).toString();

    // Use site color tokens so the 3D scene matches light/dark themes.
    const c1 = read("--color-ink", "#0e1012");
    const c2 = read("--color-ink-2", "#16191c");
    const c3 = read("--color-ink-3", "#242a30");

    const bg =
      background === "studio" ? c1 : background === "apartment" ? c2 : c3;

    setBgColor(bg);
    setFogColor(c1);
    // Slightly deeper tone for the floor so objects “sit” on something.
    setFloorColor(background === "apartment" ? c3 : c2);
  }, [background]);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [2.2, 1.4, 3], fov: 40 }}
      gl={{ antialias: true, alpha: false }}
    >
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[fogColor, 8, 18]} />

      <ambientLight intensity={0.25} />
      <directionalLight
        position={[5, 7, 3]}
        intensity={1.2}
        color="#fff3d0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[-4, 3, -3]} intensity={0.5} color="#8aa4c0" />
      <spotLight
        position={[0, 4, 4]}
        angle={0.4}
        penumbra={0.8}
        intensity={1.5}
        color="#ffd68a"
        castShadow
      />

      <Suspense fallback={null}>
        <PresentationControls
          global
          cursor
          polar={[-0.3, 0.5]}
          azimuth={[-0.8, 0.8]}
          snap
        >
          <FloorAndRoom background={background} floorColor={floorColor} />
          <Cabinet
            kind={cabinet}
            woodColor={woodColor}
            shape={shape}
            finish={finish}
          />
        </PresentationControls>

        <ContactShadows
          position={[0, -1.0, 0]}
          opacity={0.7}
          scale={10}
          blur={2.4}
          far={4}
          color="#000"
        />

        <Environment
          preset={
            background === "apartment"
              ? "apartment"
              : background === "workshop"
                ? "warehouse"
                : "city"
          }
          environmentIntensity={0.7}
        />
      </Suspense>

      <OrbitControls
        enablePan={false}
        enableZoom
        minDistance={2.4}
        maxDistance={5.5}
        minPolarAngle={Math.PI / 3.4}
        maxPolarAngle={Math.PI / 2}
      />
    </Canvas>
  );
}

/* ------------------------------ Cabinet ------------------------------ */

function Cabinet({
  kind,
  woodColor,
  shape,
  finish,
}: {
  kind: Props["cabinet"];
  woodColor: string;
  shape: HandleShape;
  finish: Finish;
}) {
  const dims = useMemo(() => {
    switch (kind) {
      case "drawer":
        return { w: 2.2, h: 0.8, d: 0.7, doors: 1, vertical: false };
      case "double-door":
        return { w: 2.4, h: 2.2, d: 0.8, doors: 2, vertical: false };
      case "wardrobe":
        return { w: 2.0, h: 3.2, d: 0.8, doors: 2, vertical: true };
    }
  }, [kind]);

  const woodMat = useMemo(() => {
    const tex = makeWoodTexture(woodColor);
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(woodColor),
      roughness: 0.7,
      metalness: 0.0,
      clearcoat: 0.08,
      map: tex,
    });
  }, [woodColor]);

  const trimMat = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(woodColor),
      roughness: 0.85,
      metalness: 0.0,
    });
  }, [woodColor]);

  // position handles
  const handles = useMemo(() => {
    const items: { pos: [number, number, number]; rot: [number, number, number] }[] = [];
    if (kind === "drawer") {
      items.push({ pos: [0, 0, dims.d / 2 + 0.04], rot: [0, 0, 0] });
    } else if (kind === "double-door") {
      const x = dims.w / 4 - 0.05;
      items.push({ pos: [-x, 0, dims.d / 2 + 0.04], rot: [0, 0, 0] });
      items.push({ pos: [x, 0, dims.d / 2 + 0.04], rot: [0, 0, 0] });
    } else {
      const x = dims.w / 4 - 0.05;
      // vertical long pulls
      items.push({
        pos: [-x + dims.w / 4 - 0.3, -0.2, dims.d / 2 + 0.04],
        rot: [0, 0, Math.PI / 2],
      });
      items.push({
        pos: [x - dims.w / 4 + 0.3, -0.2, dims.d / 2 + 0.04],
        rot: [0, 0, Math.PI / 2],
      });
    }
    return items;
  }, [kind, dims]);

  return (
    <group position={[0, -0.2, 0]}>
      {/* Body */}
      <mesh castShadow receiveShadow position={[0, dims.h / 2 - 1, -0.05]}>
        <boxGeometry args={[dims.w + 0.04, dims.h, dims.d - 0.1]} />
        <primitive object={trimMat} attach="material" />
      </mesh>

      {/* Doors / drawer */}
      {kind === "double-door" &&
        [-1, 1].map((side, i) => (
          <Door
            key={i}
            position={[
              (side * dims.w) / 4,
              dims.h / 2 - 1,
              dims.d / 2 - 0.01,
            ]}
            size={[dims.w / 2 - 0.03, dims.h - 0.04, 0.04]}
            material={woodMat}
          />
        ))}

      {kind === "drawer" && (
        <Door
          position={[0, dims.h / 2 - 1, dims.d / 2 - 0.01]}
          size={[dims.w - 0.04, dims.h - 0.04, 0.04]}
          material={woodMat}
        />
      )}

      {kind === "wardrobe" &&
        [-1, 1].map((side, i) => (
          <Door
            key={i}
            position={[
              (side * dims.w) / 4,
              dims.h / 2 - 1,
              dims.d / 2 - 0.01,
            ]}
            size={[dims.w / 2 - 0.03, dims.h - 0.04, 0.04]}
            material={woodMat}
          />
        ))}

      {/* Floor plinth */}
      <mesh castShadow receiveShadow position={[0, -1 + 0.06, 0]}>
        <boxGeometry args={[dims.w - 0.1, 0.12, dims.d - 0.1]} />
        <primitive object={trimMat} attach="material" />
      </mesh>

      {/* Handles */}
      {handles.map((h, i) => (
        <FittedHandle
          key={`${shape}-${finish.id}-${i}`}
          position={h.pos}
          rotation={h.rot}
          shape={shape}
          finish={finish}
          scale={cabinetScaleForShape(kind, shape)}
        />
      ))}

      {/* tiny maker's plate */}
      <group position={[dims.w / 2 - 0.35, -0.95, dims.d / 2 - 0.01]}>
        <mesh>
          <planeGeometry args={[0.24, 0.06]} />
          <meshStandardMaterial
            color={finish.hex}
            metalness={finish.metalness}
            roughness={finish.roughness + 0.2}
          />
        </mesh>
      </group>
    </group>
  );
}

function cabinetScaleForShape(
  kind: Props["cabinet"],
  shape: HandleShape
): number {
  // Architectural bar should look long on doors/wardrobes, small on drawers
  const big = shape === "architectural-bar";
  if (kind === "drawer") return big ? 0.7 : 0.55;
  if (kind === "wardrobe") return big ? 0.9 : 0.7;
  return big ? 0.7 : 0.6;
}

function Door({
  position,
  size,
  material,
}: {
  position: [number, number, number];
  size: [number, number, number];
  material: THREE.Material;
}) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={size} />
        <primitive object={material} attach="material" />
      </mesh>
      {/* inset shaker frame */}
      <mesh position={[0, 0, size[2] / 2 + 0.002]}>
        <planeGeometry args={[size[0] - 0.12, size[1] - 0.12]} />
        <meshStandardMaterial color="#000" opacity={0.25} transparent />
      </mesh>
    </group>
  );
}

function FittedHandle({
  position,
  rotation,
  shape,
  finish,
  scale,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  shape: HandleShape;
  finish: Finish;
  scale: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const [pulse, setPulse] = useState(false);

  useFrame((_, delta) => {
    if (!ref.current) return;
    if (pulse) {
      ref.current.scale.setScalar(
        THREE.MathUtils.lerp(ref.current.scale.x, scale * 1.15, 0.15)
      );
    } else {
      ref.current.scale.setScalar(
        THREE.MathUtils.lerp(ref.current.scale.x, scale, 0.15)
      );
    }
  });

  return (
    <group
      ref={ref}
      position={position}
      rotation={rotation}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setPulse((p) => !p);
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <HandleGeometry shape={shape} finish={finish} scale={scale} />
    </group>
  );
}

/* ------------------------------ Floor / Room ------------------------------ */

function FloorAndRoom({
  background,
  floorColor,
}: {
  background: "studio" | "apartment" | "workshop";
  floorColor: string;
}) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial
          color={floorColor}
          roughness={0.9}
          metalness={0.0}
        />
      </mesh>
      {/* subtle back wall */}
      <mesh position={[0, 1.2, -1.5]} receiveShadow>
        <planeGeometry args={[30, 10]} />
        <meshStandardMaterial color={shift(floorColor, -10)} roughness={1} />
      </mesh>
    </group>
  );
}

/* ------------------------------ Textures ------------------------------ */

function makeWoodTexture(color: string): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  const base = color;
  const dark = shift(color, -26);
  const light = shift(color, 20);

  // Vertical gradient background
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Vertical grain lines
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 512;
    const alpha = 0.04 + Math.random() * 0.1;
    ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
    ctx.lineWidth = 0.5 + Math.random() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    // wavy curve
    for (let y = 0; y < 512; y += 16) {
      ctx.lineTo(x + Math.sin(y * 0.02 + i) * 2, y);
    }
    ctx.stroke();
  }

  // Knots
  for (let i = 0; i < 4; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 5 + Math.random() * 15;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, shift(base, -40));
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function shift(hex: string, amt: number) {
  const n = hex.replace("#", "");
  const r = clamp(parseInt(n.slice(0, 2), 16) + amt);
  const g = clamp(parseInt(n.slice(2, 4), 16) + amt);
  const b = clamp(parseInt(n.slice(4, 6), 16) + amt);
  return `#${r.toString(16).padStart(2, "0")}${g
    .toString(16)
    .padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}
function clamp(v: number) {
  return Math.max(0, Math.min(255, v));
}
