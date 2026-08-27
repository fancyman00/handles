"""Unwrap edge-pull GLBs and bake tileable brush/shagreen PBR maps."""

from __future__ import annotations

import math
import os
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "client" / "public" / "models"
MATERIALS = ROOT / "client" / "public" / "materials" / "ruchka"
MAP_SIZE = 2048


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in list(bpy.data.meshes):
        bpy.data.meshes.remove(block)
    for block in list(bpy.data.materials):
        bpy.data.materials.remove(block)
    for block in list(bpy.data.images):
        if block.users == 0:
            bpy.data.images.remove(block)


def longest_axis(size: Vector) -> tuple[int, int, int]:
    axes = sorted(((size[i], i) for i in range(3)), reverse=True)
    return axes[0][1], axes[1][1], axes[2][1]


def unwrap_edge_pull(obj: bpy.types.Object) -> None:
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.verify()

    coords = [obj.matrix_world @ v.co for v in bm.verts]
    xs = [p.x for p in coords]
    ys = [p.y for p in coords]
    zs = [p.z for p in coords]
    min_v = Vector((min(xs), min(ys), min(zs)))
    max_v = Vector((max(xs), max(ys), max(zs)))
    size = max_v - min_v
    long, a1, a2 = longest_axis(size)
    center = (min_v + max_v) * 0.5
    long_size = max(size[long], 1e-6)
    side1 = max(size[a1], 1e-6)
    side2 = max(size[a2], 1e-6)

    angles = [
        math.atan2(p[a2] - center[a2], p[a1] - center[a1]) for p in coords
    ]
    angles.sort()
    seam = -math.pi
    largest = 0.0
    for i, current in enumerate(angles):
        nxt = angles[0] + math.tau if i == len(angles) - 1 else angles[i + 1]
        gap = nxt - current
        if gap > largest:
            largest = gap
            seam = current + gap * 0.5

    def wrapped(angle: float) -> float:
        return (angle - seam + math.tau * 2) % math.tau

    for face in bm.faces:
        world_n = (obj.matrix_world.to_3x3() @ face.normal).normalized()
        endcap = abs(world_n[long]) > 0.72
        profile = []
        for loop in face.loops:
            p = obj.matrix_world @ loop.vert.co
            profile.append(wrapped(math.atan2(p[a2] - center[a2], p[a1] - center[a1])))
        if not endcap and max(profile) - min(profile) > math.pi:
            profile = [v + math.tau if v < math.pi else v for v in profile]
        for loop, v_angle in zip(face.loops, profile):
            p = obj.matrix_world @ loop.vert.co
            if endcap:
                u = (p[a1] - min_v[a1]) / side1
                v = (p[a2] - min_v[a2]) / side2
            else:
                u = (p[long] - min_v[long]) / long_size
                v = (v_angle / math.tau) % 1.0
            loop[uv_layer].uv = (u, v)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    try:
        mesh.calc_tangents()
    except Exception:
        pass


def export_glb(obj: bpy.types.Object, path: Path) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials="NONE",
        export_cameras=False,
        export_extras=False,
    )


def new_image(name: str, color_space: str) -> bpy.types.Image:
    img = bpy.data.images.new(name, width=MAP_SIZE, height=MAP_SIZE, alpha=False)
    img.generated_color = (0.5, 0.5, 1.0, 1.0) if "normal" in name else (0.5, 0.5, 0.5, 1.0)
    img.colorspace_settings.name = color_space
    return img


def make_plane() -> bpy.types.Object:
    bpy.ops.mesh.primitive_plane_add(size=2, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = "BakePlane"
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0)
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def brushed_material(img: bpy.types.Image) -> bpy.types.Material:
    mat = bpy.data.materials.new("BrushedBake")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Y"
    wave.inputs["Scale"].default_value = 180
    wave.inputs["Distortion"].default_value = 2.4
    wave.inputs["Detail"].default_value = 6
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 28
    noise.inputs["Detail"].default_value = 8
    noise.inputs["Roughness"].default_value = 0.55
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (0.08, 1.0, 1.0)
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.22
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.18
    bump.inputs["Distance"].default_value = 0.004
    invert = nt.nodes.new("ShaderNodeMath")
    invert.operation = "SUBTRACT"
    invert.inputs[0].default_value = 1.0
    map_range = nt.nodes.new("ShaderNodeMapRange")
    map_range.inputs["From Min"].default_value = 0.15
    map_range.inputs["From Max"].default_value = 0.85
    map_range.inputs["To Min"].default_value = 0.28
    map_range.inputs["To Max"].default_value = 0.52
    nt.links.new(coord.outputs["UV"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(coord.outputs["UV"], noise.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], mix.inputs["A"])
    nt.links.new(noise.outputs["Fac"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(mix.outputs["Result"], invert.inputs[1])
    nt.links.new(invert.outputs["Value"], map_range.inputs["Value"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(map_range.outputs["Result"], bsdf.inputs["Roughness"])
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Base Color"].default_value = (0.72, 0.73, 0.74, 1)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    nt.nodes.active = tex
    tex.select = True
    return mat


def shagreen_material(img: bpy.types.Image) -> bpy.types.Material:
    mat = bpy.data.materials.new("ShagreenBake")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    voronoi = nt.nodes.new("ShaderNodeTexVoronoi")
    voronoi.feature = "F1"
    voronoi.distance = "EUCLIDEAN"
    voronoi.inputs["Scale"].default_value = 92
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 140
    noise.inputs["Detail"].default_value = 10
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.45
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.42
    bump.inputs["Distance"].default_value = 0.012
    coord = nt.nodes.new("ShaderNodeTexCoord")
    map_range = nt.nodes.new("ShaderNodeMapRange")
    map_range.inputs["From Min"].default_value = 0.2
    map_range.inputs["From Max"].default_value = 0.8
    map_range.inputs["To Min"].default_value = 0.48
    map_range.inputs["To Max"].default_value = 0.78
    nt.links.new(coord.outputs["UV"], voronoi.inputs["Vector"])
    nt.links.new(coord.outputs["UV"], noise.inputs["Vector"])
    nt.links.new(voronoi.outputs["Distance"], mix.inputs["A"])
    nt.links.new(noise.outputs["Fac"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(mix.outputs["Result"], map_range.inputs["Value"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(map_range.outputs["Result"], bsdf.inputs["Roughness"])
    bsdf.inputs["Metallic"].default_value = 0.05
    bsdf.inputs["Base Color"].default_value = (0.08, 0.08, 0.09, 1)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    nt.nodes.active = tex
    tex.select = True
    return mat


def bake(obj: bpy.types.Object, image: bpy.types.Image, bake_type: str, filepath: Path) -> None:
    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    bpy.context.scene.cycles.samples = 8
    bpy.context.scene.cycles.bake_type = bake_type
    bpy.context.scene.render.bake.use_pass_direct = False
    bpy.context.scene.render.bake.use_pass_indirect = False
    bpy.context.scene.render.bake.use_pass_color = True
    bpy.context.scene.render.bake.margin = 8
    bpy.context.scene.render.bake.normal_space = "TANGENT"
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.bake(type=bake_type, use_clear=True)
    image.filepath_raw = str(filepath)
    image.file_format = "PNG"
    image.save()
    print("saved", filepath)


def process_glb(src: Path) -> None:
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(src))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"No mesh in {src}")
    obj = meshes[0]
    unwrap_edge_pull(obj)
    export_glb(obj, src)
    print("exported", src)


def bake_maps() -> None:
    MATERIALS.mkdir(parents=True, exist_ok=True)
    clear_scene()
    plane = make_plane()
    jobs = [
        ("brushed-normal.png", "Non-Color", brushed_material, "NORMAL"),
        ("brushed-roughness.png", "Non-Color", brushed_material, "ROUGHNESS"),
        ("shagreen-normal.png", "Non-Color", shagreen_material, "NORMAL"),
        ("shagreen-roughness.png", "Non-Color", shagreen_material, "ROUGHNESS"),
    ]
    for filename, space, factory, bake_type in jobs:
        clear_scene()
        plane = make_plane()
        image = new_image(filename, space)
        mat = factory(image)
        plane.data.materials.append(mat)
        bake(plane, image, bake_type, MATERIALS / filename)


def main() -> None:
    process_glb(MODELS / "ruchka.glb")
    process_glb(MODELS / "ruchka_pryamaya.glb")
    bake_maps()
    print("HANDLE_SURFACES_DONE")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("HANDLE_SURFACES_FAILED", exc, file=sys.stderr)
        raise
