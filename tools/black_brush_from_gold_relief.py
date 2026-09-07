"""Black brushed finish = gold/silver Poliigon relief, slightly stronger brush."""

from __future__ import annotations

import math
import shutil
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "handle-glbs"
PUBLIC = ROOT / "client" / "public" / "models" / "finishes"
UPLOADS = ROOT / "server" / "static" / "uploads"

# Same maps gold/silver already share.
POLIIGON = ROOT / "textures"
SILVER_NORMAL = POLIIGON / "Poliigon_MetalSteelBrushed_7174_Normal.png"
SILVER_MR = (
    POLIIGON
    / "Poliigon_MetalSteelBrushed_7174_Metallic-Poliigon_MetalSteelBrushed_7174_Roughness.png"
)

BLACK = (0.02, 0.021, 0.023, 1.0)
# Gold catalog uses 0.95 — black brush wants a clearly stronger stroke.
NORMAL_STRENGTH = 1.55
TILES = 1.45
# Keep brush accent, dial gloss back a touch.
ROUGHNESS_MUL = 1.12
ROUGHNESS_ADD = 0.04

MESH_JOBS = (
    (Path("/home/dav/Загрузки/ruchka_golaya.blend"), "ruchka-matte-black.glb"),
    (Path("/home/dav/Загрузки/ruchka_pryamaya_golaya.blend"), "ruchka_pryamaya-matte-black.glb"),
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


def load_image(path: Path, name: str, non_color: bool) -> bpy.types.Image:
    img = bpy.data.images.load(str(path), check_existing=False)
    img.name = name
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    _ = len(img.pixels)
    if len(img.pixels) < 64:
        raise RuntimeError(f"empty image {path}")
    try:
        img.pack()
    except Exception:
        pass
    return img


def lift_orm_roughness(img: bpy.types.Image, mul: float, add: float) -> None:
    px = list(img.pixels)
    for i in range(0, len(px), 4):
        g = px[i + 1] * mul + add
        px[i + 1] = 0.0 if g < 0.0 else (1.0 if g > 1.0 else g)
    img.pixels = px
    img.update()


def build_black_brush_from_gold() -> bpy.types.Material:
    """Identical Poliigon stack as gold — deep black tint, stronger normal."""
    mat = bpy.data.materials.new("black-brushed-metal")
    mat.use_nodes = True
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (720, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (420, 0)
    bsdf.inputs["Base Color"].default_value = BLACK
    if "Anisotropic" in bsdf.inputs:
        bsdf.inputs["Anisotropic"].default_value = 0.68
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.48
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.04
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.38
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    tex_coord.location = (-520, 80)

    mr_img = load_image(SILVER_MR, "black-brush-mr", True)
    lift_orm_roughness(mr_img, mul=ROUGHNESS_MUL, add=ROUGHNESS_ADD)
    try:
        mr_img.pack()
    except Exception:
        pass

    mr = nt.nodes.new("ShaderNodeTexImage")
    mr.location = (-260, -40)
    mr.image = mr_img
    mr.extension = "REPEAT"
    nt.links.new(tex_coord.outputs["UV"], mr.inputs["Vector"])
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    sep.location = (40, -40)
    nt.links.new(mr.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    nrm_tex = nt.nodes.new("ShaderNodeTexImage")
    nrm_tex.location = (-260, 220)
    nrm_tex.image = load_image(SILVER_NORMAL, "black-brush-normal", True)
    nrm_tex.extension = "REPEAT"
    nt.links.new(tex_coord.outputs["UV"], nrm_tex.inputs["Vector"])
    nrm = nt.nodes.new("ShaderNodeNormalMap")
    nrm.location = (40, 220)
    nrm.inputs["Strength"].default_value = NORMAL_STRENGTH
    nt.links.new(nrm_tex.outputs["Color"], nrm.inputs["Color"])
    nt.links.new(nrm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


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


def load_mesh_from_blend(path: Path) -> bpy.types.Object:
    clear_scene()
    with bpy.data.libraries.load(str(path), link=False) as (src, dst):
        dst.objects = list(src.objects)
    mesh_objs = []
    for obj in dst.objects:
        if obj is None:
            continue
        bpy.context.collection.objects.link(obj)
        if obj.type == "MESH":
            mesh_objs.append(obj)
    if not mesh_objs:
        raise RuntimeError(f"no mesh in {path}")
    # Prefer largest mesh
    obj = max(mesh_objs, key=lambda o: len(o.data.vertices))
    for other in mesh_objs:
        if other != obj:
            bpy.data.objects.remove(other, do_unlink=True)
    return obj


def build_one(blend: Path, out_name: str) -> None:
    log(f"=== {out_name} from {blend.name}")
    if not blend.exists():
        raise FileNotFoundError(blend)
    if not SILVER_NORMAL.exists() or not SILVER_MR.exists():
        raise FileNotFoundError("Poliigon maps missing — same as gold relief")
    obj = load_mesh_from_blend(blend)
    unwrap_length_along_u(obj, TILES)
    mat = build_black_brush_from_gold()
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    dest = OUT / out_name
    OUT.mkdir(parents=True, exist_ok=True)
    export_glb(dest, obj)
    for folder in (PUBLIC, UPLOADS):
        folder.mkdir(parents=True, exist_ok=True)
        shutil.copy2(dest, folder / out_name)
    log(f"  wrote {dest} ({dest.stat().st_size} bytes)")


def main() -> None:
    for blend, out_name in MESH_JOBS:
        build_one(blend, out_name)
    log("done")


if __name__ == "__main__":
    main()
