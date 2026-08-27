"""Apply Blendkit Brushed gold metal to bare handle blends and export matte-gold GLBs."""

from __future__ import annotations

from pathlib import Path

import bpy

ROOT = Path("/home/dav/Видео/1/handles")
GOLD_BLEND = ROOT / "assets" / "blendkit-finishes" / "gold-brushed" / "gold-brushed.blend"
OUT_DIR = ROOT / "assets" / "handle-glbs"
PUBLIC_DIR = ROOT / "client" / "public" / "models" / "finishes"
MAX_TEX = 2048

JOBS = (
    (
        Path("/home/dav/Загрузки/ruchka_golaya.blend"),
        "ruchka-matte-gold.glb",
    ),
    (
        Path("/home/dav/Загрузки/ruchka_pryamaya_golaya.blend"),
        "ruchka_pryamaya-matte-gold.glb",
    ),
)


def log(msg: str) -> None:
    print(msg, flush=True)


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.node_groups):
        for block in list(coll):
            if block.users == 0:
                coll.remove(block)


def append_meshes(blend: Path) -> list[bpy.types.Object]:
    with bpy.data.libraries.load(str(blend), link=False) as (data_from, data_to):
        names = [n for n in data_from.objects if n]
        log(f"  objects in {blend.name}: {names}")
        data_to.objects = names
    meshes: list[bpy.types.Object] = []
    for obj in data_to.objects:
        if obj is None:
            continue
        bpy.context.collection.objects.link(obj)
        if obj.type == "MESH":
            meshes.append(obj)
        elif obj.name.lower() in {"speredi", "sboku"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    if not meshes:
        raise RuntimeError(f"no meshes in {blend}")
    return meshes


def append_gold_material() -> bpy.types.Material:
    with bpy.data.libraries.load(str(GOLD_BLEND), link=False) as (data_from, data_to):
        names = [n for n in data_from.materials if n and not n.startswith(".")]
        preferred = [n for n in names if "brushed gold" in n.lower() or "gold metal" in n.lower()]
        name = (preferred or names)[0]
        log(f"  append material {name!r}")
        data_to.materials = [name]
    mat = data_to.materials[0]
    if mat is None:
        raise RuntimeError("failed to append Brushed gold metal")
    return mat


def prepare_material(mat: bpy.types.Material) -> None:
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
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
        if node.type == "OUTPUT_MATERIAL":
            disp = node.inputs.get("Displacement")
            if not disp:
                continue
            for link in list(nt.links):
                if link.to_socket == disp:
                    nt.links.remove(link)


def downscale_and_pack() -> None:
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
        rgb = bpy.data.images.new(f"{img.name}_rgb", width=w, height=h, alpha=False)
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


def export_glb(path: Path, objects: list[bpy.types.Object]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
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
    if not GOLD_BLEND.exists():
        raise SystemExit(f"missing {GOLD_BLEND}")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)

    for src, filename in JOBS:
        if not src.exists():
            raise SystemExit(f"missing {src}")
        log(f"=== {filename}")
        clear_scene()
        meshes = append_meshes(src)
        mat = append_gold_material()
        prepare_material(mat)
        for obj in meshes:
            obj.data.materials.clear()
            obj.data.materials.append(mat)
            try:
                obj.data.calc_tangents()
            except Exception:
                pass
        downscale_and_pack()
        expand_grayscale_images()
        dest = OUT_DIR / filename
        export_glb(dest, meshes)
        public = PUBLIC_DIR / filename
        public.write_bytes(dest.read_bytes())
        log(f"  wrote {dest} ({dest.stat().st_size} bytes)")
        log(f"  wrote {public}")
    log("done")


if __name__ == "__main__":
    main()
