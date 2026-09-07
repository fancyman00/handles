"""Crisp black shagreen: deep flat color + high-res powder normal (PNG), dense UV."""

from __future__ import annotations

import math
import shutil
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "handle-glbs"
PUBLIC = ROOT / "client" / "public" / "models" / "finishes"
UPLOADS = ROOT / "server" / "static" / "uploads"

# Blendkit black powder — sharper orange-peel than painted_metal JPEG in prod GLB.
SHAGREEN_NORMAL = ROOT / "assets" / "blendkit-black-powder" / "maps" / "metal01_normal_opengl.jpg"
# Fallback
if not SHAGREEN_NORMAL.exists():
    SHAGREEN_NORMAL = ROOT / "textures" / "metal01_normal_opengl.jpg"

BLACK = (0.014, 0.0145, 0.0155, 1.0)
NORMAL_STRENGTH = 2.15
TILES = 2.4  # slightly larger peels so grain reads at catalog distance
ROUGHNESS = 0.36
METALLIC = 0.0
COAT_WEIGHT = 0.1
COAT_ROUGHNESS = 0.28

MESH_JOBS = (
    # This stack was previewed on shagreen and user called it the ideal brush — ship as brush.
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
    # Prefer PNG in glTF for crisp normals (no JPEG soap).
    img.file_format = "PNG"
    try:
        img.pack()
    except Exception:
        pass
    return img


def build_shagreen_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("black-shagreen-crisp")
    mat.use_nodes = True
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (560, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (280, 0)
    bsdf.inputs["Base Color"].default_value = BLACK
    bsdf.inputs["Metallic"].default_value = METALLIC
    bsdf.inputs["Roughness"].default_value = ROUGHNESS
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.4
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = COAT_WEIGHT
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = COAT_ROUGHNESS
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    tex_coord.location = (-460, 120)
    nrm_tex = nt.nodes.new("ShaderNodeTexImage")
    nrm_tex.location = (-240, 160)
    nrm_tex.image = load_image(SHAGREEN_NORMAL, "shagreen-normal", True)
    nrm_tex.extension = "REPEAT"
    nrm_tex.interpolation = "Smart"  # sharper than Linear for detail maps
    nt.links.new(tex_coord.outputs["UV"], nrm_tex.inputs["Vector"])
    nrm = nt.nodes.new("ShaderNodeNormalMap")
    nrm.location = (40, 160)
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
        # Force PNG so normal stays sharp in glTF.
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
    obj = max(mesh_objs, key=lambda o: len(o.data.vertices))
    for other in mesh_objs:
        if other != obj:
            bpy.data.objects.remove(other, do_unlink=True)
    return obj


def build_one(blend: Path, out_name: str) -> None:
    log(f"=== {out_name}")
    if not blend.exists():
        raise FileNotFoundError(blend)
    if not SHAGREEN_NORMAL.exists():
        raise FileNotFoundError(SHAGREEN_NORMAL)
    obj = load_mesh_from_blend(blend)
    unwrap_length_along_u(obj, TILES)
    mat = build_shagreen_material()
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    OUT.mkdir(parents=True, exist_ok=True)
    dest = OUT / out_name
    export_glb(dest, obj)
    for folder in (PUBLIC, UPLOADS):
        folder.mkdir(parents=True, exist_ok=True)
        shutil.copy2(dest, folder / out_name)
    log(f"  wrote {dest} ({dest.stat().st_size} bytes)")


def main() -> None:
    for blend, name in MESH_JOBS:
        build_one(blend, name)
    log("done")


if __name__ == "__main__":
    main()
