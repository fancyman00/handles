"""Gold wrap-paper color + Blendkit brushed-silver maps on the naked handles."""

from __future__ import annotations

import math
from pathlib import Path

import bpy

WRAP = (0.8895391821861267, 0.32890743017196655, 0.0795690044760704, 1.0)
SILVER_BLEND = Path(
    "/home/dav/Видео/1/handles/assets/blendkit-finishes/silver-brushed/silver-brushed.blend"
)
OUT = Path("/home/dav/Видео/1/handles/assets/handle-glbs")
PUBLIC = Path("/home/dav/Видео/1/handles/client/public/models/finishes")
MAX_TEX = 2048

JOBS = (
    (Path("/home/dav/Загрузки/ruchka_golaya.blend"), "ruchka", "ruchka-matte-gold.glb"),
    (
        Path("/home/dav/Загрузки/ruchka_pryamaya_golaya.blend"),
        "ruchka_pryamaya",
        "ruchka_pryamaya-matte-gold.glb",
    ),
)


def log(msg: str) -> None:
    print(msg, flush=True)


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (
        bpy.data.meshes,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.node_groups,
        bpy.data.cameras,
        bpy.data.lights,
        bpy.data.textures,
    ):
        for block in list(coll):
            if getattr(block, "users", 1) == 0:
                try:
                    coll.remove(block)
                except Exception:
                    pass


def unwrap_length_along_u(obj: bpy.types.Object) -> None:
    """U along length, V around the profile. Seam on the back (min Y)."""
    mesh = obj.data
    mw = obj.matrix_world
    pts = [mw @ vert.co for vert in mesh.vertices]
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    xmin, xmax = min(xs), max(xs)
    yc = 0.5 * (min(ys) + max(ys))
    zc = 0.5 * (min(zs) + max(zs))
    dx = max(xmax - xmin, 1e-9)
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv = mesh.uv_layers.active.data
    tau = 2.0 * math.pi
    for poly in mesh.polygons:
        poly.use_smooth = True
        for li in range(poly.loop_start, poly.loop_start + poly.loop_total):
            co = mw @ mesh.vertices[mesh.loops[li].vertex_index].co
            length = (co.x - xmin) / dx
            around = ((math.atan2(co.z - zc, co.y - yc) + math.pi) % tau) / tau
            # Same UV as the live silver GLBs: U along length, V a strip around the profile.
            uv[li].uv = (length, 0.35 + around * 0.30)


def tint_silver_gold(mat: bpy.types.Material) -> None:
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    nt = mat.node_tree
    if not nt:
        return
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    drop = [
        link
        for link in nt.links
        if (link.to_node == bsdf and link.to_socket == bsdf.inputs["Base Color"])
        or (link.to_node.type == "OUTPUT_MATERIAL" and link.to_socket.name == "Displacement")
    ]
    for link in drop:
        nt.links.remove(link)
    bsdf.inputs["Base Color"].default_value = WRAP
    nrm = next((n for n in nt.nodes if n.type == "NORMAL_MAP"), None)
    if nrm:
        nrm.inputs["Strength"].default_value = 0.85
    for node in nt.nodes:
        if node.type == "TEX_IMAGE":
            node.extension = "REPEAT"
        if node.type == "MAPPING":
            # Metal010 grain is horizontal in the photo; rotate so it follows the handle length.
            node.inputs["Rotation"].default_value = (0.0, 0.0, 1.57079632679)
            node.inputs["Scale"].default_value = (1.0, 1.0, 1.0)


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


def export_glb(path: Path, obj: bpy.types.Object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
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


def export_one(src: Path, obj_name: str, filename: str) -> Path:
    log(f"=== {filename}")
    clear_scene()
    bpy.ops.wm.append(
        filepath=f"{src}/Object/{obj_name}",
        directory=f"{src}/Object/",
        filename=obj_name,
    )
    obj = bpy.data.objects[obj_name]
    unwrap_length_along_u(obj)
    with bpy.data.libraries.load(str(SILVER_BLEND), link=False) as (data_from, data_to):
        if "Brushed Silver Metal" not in (data_from.materials or []):
            raise RuntimeError(list(data_from.materials))
        data_to.materials = ["Brushed Silver Metal"]
    mat = data_to.materials[0]
    tint_silver_gold(mat)
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    downscale_and_pack()
    expand_grayscale_images()
    try:
        obj.data.calc_tangents()
    except Exception:
        pass
    dest = OUT / filename
    export_glb(dest, obj)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    public = PUBLIC / filename
    public.write_bytes(dest.read_bytes())
    log(f"  wrote {dest} ({dest.stat().st_size} bytes)")
    return dest


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for src, obj_name, filename in JOBS:
        export_one(src, obj_name, filename)
    log("done")


if __name__ == "__main__":
    main()
