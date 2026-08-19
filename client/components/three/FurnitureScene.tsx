"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  AdaptiveDpr,
  ContactShadows,
  OrbitControls,
  RoundedBox,
  SoftShadows,
} from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Finish, HandleShape } from "@/lib/handles";
import { HandleGeometry } from "./HandleGeometry";
import { SceneEnvironment } from "./SceneEnvironment";
import { UploadedHandleModel } from "./UploadedHandleModel";
import {
  EDGE_PULL_HEIGHT_MM,
  defaultEdgePullModelUrl,
  sectionWidthMmForShape,
} from "@/lib/handle-spec";
import {
  DEFAULT_HANDLE_MOUNT_DEBUG,
  degToRad,
  type HandleMountDebug,
  type HandlePoseDebug,
} from "@/lib/handle-mount-debug";

/** World units are metres so lights, shadows and handles stay 1:1. */
const MM = 0.001;
const FLOOR_Y = 0;
const DOOR_T = 18 * MM;
const REVEAL = 2.4 * MM;
const OVERHANG = 1.6 * MM;

type CabinetKind = "drawer" | "double-door" | "wardrobe";
type WoodId = "walnut" | "oak" | "ash" | "ebony";

type Props = {
  cabinet: CabinetKind;
  woodColor: string;
  woodId?: string;
  shape: HandleShape;
  finish: Finish;
  background?: "studio" | "apartment" | "workshop";
  modelUrl?: string | null;
  textureUrl?: string | null;
  resetKey?: number;
  handleLengthMm?: number;
  mountDebug?: HandleMountDebug;
};

const SPECS = {
  drawer: {
    w: 600 * MM,
    d: 560 * MM,
    plinthH: 100 * MM,
    plinthInset: 48 * MM,
    topT: 36 * MM,
    topOverhang: 18 * MM,
    carcassH: 734 * MM,
    drawerFrontMm: 140,
  },
  "double-door": {
    w: 900 * MM,
    d: 420 * MM,
    legH: 130 * MM,
    topT: 22 * MM,
    topOverhang: 14 * MM,
    carcassH: 748 * MM,
    doorH: 720 * MM,
  },
  wardrobe: {
    w: 900 * MM,
    d: 580 * MM,
    plinthH: 80 * MM,
    plinthInset: 52 * MM,
    corniceH: 42 * MM,
    carcassH: 2100 * MM,
  },
} as const;

export function FurnitureScene({
  cabinet,
  woodColor,
  woodId,
  shape,
  finish,
  background = "studio",
  modelUrl,
  textureUrl,
  resetKey = 0,
  handleLengthMm = 196,
  mountDebug = DEFAULT_HANDLE_MOUNT_DEBUG,
}: Props) {
  const [floorColor, setFloorColor] = useState("#2c2a28");

  useEffect(() => {
    setFloorColor(background === "workshop" ? "#2a2c2e" : "#2c2a28");
  }, [background]);

  const lookAtY =
    cabinet === "wardrobe" ? 1.08 : cabinet === "drawer" ? 0.52 : 0.48;

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{
        position: cameraPos(cabinet),
        fov: cabinet === "wardrobe" ? 32 : 35,
        near: 0.05,
        far: 24,
      }}
      gl={{
        antialias: true,
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 0.92,
      }}
    >
      <color attach="background" args={["#1c1e20"]} />
      <SoftShadows size={18} samples={12} focus={0.65} />

      <SceneLights background={background} />

      <Suspense fallback={null}>
        <FloorAndRoom background={background} floorColor={floorColor} />
        <Cabinet
          kind={cabinet}
          woodColor={woodColor}
          woodId={woodId}
          shape={shape}
          finish={finish}
          modelUrl={modelUrl}
          textureUrl={textureUrl}
          handleLengthMm={handleLengthMm}
          mountDebug={mountDebug}
        />

        <ContactShadows
          position={[0, FLOOR_Y + 0.001, 0]}
          opacity={0.4}
          scale={6}
          blur={2.6}
          far={2.8}
          color="#000"
        />

        <SceneEnvironment
          preset={
            background === "workshop"
              ? "warehouse"
              : "apartment"
          }
          background
          blur={background === "studio" ? 0.72 : 0.55}
          environmentIntensity={
            background === "studio" ? 0.42 : background === "apartment" ? 0.5 : 0.36
          }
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
        minDistance={cabinet === "wardrobe" ? 2.1 : 1.15}
        maxDistance={cabinet === "wardrobe" ? 5.2 : 3.4}
        minAzimuthAngle={-Math.PI / 3}
        maxAzimuthAngle={Math.PI / 3}
        minPolarAngle={Math.PI / 3.8}
        maxPolarAngle={Math.PI / 2.08}
        target={[0, lookAtY, 0]}
      />
      <AdaptiveDpr pixelated />
    </Canvas>
  );
}

function cameraPos(cabinet: CabinetKind): [number, number, number] {
  if (cabinet === "wardrobe") return [1.85, 1.28, 3.05];
  if (cabinet === "drawer") return [1.05, 0.62, 1.55];
  return [1.22, 0.68, 1.78];
}

function SceneLights({
  background,
}: {
  background: "studio" | "apartment" | "workshop";
}) {
  const key =
    background === "apartment"
      ? { pos: [-2.4, 2.6, 1.8] as const, color: "#ffe6c4", intensity: 1.15 }
      : background === "workshop"
        ? { pos: [1.2, 3.4, 1.1] as const, color: "#f2f0e8", intensity: 1.05 }
        : { pos: [2.1, 3.2, 2.6] as const, color: "#fff4e3", intensity: 1.2 };

  return (
    <>
      <hemisphereLight args={["#e7eef6", "#2a241c", 0.28]} />
      <ambientLight intensity={0.12} />
      <directionalLight
        position={key.pos}
        intensity={key.intensity}
        color={key.color}
        castShadow
        shadow-bias={-0.00015}
        shadow-normalBias={0.03}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.4}
        shadow-camera-far={10}
        shadow-camera-left={-2.4}
        shadow-camera-right={2.4}
        shadow-camera-top={3.2}
        shadow-camera-bottom={-0.4}
      />
      <directionalLight
        position={[-2.2, 1.6, 1.4]}
        intensity={0.22}
        color="#9eb4c8"
      />
      <directionalLight
        position={[1.8, 1.4, -2.2]}
        intensity={0.32}
        color="#e4d3bc"
      />
    </>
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
    const position = cameraPos(cabinet);
    const lookY =
      cabinet === "wardrobe" ? 1.08 : cabinet === "drawer" ? 0.52 : 0.48;
    camera.position.set(...position);
    camera.lookAt(0, lookY, 0);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = cabinet === "wardrobe" ? 32 : 35;
    }
    camera.updateProjectionMatrix();
  }, [camera, cabinet, resetKey]);

  return null;
}

/* ------------------------------ Cabinet ------------------------------ */

function Cabinet({
  kind,
  woodColor,
  woodId,
  shape,
  finish,
  modelUrl,
  textureUrl,
  handleLengthMm,
  mountDebug,
}: {
  kind: CabinetKind;
  woodColor: string;
  woodId?: string;
  shape: HandleShape;
  finish: Finish;
  modelUrl?: string | null;
  textureUrl?: string | null;
  handleLengthMm: number;
  mountDebug: HandleMountDebug;
}) {
  const mats = useCabinetMaterials(woodColor, woodId, kind);
  const resolvedModelUrl = modelUrl ?? defaultEdgePullModelUrl(shape);

  const handles = useMemo(() => {
    const items: {
      pos: [number, number, number];
      yaw: number;
      pose: HandlePoseDebug;
      mirror: boolean;
    }[] = [];

    if (kind === "drawer") {
      const s = SPECS.drawer;
      const topY = FLOOR_Y + s.plinthH + s.carcassH - REVEAL;
      items.push({
        pos: [0, topY, s.d / 2 + OVERHANG],
        yaw: 0,
        pose: mountDebug.left,
        mirror: false,
      });
      return items;
    }

    if (kind === "double-door") {
      const s = SPECS["double-door"];
      const doorW = s.w / 2 - REVEAL * 1.5;
      const doorBottom = FLOOR_Y + s.legH + (s.carcassH - s.doorH) / 2;
      const y = doorBottom + s.doorH * 0.55;
      const mountZ = s.d / 2 + OVERHANG;
      items.push({
        pos: [-s.w / 4 + doorW / 2, y, mountZ],
        yaw: Math.PI / 2,
        pose: mountDebug.left,
        mirror: false,
      });
      items.push({
        pos: [s.w / 4 - doorW / 2, y, mountZ],
        yaw: -Math.PI / 2,
        pose: mountDebug.right,
        mirror: true,
      });
      return items;
    }

    const s = SPECS.wardrobe;
    const doorW = s.w / 2 - REVEAL * 1.5;
    const y = FLOOR_Y + 1.05;
    const mountZ = s.d / 2 + OVERHANG;
    items.push({
      pos: [-s.w / 4 + doorW / 2, y, mountZ],
      yaw: Math.PI / 2,
      pose: mountDebug.left,
      mirror: false,
    });
    items.push({
      pos: [s.w / 4 - doorW / 2, y, mountZ],
      yaw: -Math.PI / 2,
      pose: mountDebug.right,
      mirror: true,
    });
    return items;
  }, [kind, mountDebug]);

  return (
    <group>
      {kind === "drawer" && <DrawerBank mats={mats} />}
      {kind === "double-door" && <ShakerCupboard mats={mats} />}
      {kind === "wardrobe" && <WardrobeCase mats={mats} />}

      {handles.map((h, i) => (
        <FittedHandle
          key={`${shape}-${finish.id}-${i}`}
          position={h.pos}
          yaw={h.yaw}
          pose={h.pose}
          mirror={h.mirror}
          shape={shape}
          finish={finish}
          modelUrl={resolvedModelUrl}
          textureUrl={textureUrl}
          handleLengthMm={handleLengthMm}
          mm={MM}
          mountDebug={mountDebug}
        />
      ))}
    </group>
  );
}

type CabinetMats = {
  front: THREE.MeshPhysicalMaterial;
  side: THREE.MeshPhysicalMaterial;
  panel: THREE.MeshPhysicalMaterial;
  plinth: THREE.MeshPhysicalMaterial;
  stone: THREE.MeshPhysicalMaterial;
};

const WOOD_FINISH: Record<
  WoodId,
  {
    base: string;
    roughness: number;
    clearcoat: number;
    clearcoatRoughness: number;
    envMapIntensity: number;
  }
> = {
  walnut: {
    base: "#6e4530",
    roughness: 0.5,
    clearcoat: 0.14,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.45,
  },
  oak: {
    base: "#7d6548",
    roughness: 0.58,
    clearcoat: 0.08,
    clearcoatRoughness: 0.48,
    envMapIntensity: 0.38,
  },
  ash: {
    base: "#d9c9a8",
    roughness: 0.64,
    clearcoat: 0.06,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.32,
  },
  ebony: {
    base: "#2a2724",
    roughness: 0.56,
    clearcoat: 0.05,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.22,
  },
};

function resolveWoodId(woodId: string | undefined, woodColor: string): WoodId {
  if (woodId === "walnut" || woodId === "oak" || woodId === "ash" || woodId === "ebony") {
    return woodId;
  }
  const n = woodColor.toLowerCase();
  if (n === "#d9c9a8") return "ash";
  if (n === "#12100d" || n === "#1c1a18" || n === "#2a2724") return "ebony";
  if (n === "#6b5137" || n === "#8a7358" || n === "#7d6548") return "oak";
  return "walnut";
}

function useCabinetMaterials(
  woodColor: string,
  woodId: string | undefined,
  kind: CabinetKind
): CabinetMats {
  const mats = useMemo(() => {
    const id = resolveWoodId(woodId, woodColor);
    const look = WOOD_FINISH[id];
    const frontGrain = kind === "drawer" ? "horizontal" : "vertical";
    const frontTex = makeWoodTexture(look.base, frontGrain);
    const sideTex = makeWoodTexture(look.base, "vertical");
    const panelTex = makeWoodTexture(shift(look.base, -12), "vertical");

    const physical = (
      map: THREE.Texture,
      extras: Partial<THREE.MeshPhysicalMaterialParameters> = {}
    ) =>
      new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        map,
        roughness: look.roughness,
        metalness: 0,
        clearcoat: look.clearcoat,
        clearcoatRoughness: look.clearcoatRoughness,
        envMapIntensity: look.envMapIntensity,
        ...extras,
      });

    return {
      front: physical(frontTex),
      side: physical(sideTex, {
        roughness: Math.min(1, look.roughness + 0.05),
        clearcoat: look.clearcoat * 0.7,
      }),
      panel: physical(panelTex, {
        roughness: Math.min(1, look.roughness + 0.08),
        clearcoat: look.clearcoat * 0.4,
      }),
      plinth: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(look.base).multiplyScalar(0.35),
        roughness: 0.8,
        metalness: 0,
      }),
      stone: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#cfc8bc"),
        roughness: 0.42,
        metalness: 0.02,
        clearcoat: 0.18,
        clearcoatRoughness: 0.3,
      }),
    };
  }, [woodColor, woodId, kind]);

  useEffect(() => {
    return () => {
      mats.front.map?.dispose();
      mats.side.map?.dispose();
      mats.panel.map?.dispose();
      mats.front.dispose();
      mats.side.dispose();
      mats.panel.dispose();
      mats.plinth.dispose();
      mats.stone.dispose();
    };
  }, [mats]);

  return mats;
}

function DrawerBank({ mats }: { mats: CabinetMats }) {
  const s = SPECS.drawer;
  const carcassY = FLOOR_Y + s.plinthH + s.carcassH / 2;
  const frontZ = s.d / 2 - DOOR_T / 2;
  const gaps = REVEAL * 4;
  const lowerH = (s.carcassH - gaps - s.drawerFrontMm * MM) / 2;
  const fronts = [
    { h: lowerH, y: FLOOR_Y + s.plinthH + REVEAL + lowerH / 2 },
    {
      h: lowerH,
      y: FLOOR_Y + s.plinthH + REVEAL * 2 + lowerH + lowerH / 2,
    },
    {
      h: s.drawerFrontMm * MM,
      y:
        FLOOR_Y +
        s.plinthH +
        s.carcassH -
        REVEAL -
        (s.drawerFrontMm * MM) / 2,
    },
  ];
  const frontW = s.w - REVEAL * 2;

  return (
    <group>
      <Plinth
        w={s.w}
        d={s.d}
        h={s.plinthH}
        inset={s.plinthInset}
        material={mats.plinth}
      />
      <Carcass
        w={s.w}
        h={s.carcassH}
        d={s.d}
        y={carcassY}
        material={mats.side}
      />
      <Interior
        w={s.w - 8 * MM}
        h={s.carcassH - 8 * MM}
        z={s.d / 2 - DOOR_T - 4 * MM}
        y={carcassY}
      />
      {fronts.map((front, i) => (
        <group key={i}>
          <SlabFront
            w={frontW}
            h={front.h}
            t={DOOR_T}
            position={[0, front.y, frontZ]}
            material={mats.front}
          />
          {i < 2 && (
            <mesh
              position={[0, front.y + front.h / 2 - 3 * MM, s.d / 2 + 1 * MM]}
              castShadow
            >
              <boxGeometry args={[frontW * 0.9, 3.2 * MM, 10 * MM]} />
              <meshStandardMaterial color="#1c1814" roughness={0.9} />
            </mesh>
          )}
        </group>
      ))}
      <mesh
        castShadow
        receiveShadow
        position={[
          0,
          FLOOR_Y + s.plinthH + s.carcassH + s.topT / 2,
          s.topOverhang * 0.35,
        ]}
      >
        <boxGeometry
          args={[s.w + s.topOverhang * 2, s.topT, s.d + s.topOverhang]}
        />
        <primitive object={mats.stone} attach="material" />
      </mesh>
    </group>
  );
}

function ShakerCupboard({ mats }: { mats: CabinetMats }) {
  const s = SPECS["double-door"];
  const carcassY = FLOOR_Y + s.legH + s.carcassH / 2;
  const doorW = s.w / 2 - REVEAL * 1.5;
  const doorY = FLOOR_Y + s.legH + (s.carcassH - s.doorH) / 2 + s.doorH / 2;
  const doorZ = s.d / 2 - DOOR_T / 2;

  return (
    <group>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            castShadow
            position={[
              sx * (s.w / 2 - 36 * MM),
              FLOOR_Y + s.legH / 2,
              sz * (s.d / 2 - 36 * MM),
            ]}
          >
            <cylinderGeometry args={[13 * MM, 17 * MM, s.legH, 12]} />
            <primitive object={mats.plinth} attach="material" />
          </mesh>
        ))
      )}
      <Carcass
        w={s.w}
        h={s.carcassH}
        d={s.d}
        y={carcassY}
        material={mats.side}
      />
      <Interior
        w={s.w - 10 * MM}
        h={s.doorH - 8 * MM}
        z={s.d / 2 - DOOR_T - 4 * MM}
        y={doorY}
      />
      {[-1, 1].map((side) => (
        <ShakerDoor
          key={side}
          w={doorW}
          h={s.doorH}
          t={DOOR_T}
          position={[(side * s.w) / 4, doorY, doorZ]}
          frame={mats.front}
          panel={mats.panel}
        />
      ))}
      <RoundedBox
        args={[s.w + s.topOverhang * 2, s.topT, s.d + s.topOverhang]}
        radius={2.2 * MM}
        smoothness={3}
        position={[
          0,
          FLOOR_Y + s.legH + s.carcassH + s.topT / 2,
          4 * MM,
        ]}
        castShadow
        receiveShadow
      >
        <primitive object={mats.front} attach="material" />
      </RoundedBox>
    </group>
  );
}

function WardrobeCase({ mats }: { mats: CabinetMats }) {
  const s = SPECS.wardrobe;
  const carcassY = FLOOR_Y + s.plinthH + s.carcassH / 2;
  const doorW = s.w / 2 - REVEAL * 1.5;
  const doorH = s.carcassH - REVEAL * 2;
  const doorY = carcassY;
  const doorZ = s.d / 2 - DOOR_T / 2;

  return (
    <group>
      <Plinth
        w={s.w}
        d={s.d}
        h={s.plinthH}
        inset={s.plinthInset}
        material={mats.plinth}
      />
      <Carcass
        w={s.w}
        h={s.carcassH}
        d={s.d}
        y={carcassY}
        material={mats.side}
      />
      <Interior
        w={s.w - 10 * MM}
        h={doorH - 8 * MM}
        z={s.d / 2 - DOOR_T - 6 * MM}
        y={doorY}
      />
      {[-1, 1].map((side) => (
        <SlabFront
          key={side}
          w={doorW}
          h={doorH}
          t={DOOR_T}
          position={[(side * s.w) / 4, doorY, doorZ]}
          material={mats.front}
        />
      ))}
      <mesh
        castShadow
        receiveShadow
        position={[
          0,
          FLOOR_Y + s.plinthH + s.carcassH + 8 * MM,
          -4 * MM,
        ]}
      >
        <boxGeometry args={[s.w + 8 * MM, 16 * MM, s.d + 6 * MM]} />
        <primitive object={mats.side} attach="material" />
      </mesh>
      <mesh
        castShadow
        receiveShadow
        position={[
          0,
          FLOOR_Y + s.plinthH + s.carcassH + s.corniceH / 2 + 14 * MM,
          -2 * MM,
        ]}
      >
        <boxGeometry args={[s.w + 28 * MM, s.corniceH, s.d + 18 * MM]} />
        <primitive object={mats.front} attach="material" />
      </mesh>
    </group>
  );
}

function Carcass({
  w,
  h,
  d,
  y,
  material,
}: {
  w: number;
  h: number;
  d: number;
  y: number;
  material: THREE.Material;
}) {
  return (
    <mesh castShadow receiveShadow position={[0, y, -10 * MM]}>
      <boxGeometry args={[w, h, d - 20 * MM]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

function Plinth({
  w,
  d,
  h,
  inset,
  material,
}: {
  w: number;
  d: number;
  h: number;
  inset: number;
  material: THREE.Material;
}) {
  return (
    <mesh
      castShadow
      receiveShadow
      position={[0, FLOOR_Y + h / 2, -inset * 0.45]}
    >
      <boxGeometry args={[w - inset * 0.7, h, d - inset]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

function Interior({
  w,
  h,
  z,
  y,
}: {
  w: number;
  h: number;
  z: number;
  y: number;
}) {
  return (
    <mesh position={[0, y, z]} receiveShadow>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial color="#140f0c" roughness={1} />
    </mesh>
  );
}

function SlabFront({
  w,
  h,
  t,
  position,
  material,
}: {
  w: number;
  h: number;
  t: number;
  position: [number, number, number];
  material: THREE.Material;
}) {
  return (
    <RoundedBox
      args={[w, h, t]}
      radius={Math.min(2.2 * MM, t * 0.35)}
      smoothness={3}
      position={position}
      castShadow
      receiveShadow
    >
      <primitive object={material} attach="material" />
    </RoundedBox>
  );
}

function ShakerDoor({
  w,
  h,
  t,
  position,
  frame,
  panel,
}: {
  w: number;
  h: number;
  t: number;
  position: [number, number, number];
  frame: THREE.Material;
  panel: THREE.Material;
}) {
  const stile = 68 * MM;
  const recess = 5 * MM;
  const panelW = Math.max(20 * MM, w - stile * 2);
  const panelH = Math.max(20 * MM, h - stile * 2);

  return (
    <group position={position}>
      <mesh castShadow receiveShadow position={[-(w - stile) / 2, 0, 0]}>
        <boxGeometry args={[stile, h, t]} />
        <primitive object={frame} attach="material" />
      </mesh>
      <mesh castShadow receiveShadow position={[(w - stile) / 2, 0, 0]}>
        <boxGeometry args={[stile, h, t]} />
        <primitive object={frame} attach="material" />
      </mesh>
      <mesh castShadow receiveShadow position={[0, (h - stile) / 2, 0]}>
        <boxGeometry args={[panelW, stile, t]} />
        <primitive object={frame} attach="material" />
      </mesh>
      <mesh castShadow receiveShadow position={[0, -(h - stile) / 2, 0]}>
        <boxGeometry args={[panelW, stile, t]} />
        <primitive object={frame} attach="material" />
      </mesh>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0, -recess / 2]}
      >
        <boxGeometry args={[panelW - 2 * MM, panelH - 2 * MM, t - recess]} />
        <primitive object={panel} attach="material" />
      </mesh>
    </group>
  );
}

function FittedHandle({
  position,
  yaw,
  pose,
  mirror,
  shape,
  finish,
  handleLengthMm,
  modelUrl,
  textureUrl,
  mm,
  mountDebug,
}: {
  position: [number, number, number];
  yaw: number;
  pose: HandlePoseDebug;
  mirror: boolean;
  shape: HandleShape;
  finish: Finish;
  handleLengthMm: number;
  modelUrl?: string | null;
  textureUrl?: string | null;
  mm: number;
  mountDebug: HandleMountDebug;
}) {
  const ref = useRef<THREE.Group>(null);
  const [pulse, setPulse] = useState(false);
  const lengthWorld = Math.max(24, handleLengthMm) * mm;
  const proceduralScale = useMemo(() => {
    const base = baseShapeLength(shape);
    return lengthWorld / base;
  }, [shape, lengthWorld]);

  useFrame(() => {
    if (!ref.current) return;
    const target = pulse ? 1.04 : 1;
    ref.current.scale.setScalar(
      THREE.MathUtils.lerp(ref.current.scale.x, target, 0.15)
    );
  });

  const offset: [number, number, number] = [
    position[0] + pose.offsetMm.x * mm,
    position[1] + pose.offsetMm.y * mm,
    position[2] + pose.offsetMm.z * mm,
  ];

  return (
    <group
      ref={ref}
      position={offset}
      rotation={[
        degToRad(pose.pitchDeg),
        degToRad(pose.yawDeg),
        degToRad(pose.rollDeg),
      ]}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setPulse((p) => !p);
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <group rotation={[0, 0, yaw]}>
        <group rotation={[-Math.PI / 2, 0, degToRad(pose.profileDeg)]}>
          <group scale={[1, 1, mirror ? -1 : 1]}>
            {mountDebug.showAxes && <axesHelper args={[0.12]} />}
            {modelUrl ? (
              <UploadedHandleModel
                url={modelUrl}
                finish={finish}
                textureUrl={textureUrl}
                lengthMm={handleLengthMm}
                mm={mm}
                heightMm={EDGE_PULL_HEIGHT_MM}
                sectionWidthMm={sectionWidthMmForShape(shape)}
              />
            ) : (
              <HandleGeometry
                shape={shape}
                finish={finish}
                textureUrl={textureUrl}
                scale={proceduralScale}
              />
            )}
          </group>
        </group>
      </group>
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
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, FLOOR_Y - 0.001, 0]}
        receiveShadow
      >
        <circleGeometry args={[2.8, 64]} />
        <meshStandardMaterial
          color={shift(floorColor, -6)}
          roughness={0.86}
          metalness={0.02}
        />
      </mesh>
      {background === "apartment" && <ApartmentSet floorColor={floorColor} />}
      {background === "workshop" && <WorkshopSet />}
    </group>
  );
}

function ApartmentSet({ floorColor }: { floorColor: string }) {
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, -0.06]}
        position={[0.08, FLOOR_Y + 0.004, 0.12]}
        receiveShadow
      >
        <planeGeometry args={[2.4, 1.85]} />
        <meshStandardMaterial color="#7a6d5c" roughness={1} />
      </mesh>
      <group position={[-1.12, FLOOR_Y, -0.22]}>
        <mesh castShadow position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.16, 0.19, 0.04, 32]} />
          <meshStandardMaterial color="#5a4432" roughness={0.65} />
        </mesh>
        <mesh castShadow position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.4, 12]} />
          <meshStandardMaterial
            color="#252220"
            metalness={0.55}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 0.64, 0]}>
          <coneGeometry args={[0.13, 0.2, 32, 1, true]} />
          <meshStandardMaterial
            color="#c8b99e"
            side={THREE.DoubleSide}
            roughness={0.9}
          />
        </mesh>
        <pointLight
          position={[0, 0.6, 0]}
          color="#ffd39a"
          intensity={0.55}
          distance={2.2}
        />
      </group>
      <mesh position={[0.95, 1.15, -1.52]}>
        <boxGeometry args={[0.48, 0.58, 0.02]} />
        <meshStandardMaterial color="#292623" roughness={0.7} />
      </mesh>
      <mesh position={[0.95, 1.15, -1.505]}>
        <planeGeometry args={[0.38, 0.48]} />
        <meshStandardMaterial color={shift(floorColor, 26)} roughness={1} />
      </mesh>
    </group>
  );
}

function WorkshopSet() {
  return (
    <group position={[-1.18, FLOOR_Y + 0.08, -0.42]}>
      {[0.18, 0.5, 0.82].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <boxGeometry args={[0.62, 0.028, 0.26]} />
          <meshStandardMaterial
            color="#262a2c"
            metalness={0.65}
            roughness={0.45}
          />
        </mesh>
      ))}
      {[-0.28, 0.28].map((x) => (
        <mesh key={x} position={[x, 0.52, 0]} castShadow>
          <boxGeometry args={[0.022, 0.92, 0.022]} />
          <meshStandardMaterial
            color="#1a1c1d"
            metalness={0.75}
            roughness={0.4}
          />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------ Textures ------------------------------ */

function makeWoodTexture(
  color: string,
  grain: "vertical" | "horizontal"
): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  const base = color;
  const dark = shift(color, -26);
  const light = shift(color, 20);
  const tone = new THREE.Color(color);
  const luma = tone.r * 0.3 + tone.g * 0.59 + tone.b * 0.11;

  const fill = ctx.createLinearGradient(0, 0, 0, 512);
  fill.addColorStop(0, light);
  fill.addColorStop(1, dark);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 512, 512);

  const random = seededRandom(parseInt(color.replace("#", ""), 16) || 1);
  const darkAlpha = luma > 0.4 ? [0.04, 0.1] : [0.03, 0.06];
  const lightAlpha = luma > 0.4 ? [0.015, 0.04] : [0.06, 0.14];

  for (let i = 0; i < 140; i++) {
    const along = random() * 512;
    const alpha = darkAlpha[0] + random() * darkAlpha[1];
    ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
    ctx.lineWidth = 0.5 + random() * 1.5;
    ctx.beginPath();
    if (grain === "vertical") {
      ctx.moveTo(along, 0);
      for (let y = 0; y < 512; y += 16) {
        ctx.lineTo(along + Math.sin(y * 0.02 + i) * 2, y);
      }
    } else {
      ctx.moveTo(0, along);
      for (let x = 0; x < 512; x += 16) {
        ctx.lineTo(x, along + Math.sin(x * 0.02 + i) * 2);
      }
    }
    ctx.stroke();
  }

  for (let i = 0; i < (luma > 0.4 ? 18 : 36); i++) {
    const along = random() * 512;
    const alpha = lightAlpha[0] + random() * lightAlpha[1];
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 0.8 + random();
    ctx.beginPath();
    if (grain === "vertical") {
      ctx.moveTo(along, 0);
      ctx.lineTo(along + 8, 512);
    } else {
      ctx.moveTo(0, along);
      ctx.lineTo(512, along + 8);
    }
    ctx.stroke();
  }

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
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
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
