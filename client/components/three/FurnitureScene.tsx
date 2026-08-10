"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  OrbitControls,
  RoundedBox,
} from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Finish, HandleShape } from "@/lib/handles";
import { HandleGeometry } from "./HandleGeometry";
import { SceneEnvironment } from "./SceneEnvironment";
import { UploadedHandleModel } from "./UploadedHandleModel";

type Props = {
  cabinet: "drawer" | "double-door" | "wardrobe";
  woodColor: string;
  shape: HandleShape;
  finish: Finish;
  background?: "studio" | "apartment" | "workshop";
  modelUrl?: string | null;
  textureUrl?: string | null;
  resetKey?: number;
  handleLengthMm?: number;
};

export function FurnitureScene({
  cabinet,
  woodColor,
  shape,
  finish,
  background = "studio",
  modelUrl,
  textureUrl,
  resetKey = 0,
  handleLengthMm = 128,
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
      camera={{ position: [2.8, 1.45, 4.2], fov: 38 }}
      gl={{ antialias: true, alpha: false }}
    >
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[fogColor, 8, 18]} />

      <ambientLight intensity={0.7} />
      <directionalLight
        position={[4, 6, 6]}
        intensity={1.8}
        color="#fff3d0"
        castShadow
        shadow-bias={-0.0002}
        shadow-normalBias={0.04}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[-4, 3, 4]} intensity={0.9} color="#a9c6df" />
      <spotLight
        position={[0, 3.5, 5]}
        angle={0.62}
        penumbra={0.65}
        intensity={2.8}
        color="#ffd68a"
        castShadow
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
      />

      <Suspense fallback={null}>
        <FloorAndRoom background={background} floorColor={floorColor} />
        <Cabinet
          kind={cabinet}
          woodColor={woodColor}
          shape={shape}
          finish={finish}
          modelUrl={modelUrl}
          textureUrl={textureUrl}
          handleLengthMm={handleLengthMm}
        />

        <ContactShadows
          position={[0, -0.995, 0]}
          opacity={0.5}
          scale={10}
          blur={2.4}
          far={4}
          color="#000"
        />

        <SceneEnvironment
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

      <CameraRig cabinet={cabinet} resetKey={resetKey} />
      <OrbitControls
        key={resetKey}
        makeDefault
        enablePan={false}
        enableZoom
        enableDamping
        dampingFactor={0.075}
        rotateSpeed={0.55}
        zoomSpeed={0.7}
        minDistance={2.3}
        maxDistance={6}
        minAzimuthAngle={-Math.PI / 3}
        maxAzimuthAngle={Math.PI / 3}
        minPolarAngle={Math.PI / 3.6}
        maxPolarAngle={Math.PI / 2.05}
        target={[0, cabinet === "wardrobe" ? 0.25 : -0.2, 0]}
      />
    </Canvas>
  );
}

function CameraRig({
  cabinet,
  resetKey,
}: {
  cabinet: Props["cabinet"];
  resetKey: number;
}) {
  const { camera } = useThree();

  useEffect(() => {
    const position: [number, number, number] =
      cabinet === "wardrobe" ? [3.25, 1.65, 4.8] : cabinet === "drawer" ? [2.5, 0.8, 3.6] : [2.8, 1.45, 4.2];
    camera.position.set(...position);
    camera.lookAt(0, cabinet === "wardrobe" ? 0.25 : -0.2, 0);
    camera.updateProjectionMatrix();
  }, [camera, cabinet, resetKey]);

  return null;
}

/* ------------------------------ Cabinet ------------------------------ */

function Cabinet({
  kind,
  woodColor,
  shape,
  finish,
  modelUrl,
  textureUrl,
  handleLengthMm,
}: {
  kind: Props["cabinet"];
  woodColor: string;
  shape: HandleShape;
  finish: Finish;
  modelUrl?: string | null;
  textureUrl?: string | null;
  handleLengthMm: number;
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

  useEffect(() => {
    return () => {
      woodMat.map?.dispose();
      woodMat.dispose();
      trimMat.dispose();
    };
  }, [woodMat, trimMat]);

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

  const fittedHandleSize = handleWorldSize(kind, handleLengthMm);

  return (
    <group>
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

      {/* A thin shadow gap makes the cabinet read as a constructed object. */}
      <mesh position={[0, dims.h - 1.015, dims.d / 2 - 0.01]}>
        <boxGeometry args={[dims.w, 0.018, 0.018]} />
        <meshStandardMaterial color="#090a0b" roughness={1} />
      </mesh>

      {kind === "drawer" && (
        <RoundedBox
          args={[dims.w + 0.18, 0.12, dims.d + 0.14]}
          radius={0.025}
          smoothness={3}
          position={[0, dims.h - 0.94, -0.02]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial color="#b9b2a4" roughness={0.58} clearcoat={0.08} />
        </RoundedBox>
      )}

      {/* Handles */}
      {handles.map((h, i) => (
        <FittedHandle
          key={`${shape}-${finish.id}-${i}`}
          position={h.pos}
          rotation={h.rot}
          shape={shape}
          finish={finish}
          modelUrl={modelUrl}
          textureUrl={textureUrl}
          size={fittedHandleSize}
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

function handleWorldSize(
  kind: Props["cabinet"],
  lengthMm: number
): number {
  // Scene widths represent the real cabinet widths described in the UI.
  const cabinetWidthMm = kind === "double-door" ? 900 : 600;
  const cabinetWidthWorld = kind === "drawer" ? 2.2 : kind === "wardrobe" ? 2 : 2.4;
  return THREE.MathUtils.clamp(
    (Math.max(24, lengthMm) / cabinetWidthMm) * cabinetWidthWorld,
    0.1,
    kind === "wardrobe" ? 0.82 : 0.64
  );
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
      <ShakerFrame size={size} material={material} />
    </group>
  );
}

function ShakerFrame({
  size,
  material,
}: {
  size: [number, number, number];
  material: THREE.Material;
}) {
  const rail = Math.min(0.105, size[0] * 0.12, size[1] * 0.16);
  const z = size[2] / 2 + 0.018;

  return (
    <group>
      <mesh position={[0, 0, z - 0.006]} receiveShadow>
        <planeGeometry args={[Math.max(0.05, size[0] - rail * 2), Math.max(0.05, size[1] - rail * 2)]} />
        <meshStandardMaterial color="#08090a" opacity={0.13} transparent roughness={1} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={`v-${side}`} position={[side * (size[0] / 2 - rail / 2), 0, z]} castShadow>
          <boxGeometry args={[rail, Math.max(0.04, size[1] - 0.03), 0.035]} />
          <primitive object={material} attach="material" />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`h-${side}`} position={[0, side * (size[1] / 2 - rail / 2), z]} castShadow>
          <boxGeometry args={[Math.max(0.04, size[0] - rail * 2), rail, 0.035]} />
          <primitive object={material} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

function FittedHandle({
  position,
  rotation,
  shape,
  finish,
  size,
  modelUrl,
  textureUrl,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  shape: HandleShape;
  finish: Finish;
  size: number;
  modelUrl?: string | null;
  textureUrl?: string | null;
}) {
  const ref = useRef<THREE.Group>(null);
  const [pulse, setPulse] = useState(false);

  useFrame((_, delta) => {
    if (!ref.current) return;
    if (pulse) {
      ref.current.scale.setScalar(THREE.MathUtils.lerp(ref.current.scale.x, 1.08, 0.15));
    } else {
      ref.current.scale.setScalar(THREE.MathUtils.lerp(ref.current.scale.x, 1, 0.15));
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
      {modelUrl ? (
        <UploadedHandleModel
          url={modelUrl}
          finish={finish}
          textureUrl={textureUrl}
          size={size}
        />
      ) : (
        <HandleGeometry
          shape={shape}
          finish={finish}
          textureUrl={textureUrl}
          scale={size / baseShapeLength(shape)}
        />
      )}
    </group>
  );
}

function baseShapeLength(shape: HandleShape) {
  switch (shape) {
    case "architectural-bar":
      return 2.96;
    case "arc-bow":
      return 2.56;
    case "knurled-cylinder":
    case "ribbed-finger-pull":
      return 1.8;
    case "sphere-knob":
    case "teardrop-pull":
      return 1.2;
    case "carved-nub":
      return 0.9;
  }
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.015, 0]} receiveShadow>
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
      {background === "studio" && <StudioSet floorColor={floorColor} />}
      {background === "apartment" && <ApartmentSet floorColor={floorColor} />}
      {background === "workshop" && <WorkshopSet floorColor={floorColor} />}
    </group>
  );
}

function StudioSet({ floorColor }: { floorColor: string }) {
  return (
    <group>
      <RoundedBox args={[1.25, 0.08, 0.7]} radius={0.03} smoothness={3} position={[-2.25, -0.95, -0.15]} receiveShadow>
        <meshStandardMaterial color={shift(floorColor, 10)} roughness={0.92} />
      </RoundedBox>
      <mesh position={[-2.25, -0.3, -1.43]}>
        <circleGeometry args={[0.46, 64]} />
        <meshStandardMaterial color={shift(floorColor, 18)} roughness={0.95} />
      </mesh>
    </group>
  );
}

function ApartmentSet({ floorColor }: { floorColor: string }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, -0.08]} position={[0.25, -0.985, 0.1]} receiveShadow>
        <planeGeometry args={[4.8, 3.8]} />
        <meshStandardMaterial color="#817565" roughness={1} />
      </mesh>
      <group position={[-2.15, -0.42, -0.55]}>
        <mesh castShadow position={[0, 0.28, 0]}>
          <cylinderGeometry args={[0.38, 0.44, 0.1, 40]} />
          <meshStandardMaterial color="#5a4432" roughness={0.65} />
        </mesh>
        <mesh castShadow position={[0, -0.12, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.75, 16]} />
          <meshStandardMaterial color="#252220" metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.85, 0]}>
          <coneGeometry args={[0.28, 0.42, 40, 1, true]} />
          <meshStandardMaterial color="#c8b99e" side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
        <pointLight position={[0, 0.78, 0]} color="#ffd39a" intensity={1.4} distance={3.5} />
      </group>
      <mesh position={[1.85, 1.35, -1.46]}>
        <boxGeometry args={[0.95, 1.15, 0.035]} />
        <meshStandardMaterial color="#292623" roughness={0.7} />
      </mesh>
      <mesh position={[1.85, 1.35, -1.435]}>
        <planeGeometry args={[0.78, 0.98]} />
        <meshStandardMaterial color={shift(floorColor, 26)} roughness={1} />
      </mesh>
    </group>
  );
}

function WorkshopSet({ floorColor: _floorColor }: { floorColor: string }) {
  return (
    <group>
      <group position={[-2.35, -0.05, -0.7]}>
        {[0, 0.62, 1.24].map((y) => (
          <mesh key={y} position={[0, y, 0]} castShadow>
            <boxGeometry args={[1.15, 0.055, 0.48]} />
            <meshStandardMaterial color="#262a2c" metalness={0.65} roughness={0.45} />
          </mesh>
        ))}
        {[-0.52, 0.52].map((x) => (
          <mesh key={x} position={[x, 0.58, 0]} castShadow>
            <boxGeometry args={[0.05, 1.7, 0.05]} />
            <meshStandardMaterial color="#1a1c1d" metalness={0.75} roughness={0.4} />
          </mesh>
        ))}
        <RoundedBox args={[0.54, 0.32, 0.38]} radius={0.025} smoothness={2} position={[-0.24, 0.78, 0]} castShadow>
          <meshStandardMaterial color="#6c5030" roughness={0.85} />
        </RoundedBox>
      </group>
      <mesh position={[1.9, 1.35, -1.45]}>
        <planeGeometry args={[1.3, 1.5]} />
        <meshStandardMaterial color="#34383a" roughness={0.8} />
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
  const random = seededRandom(parseInt(color.replace("#", ""), 16) || 1);
  for (let i = 0; i < 140; i++) {
    const x = random() * 512;
    const alpha = 0.04 + random() * 0.1;
    ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
    ctx.lineWidth = 0.5 + random() * 1.5;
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
    const x = random() * 512;
    const y = random() * 512;
    const r = 5 + random() * 15;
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

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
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
