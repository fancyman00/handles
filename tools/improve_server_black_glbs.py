"""Tune production black GLBs — keep maps, bake darken/gloss into pixels for glTF."""

from __future__ import annotations

import math
import shutil
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT / "assets" / "handle-glbs" / "from-server"
OUT = ROOT / "assets" / "handle-glbs"
PUBLIC = ROOT / "client" / "public" / "models" / "finishes"

JOBS = (
    ("ruchka-matte-black.glb", "brush"),
    ("ruchka-matte-black-premium.glb", "shagreen"),
    ("ruchka_pryamaya-matte-black.glb", "brush"),
    ("ruchka_pryamaya-matte-black-premium.glb", "shagreen"),
)


def log(msg: str) -> None:
    print(msg, flush=True)


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (
        bpy.data.meshes,
        bpy.data.objects,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.node_groups,
    ):
        for block in list(coll):
            if getattr(block, "users", 1) == 0:
                try:
                    coll.remove(block)
                except Exception:
                    pass


def unwrap_length_along_u(obj: bpy.types.Object, tiles: float) -> None:
    mesh = obj.data
    mw = obj.matrix_world
    pts = [mw @ v.co for v in mesh.vertices]
    xs, ys, zs = [p.x for p in pts], [p.y for p in pts], [p.z for p in pts]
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
            uv[li].uv = (length * tiles, around * tiles)


def unlink(nt, node, name: str) -> None:
    sock = node.inputs.get(name)
    if not sock:
        return
    for link in list(nt.links):
        if link.to_socket == sock:
            nt.links.remove(link)


def find_bsdf(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def find_normal_map(mat):
    return next((n for n in mat.node_tree.nodes if n.type == "NORMAL_MAP"), None)


def find_tex_image_feeding(nt, socket):
    """Walk upstream to the first TEX_IMAGE (through Mix/Math/Separate/etc.)."""
    if not socket or not socket.is_linked:
        return None
    visited = set()
    stack = [socket.links[0].from_node]
    while stack:
        node = stack.pop()
        if node in visited:
            continue
        visited.add(node)
        if node.type == "TEX_IMAGE" and node.image:
            return node
        for inp in node.inputs:
            if inp.is_linked:
                stack.append(inp.links[0].from_node)
    return None


def ensure_pixels(img: bpy.types.Image) -> None:
    if img.packed_file is None and img.filepath:
        try:
            img.unpack(method="USE_ORIGINAL")
        except Exception:
            pass
    # Force decode
    _ = len(img.pixels)
    if len(img.pixels) < 64:
        raise RuntimeError(f"empty pixels for {img.name}")


def pack_jpeg(img: bpy.types.Image, quality: int = 90) -> None:
    """Keep edited pixels; pack as JPEG without reload (reload was wiping edits)."""
    ensure_pixels(img)
    try:
        if img.packed_file:
            img.unpack(method="USE_LOCAL")
    except Exception:
        pass
    img.file_format = "JPEG"
    settings = bpy.context.scene.render.image_settings
    prev_fmt, prev_q = settings.file_format, settings.quality
    try:
        settings.file_format = "JPEG"
        settings.quality = quality
        tmp = f"/tmp/handles_{img.name.replace('/', '_')}.jpg"
        img.filepath_raw = tmp
        img.save()
        img.pack()
    finally:
        settings.file_format = prev_fmt
        settings.quality = prev_q


def crush_albedo_pixels(img: bpy.types.Image, black, fac: float) -> None:
    """Mix texture toward deep black in-place so glTF keeps the darkened map."""
    ensure_pixels(img)
    px = list(img.pixels)
    inv = 1.0 - fac
    br, bg, bb = black[0], black[1], black[2]
    for i in range(0, len(px), 4):
        px[i] = px[i] * inv + br * fac
        px[i + 1] = px[i + 1] * inv + bg * fac
        px[i + 2] = px[i + 2] * inv + bb * fac
    img.pixels = px
    img.update()
    pack_jpeg(img)


def bias_orm_roughness(img: bpy.types.Image, mul: float, add: float) -> None:
    """glTF ORM: R unused/AO, G roughness, B metal. Bias G only."""
    ensure_pixels(img)
    px = list(img.pixels)
    for i in range(0, len(px), 4):
        g = px[i + 1] * mul + add
        px[i + 1] = 0.0 if g < 0.0 else (1.0 if g > 1.0 else g)
    img.pixels = px
    img.update()
    pack_jpeg(img)


def reconnect_direct(nt, bsdf, sock_name: str, tex_node) -> None:
    unlink(nt, bsdf, sock_name)
    if tex_node is None:
        return
    out = tex_node.outputs.get("Color") or tex_node.outputs[0]
    nt.links.new(out, bsdf.inputs[sock_name])


def set_coat(bsdf, weight: float, roughness: float):
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = weight
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = roughness


def tune_brush(mat) -> None:
    nt = mat.node_tree
    bsdf = find_bsdf(mat)
    base_tex = find_tex_image_feeding(nt, bsdf.inputs["Base Color"])
    rough_tex = find_tex_image_feeding(nt, bsdf.inputs["Roughness"])
    if base_tex and base_tex.image:
        crush_albedo_pixels(base_tex.image, (0.018, 0.019, 0.021), fac=0.88)
        reconnect_direct(nt, bsdf, "Base Color", base_tex)
    if rough_tex and rough_tex.image:
        bias_orm_roughness(rough_tex.image, mul=0.72, add=0.05)
        # Metallic/Roughness often share ORM via Separate Color — leave links;
        # only bias pixels. If Roughness is direct Color, reconnect Color.
        if bsdf.inputs["Roughness"].is_linked:
            from_node = bsdf.inputs["Roughness"].links[0].from_node
            if from_node.type == "TEX_IMAGE":
                reconnect_direct(nt, bsdf, "Roughness", rough_tex)
    nrm = find_normal_map(mat)
    if nrm:
        nrm.inputs["Strength"].default_value = 0.38
    if not bsdf.inputs["Metallic"].is_linked:
        bsdf.inputs["Metallic"].default_value = 0.08
    if "Specular IOR Level" in bsdf.inputs and not bsdf.inputs["Specular IOR Level"].is_linked:
        bsdf.inputs["Specular IOR Level"].default_value = 0.52
    if "Anisotropic" in bsdf.inputs:
        bsdf.inputs["Anisotropic"].default_value = 0.35
    set_coat(bsdf, weight=0.1, roughness=0.32)
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"


def bias_orm_channels(
    img: bpy.types.Image,
    *,
    rough_mul: float,
    rough_add: float,
    metal_mul: float = 1.0,
    metal_max: float = 1.0,
) -> None:
    """glTF ORM: G roughness, B metal."""
    ensure_pixels(img)
    px = list(img.pixels)
    for i in range(0, len(px), 4):
        g = px[i + 1] * rough_mul + rough_add
        px[i + 1] = 0.0 if g < 0.0 else (1.0 if g > 1.0 else g)
        b = px[i + 2] * metal_mul
        if b > metal_max:
            b = metal_max
        px[i + 2] = 0.0 if b < 0.0 else b
    img.pixels = px
    img.update()
    pack_jpeg(img)


def tune_shagreen(mat) -> None:
    nt = mat.node_tree
    bsdf = find_bsdf(mat)
    base_tex = find_tex_image_feeding(nt, bsdf.inputs["Base Color"])
    rough_tex = find_tex_image_feeding(nt, bsdf.inputs["Roughness"])
    if base_tex and base_tex.image:
        # Crush hard — mid-gray diffuse reads as light metal under catalog HDRI.
        crush_albedo_pixels(base_tex.image, (0.006, 0.0065, 0.007), fac=0.94)
        reconnect_direct(nt, bsdf, "Base Color", base_tex)
    if rough_tex and rough_tex.image:
        # Higher roughness + low metal → black paint grain, not silver flash.
        bias_orm_channels(
            rough_tex.image,
            rough_mul=0.85,
            rough_add=0.08,
            metal_mul=0.22,
            metal_max=0.1,
        )
    if not bsdf.inputs["Metallic"].is_linked:
        bsdf.inputs["Metallic"].default_value = 0.02
    nrm = find_normal_map(mat)
    if nrm:
        nrm.inputs["Strength"].default_value = 1.2
    if "Specular IOR Level" in bsdf.inputs and not bsdf.inputs["Specular IOR Level"].is_linked:
        bsdf.inputs["Specular IOR Level"].default_value = 0.35
    set_coat(bsdf, weight=0.08, roughness=0.4)
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"


def pack_images() -> None:
    for img in bpy.data.images:
        try:
            img.pack()
        except Exception:
            pass


def export_glb(path: Path, obj: bpy.types.Object) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        obj.data.calc_tangents()
    except Exception:
        pass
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
        bpy.ops.export_scene.gltf(**kwargs, export_image_format="AUTO")
    except TypeError:
        bpy.ops.export_scene.gltf(**kwargs)


def improve_one(filename: str, kind: str) -> None:
    src = SRC_DIR / filename
    log(f"=== {filename} ({kind})")
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(src))
    obj = next(o for o in bpy.data.objects if o.type == "MESH")
    tiles = 1.7 if kind == "brush" else 2.6
    unwrap_length_along_u(obj, tiles)
    mat = obj.data.materials[0]
    if kind == "brush":
        tune_brush(mat)
    else:
        tune_shagreen(mat)
    pack_images()
    dest = OUT / filename
    export_glb(dest, obj)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    shutil.copy2(dest, PUBLIC / filename)
    log(f"  wrote {dest} ({dest.stat().st_size} bytes)")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for filename, kind in JOBS:
        improve_one(filename, kind)
    log("done")


if __name__ == "__main__":
    main()
