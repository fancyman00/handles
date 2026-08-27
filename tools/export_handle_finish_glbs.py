"""Bake Blendkit materials onto the two edge-pull GLBs and export one GLB per finish."""

from __future__ import annotations

from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "client" / "public" / "models"
OUT = MODELS / "finishes"
RUCHKA_MAPS = ROOT / "client" / "public" / "materials" / "ruchka"
MAX_TEX = 2048

PROFILES = (
    ("ruchka", MODELS / "ruchka.glb"),
    ("ruchka_pryamaya", MODELS / "ruchka_pryamaya.glb"),
)

BLENDKIT = {
    "matte-gold": ROOT / "assets" / "blendkit-finishes" / "gold-brushed" / "gold-brushed.blend",
    "matte-black": ROOT / "assets" / "blendkit-black" / "brushed-black-resolution_4K.blend",
    "matte-black-premium": ROOT
    / "assets"
    / "blendkit-black-powder"
    / "powder-coated-black-resolution_2K.blend",
    "matte-white": ROOT / "assets" / "blendkit-white" / "white-matte.blend",
}

# Fallback if the 4K resolution file has no material datablock.
BLENDKIT_FALLBACK = {
    "matte-black": ROOT / "assets" / "blendkit-black" / "brushed-black.blend",
    "matte-gold": ROOT / "assets" / "blendkit-finishes" / "gold-brushed" / "gold-brushed.blend",
    "matte-black-premium": ROOT
    / "assets"
    / "blendkit-black-powder"
    / "powder-coated-black.blend",
}


def log(msg: str) -> None:
    print(msg, flush=True)


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.node_groups):
        for block in list(coll):
            if block.users == 0:
                coll.remove(block)


def import_glb(path: Path) -> list[bpy.types.Object]:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    imported = [obj for obj in bpy.data.objects if obj not in before]
    helpers = [obj for obj in imported if obj.name.lower() in {"speredi", "sboku"}]
    for obj in helpers:
        bpy.data.objects.remove(obj, do_unlink=True)
        imported.remove(obj)
    return [obj for obj in imported if obj.type == "MESH"]


def pick_material_name(names: list[str]) -> str | None:
    usable = [n for n in names if n and not n.startswith(".")]
    preferred = [
        n
        for n in usable
        if "preview" not in n.lower() and "preview" not in n
    ]
    pool = preferred or usable
    return pool[0] if pool else None


def append_blendkit_material(blend: Path) -> bpy.types.Material:
    with bpy.data.libraries.load(str(blend), link=False) as (data_from, data_to):
        name = pick_material_name(list(data_from.materials))
        if not name:
            raise RuntimeError(f"no materials in {blend}")
        log(f"  append {name!r} from {blend.name}")
        data_to.materials = [name]
    mat = data_to.materials[0]
    if mat is None:
        raise RuntimeError(f"failed to append material from {blend}")
    return mat


def force_uv_and_repeat(mat: bpy.types.Material) -> None:
    nt = mat.node_tree
    if not nt:
        return
    for node in nt.nodes:
        if node.type == "TEX_IMAGE":
            node.extension = "REPEAT"
        if node.type == "TEX_COORD":
            uv = node.outputs.get("UV")
            if not uv:
                continue
            for link in list(nt.links):
                if link.from_node == node and link.from_socket.name in {
                    "Generated",
                    "Object",
                    "Window",
                    "Camera",
                }:
                    nt.links.new(uv, link.to_socket)


def strip_mesh_displacement(mat: bpy.types.Material) -> None:
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    nt = mat.node_tree
    if not nt:
        return
    for node in nt.nodes:
        if node.type != "OUTPUT_MATERIAL":
            continue
        disp = node.inputs.get("Displacement")
        if not disp:
            continue
        for link in list(nt.links):
            if link.to_socket == disp:
                nt.links.remove(link)


def downscale_images() -> None:
    for img in bpy.data.images:
        try:
            w, h = img.size
        except Exception:
            continue
        if w <= 0 or h <= 0:
            continue
        if w > MAX_TEX or h > MAX_TEX:
            scale = MAX_TEX / max(w, h)
            img.scale(max(1, int(w * scale)), max(1, int(h * scale)))
            log(f"  scaled {img.name} -> {list(img.size)}")
        try:
            img.pack()
        except Exception:
            pass


def expand_grayscale_images() -> None:
    """glTF WebP/JPEG export rejects 1-channel images used as color/albedo."""
    for img in list(bpy.data.images):
        try:
            w, h = img.size
            channels = img.channels
        except Exception:
            continue
        if w <= 0 or h <= 0 or channels >= 3:
            continue
        log(f"  expand {img.name} {channels}ch -> RGB")
        src = list(img.pixels)
        rgba = [0.0] * (w * h * 4)
        if channels == 1:
            for i, value in enumerate(src):
                o = i * 4
                rgba[o] = rgba[o + 1] = rgba[o + 2] = value
                rgba[o + 3] = 1.0
        else:
            for i in range(w * h):
                o = i * 4
                s = i * channels
                rgba[o] = rgba[o + 1] = rgba[o + 2] = src[s]
                rgba[o + 3] = src[s + 1] if channels > 1 else 1.0
        rgb = bpy.data.images.new(
            f"{img.name}_rgb", width=w, height=h, alpha=False
        )
        rgb.pixels = rgba
        rgb.colorspace_settings.name = img.colorspace_settings.name
        rgb.pack()
        for mat in bpy.data.materials:
            nt = mat.node_tree
            if not nt:
                continue
            for node in nt.nodes:
                if node.type == "TEX_IMAGE" and node.image == img:
                    node.image = rgb


def load_image(path: Path, name: str, non_color: bool) -> bpy.types.Image:
    img = bpy.data.images.load(str(path))
    img.name = name
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    return img


def build_silver_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("brushed-silver")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (700, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (200, 0)
    bsdf.inputs["Base Color"].default_value = (0.72, 0.745, 0.76, 1)
    bsdf.inputs["Metallic"].default_value = 0.96
    if "Anisotropic" in bsdf.inputs:
        bsdf.inputs["Anisotropic"].default_value = 0.85
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    rough = nt.nodes.new("ShaderNodeTexImage")
    rough.location = (-300, -80)
    rough.image = load_image(RUCHKA_MAPS / "brushed-roughness.png", "silver-rough", True)
    rough.extension = "REPEAT"
    nt.links.new(rough.outputs["Color"], bsdf.inputs["Roughness"])

    nrm_tex = nt.nodes.new("ShaderNodeTexImage")
    nrm_tex.location = (-300, 180)
    nrm_tex.image = load_image(RUCHKA_MAPS / "brushed-normal.png", "silver-normal", True)
    nrm_tex.extension = "REPEAT"
    nrm = nt.nodes.new("ShaderNodeNormalMap")
    nrm.location = (-20, 180)
    nrm.inputs["Strength"].default_value = 0.32
    nt.links.new(nrm_tex.outputs["Color"], nrm.inputs["Color"])
    nt.links.new(nrm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def material_for(finish_id: str) -> bpy.types.Material:
    if finish_id == "brushed-silver":
        return build_silver_material()
    blend = BLENDKIT[finish_id]
    try:
        mat = append_blendkit_material(blend)
    except Exception as exc:
        fallback = BLENDKIT_FALLBACK.get(finish_id)
        if not fallback or fallback == blend:
            raise
        log(f"  fallback after {exc}")
        mat = append_blendkit_material(fallback)
    force_uv_and_repeat(mat)
    strip_mesh_displacement(mat)
    return mat


def export_glb(path: Path, objects: list[bpy.types.Object]) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    kwargs = dict(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_extras=False,
    )
    try:
        bpy.ops.export_scene.gltf(**kwargs, export_image_format="JPEG")
    except TypeError:
        bpy.ops.export_scene.gltf(**kwargs)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for profile, src in PROFILES:
        if not src.exists():
            raise SystemExit(f"missing source {src}")
        for finish_id in (
            "matte-gold",
            "brushed-silver",
            "matte-black",
            "matte-black-premium",
            "matte-white",
        ):
            dest = OUT / f"{profile}-{finish_id}.glb"
            log(f"=== {dest.name}")
            clear_scene()
            meshes = import_glb(src)
            if not meshes:
                raise SystemExit(f"no meshes in {src}")
            mat = material_for(finish_id)
            for obj in meshes:
                obj.data.materials.clear()
                obj.data.materials.append(mat)
                try:
                    obj.data.calc_tangents()
                except Exception:
                    pass
            downscale_images()
            expand_grayscale_images()
            export_glb(dest, meshes)
            log(f"  wrote {dest} ({dest.stat().st_size} bytes)")
    log("done")


if __name__ == "__main__":
    main()
