"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { HandleShape, Finish } from "@/lib/handles";
import type { HandleMaterialTuning } from "@/lib/handle-surface-debug";
import {
  buildHandleMaterial,
  type HandleSurface,
  type HandleSurfaceMaps,
} from "@/lib/handle-surface";
import { applySurfaceTuning } from "@/lib/handle-surface-debug";
import { HandleSurfaceMaps as SurfaceMaps } from "./HandleSurfaceMaps";

type Props = {
  shape: HandleShape;
  finish: Finish;
  scale?: number | [number, number, number];
  textureUrl?: string | null;
  surfaceTuning?: HandleMaterialTuning;
};

/** Returns a group<THREE.Object3D> specific to the shape. */
export function HandleGeometry(props: Props) {
  return (
    <SurfaceMaps finishId={props.finish.id}>
      {(maps, surface) => (
        <HandleGeometryBase {...props} maps={maps} surface={surface} />
      )}
    </SurfaceMaps>
  );
}

function HandleGeometryBase({
  shape,
  finish,
  scale = 1,
  maps,
  surface,
  surfaceTuning,
}: Props & { maps: HandleSurfaceMaps; surface: HandleSurface }) {
  const resolvedSurface = useMemo(
    () =>
      surfaceTuning ? applySurfaceTuning(surface, surfaceTuning) : surface,
    [surface, surfaceTuning]
  );
  const resolvedFinish = useMemo(
    () =>
      surfaceTuning
        ? {
            ...finish,
            metalness: surfaceTuning.metalness,
            roughness: surfaceTuning.roughness,
          }
        : finish,
    [finish, surfaceTuning]
  );
  const material = useMemo(
    () =>
      buildHandleMaterial({
        finish: resolvedFinish,
        surface: resolvedSurface,
        maps,
        lengthMm: 220,
      }),
    [resolvedFinish, resolvedSurface, maps]
  );

  const nodes = useMemo(
    () => buildShape(shape),
    [shape]
  );

  useEffect(
    () => () => {
      for (const map of [
        material.map,
        material.metalnessMap,
        material.roughnessMap,
        material.normalMap,
      ]) {
        map?.dispose();
      }
      material.dispose();
    },
    [material]
  );

  return (
    <group scale={scale}>
      {nodes.map((n, i) => (
        <mesh
          key={i}
          geometry={n.geometry}
          material={material}
          position={n.position}
          rotation={n.rotation}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

type Node = {
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  rotation: [number, number, number];
};

function buildShape(shape: HandleShape): Node[] {
  switch (shape) {
    case "knurled-cylinder":
      return knurledCylinder();
    case "teardrop-pull":
      return teardropPull();
    case "arc-bow":
      return arcBow();
    case "sphere-knob":
      return sphereKnob();
    case "ribbed-finger-pull":
      return ribbedFingerPull();
    case "architectural-bar":
      return architecturalBar();
    case "carved-nub":
      return carvedNub();
  }
}

/* ---- Knurled cylinder pull ---- */
function knurledCylinder(): Node[] {
  const nodes: Node[] = [];
  const barGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.8, 64, 8);
  // Endcaps
  const capA = new THREE.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const capB = new THREE.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  // Knurling: thin wedges arranged radially along middle
  nodes.push({ geometry: barGeo, position: [0, 0, 0], rotation: [0, 0, Math.PI / 2] });
  nodes.push({ geometry: capA, position: [0.9, 0, 0], rotation: [0, 0, -Math.PI / 2] });
  nodes.push({ geometry: capB, position: [-0.9, 0, 0], rotation: [0, 0, Math.PI / 2] });

  // knurl ridges
  const ridges = 36;
  for (let i = 0; i < ridges; i++) {
    const theta = (i / ridges) * Math.PI * 2;
    const ridge = new THREE.BoxGeometry(1.5, 0.04, 0.04);
    const y = Math.cos(theta) * 0.3;
    const z = Math.sin(theta) * 0.3;
    nodes.push({ geometry: ridge, position: [0, y, z], rotation: [theta, 0, 0] });
  }

  // Mounting posts
  const post = new THREE.CylinderGeometry(0.05, 0.05, 0.3, 16);
  nodes.push({ geometry: post, position: [0.6, -0.35, 0], rotation: [0, 0, 0] });
  nodes.push({ geometry: post.clone(), position: [-0.6, -0.35, 0], rotation: [0, 0, 0] });

  return nodes;
}

/* ---- Teardrop pull ---- */
function teardropPull(): Node[] {
  const shape = new THREE.Shape();
  // Teardrop profile (2D)
  shape.moveTo(0, -0.6);
  shape.bezierCurveTo(0.6, -0.4, 0.55, 0.5, 0, 0.6);
  shape.bezierCurveTo(-0.55, 0.5, -0.6, -0.4, 0, -0.6);

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelSegments: 6,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    curveSegments: 64,
  });
  extrude.center();

  // Mounting post at rear
  const post = new THREE.CylinderGeometry(0.06, 0.06, 0.24, 16);

  return [
    { geometry: extrude, position: [0, 0, 0], rotation: [0, 0, 0] },
    { geometry: post, position: [0, -0.2, -0.3], rotation: [Math.PI / 2, 0, 0] },
  ];
}

/* ---- Arc / bow pull ---- */
function arcBow(): Node[] {
  // Build curve
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.2, -0.1, 0),
    new THREE.Vector3(-0.9, 0.22, 0),
    new THREE.Vector3(0, 0.38, 0),
    new THREE.Vector3(0.9, 0.22, 0),
    new THREE.Vector3(1.2, -0.1, 0),
  ]);
  const tube = new THREE.TubeGeometry(curve, 96, 0.08, 20, false);
  // Feet
  const footA = new THREE.CylinderGeometry(0.08, 0.08, 0.28, 20);
  const footB = new THREE.CylinderGeometry(0.08, 0.08, 0.28, 20);

  return [
    { geometry: tube, position: [0, 0, 0], rotation: [0, 0, 0] },
    { geometry: footA, position: [-1.2, -0.24, 0], rotation: [0, 0, 0] },
    { geometry: footB, position: [1.2, -0.24, 0], rotation: [0, 0, 0] },
  ];
}

/* ---- Sphere knob ---- */
function sphereKnob(): Node[] {
  const sphere = new THREE.IcosahedronGeometry(0.5, 2);
  // Slightly deform for organic
  const pos = sphere.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const noise = 1 + 0.03 * Math.sin(x * 8) * Math.cos(y * 6 + z * 4);
    pos.setXYZ(i, x * noise, y * noise, z * noise);
  }
  sphere.computeVertexNormals();

  const post = new THREE.CylinderGeometry(0.08, 0.12, 0.25, 20);
  const base = new THREE.CylinderGeometry(0.2, 0.22, 0.05, 24);

  return [
    { geometry: sphere, position: [0, 0.15, 0], rotation: [0, 0, 0] },
    { geometry: post, position: [0, -0.25, 0], rotation: [0, 0, 0] },
    { geometry: base, position: [0, -0.4, 0], rotation: [0, 0, 0] },
  ];
}

/* ---- Ribbed finger pull ---- */
function ribbedFingerPull(): Node[] {
  const nodes: Node[] = [];
  const body = new THREE.BoxGeometry(1.8, 0.35, 0.25);
  const bodyEdges = new THREE.BoxGeometry(1.8, 0.3, 0.2);
  nodes.push({ geometry: bodyEdges, position: [0, 0, 0], rotation: [0, 0, 0] });

  // Ribs: 6 diagonal cuts
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.BoxGeometry(0.06, 0.38, 0.28);
    const x = -0.65 + i * 0.26;
    nodes.push({
      geometry: rib,
      position: [x, 0, 0],
      rotation: [0, 0, Math.PI / 8],
    });
  }

  // Mount posts
  const post = new THREE.CylinderGeometry(0.05, 0.05, 0.22, 16);
  nodes.push({ geometry: post, position: [0.7, -0.1, -0.2], rotation: [Math.PI / 2, 0, 0] });
  nodes.push({ geometry: post.clone(), position: [-0.7, -0.1, -0.2], rotation: [Math.PI / 2, 0, 0] });

  return nodes;
}

/* ---- Architectural bar ---- */
function architecturalBar(): Node[] {
  // Long bar with chamfered ends
  const bar = new THREE.BoxGeometry(2.8, 0.16, 0.22);
  // Legs
  const leg = new THREE.BoxGeometry(0.16, 0.28, 0.22);
  const cap = new THREE.CylinderGeometry(0.08, 0.1, 0.12, 16);

  return [
    { geometry: bar, position: [0, 0, 0], rotation: [0, 0, 0] },
    { geometry: leg, position: [-1.3, -0.2, 0], rotation: [0, 0, 0] },
    { geometry: leg.clone(), position: [1.3, -0.2, 0], rotation: [0, 0, 0] },
    { geometry: cap, position: [-1.42, 0, 0], rotation: [0, 0, Math.PI / 2] },
    { geometry: cap.clone(), position: [1.42, 0, 0], rotation: [0, 0, Math.PI / 2] },
  ];
}

/* ---- Carved nub ---- */
function carvedNub(): Node[] {
  const shape = new THREE.Shape();
  shape.moveTo(-0.35, -0.25);
  shape.bezierCurveTo(-0.45, -0.1, -0.4, 0.3, -0.1, 0.32);
  shape.bezierCurveTo(0.1, 0.34, 0.45, 0.2, 0.38, -0.05);
  shape.bezierCurveTo(0.38, -0.3, -0.1, -0.4, -0.35, -0.25);

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelSegments: 8,
    bevelSize: 0.1,
    bevelThickness: 0.12,
    curveSegments: 48,
  });
  extrude.center();

  // A carved finger rest – small sphere subtracted look via indent ball
  const indent = new THREE.SphereGeometry(0.18, 24, 24);
  const post = new THREE.CylinderGeometry(0.06, 0.06, 0.22, 16);

  return [
    { geometry: extrude, position: [0, 0, 0], rotation: [0, 0, 0] },
    // NOTE: we can't boolean-subtract easily in realtime; placeholder: a highlight sphere slightly behind the face
    // Skipping the indent visual to keep geometry clean
    { geometry: post, position: [0, 0, -0.25], rotation: [Math.PI / 2, 0, 0] },
  ];
}
