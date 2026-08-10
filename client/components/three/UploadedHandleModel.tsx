"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { Finish } from "@/lib/handles";

type Props = {
  url: string;
  finish: Finish;
  textureUrl?: string | null;
  size?: number;
};

export function UploadedHandleModel(props: Props) {
  return props.textureUrl ? (
    <TexturedUploadedHandleModel {...props} textureUrl={props.textureUrl} />
  ) : (
    <UploadedHandleModelBase {...props} />
  );
}

function TexturedUploadedHandleModel(
  props: Props & { textureUrl: string }
) {
  const texture = useTexture(props.textureUrl);
  return <UploadedHandleModelBase {...props} texture={texture} />;
}

function UploadedHandleModelBase({
  url,
  finish,
  size = 2.2,
  texture,
}: Props & { texture?: THREE.Texture }) {
  const gltf = useGLTF(url);
  const prepared = useMemo(() => {
    const root = gltf.scene.clone(true);
    const map = texture?.clone();
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(2, 2);
      map.needsUpdate = true;
    }

    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      const next = materials.map((source) => {
        const material = source.clone() as THREE.MeshStandardMaterial;
        if ("color" in material) {
          material.color = new THREE.Color(map ? "#ffffff" : finish.hex);
        }
        if ("metalness" in material) material.metalness = finish.metalness;
        if ("roughness" in material) material.roughness = finish.roughness;
        if (map && "map" in material) material.map = map;
        material.needsUpdate = true;
        return material;
      });
      object.material = Array.isArray(object.material) ? next : next[0];
      object.castShadow = true;
      object.receiveShadow = true;
    });

    const bounds = new THREE.Box3().setFromObject(root);
    const center = bounds.getCenter(new THREE.Vector3());
    const dimensions = bounds.getSize(new THREE.Vector3());
    const longest = Math.max(dimensions.x, dimensions.y, dimensions.z) || 1;
    root.position.sub(center);
    return { root, scale: size / longest };
  }, [gltf.scene, finish, size, texture]);

  return (
    <group scale={prepared.scale}>
      <primitive object={prepared.root} />
    </group>
  );
}
