"""Bake Blendkit Brushed gold (afcf6e96) onto the naked handles. Local files only."""

from __future__ import annotations

import math
from pathlib import Path

import bpy

GOLD_BLEND = Path(
    "/home/dav/Видео/1/handles/assets/blendkit-finishes/gold-brushed-afcf6e96/brushed-gold.blend"
)
OUT = Path("/home/dav/Видео/1/handles/assets/handle-glbs")
PUBLIC = Path("/home/dav/Видео/1/handles/client/public/models/finishes")
NATIVE_GOLD = (0.8000000715255737, 0.40123042464256287, 0.1110798642039299, 1.0)
BAKE_SIZE = 2048
# UV U = length, V = around. Tiny U scale + high V scale → lines along the bar.
MAP_SCALE = (0.01, 70.0, 1.0)
BRUSH_SCALE = 15.0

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
        bpy.data.objects,
        bpy.data.cameras,
        bpy.data.lights,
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


def unwrap_length_u(obj: bpy.types.Object) -> None:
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
            uv[li].uv = (length, around)


def append_brushed_gold() -> bpy.types.Material:
    with bpy.data.libraries.load(str(GOLD_BLEND), link=False) as (src, dst):
        names = [n for n in src.materials if n and "brushed gold" in n.lower()]
        dst.materials = [names[0] if names else src.materials[0]]
    mat = dst.materials[0]
    if mat is None:
        raise RuntimeError("missing Brushed gold")
    group = next(n for n in mat.node_tree.nodes if n.type == "GROUP")
    group.inputs["Base Color"].default_value = NATIVE_GOLD
    group.inputs["Brush Scale"].default_value = BRUSH_SCALE
    ng = group.node_tree
    mapping = next(n for n in ng.nodes if n.type == "MAPPING")
    texcoord = next(n for n in ng.nodes if n.type == "TEX_COORD")
    for link in list(ng.links):
        if link.to_node is mapping and link.to_socket == mapping.inputs["Vector"]:
            ng.links.remove(link)
    ng.links.new(texcoord.outputs["UV"], mapping.inputs["Vector"])
    mapping.inputs["Scale"].default_value = MAP_SCALE
    mapping.inputs["Rotation"].default_value = (0.0, 0.0, 0.0)
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    return mat


def collapse_along_u(img: bpy.types.Image, contrast: float = 1.7) -> None:
    """Keep V-only grain (brush along length). Drop leftover 2D Voronoi blobs."""
    w, h = img.size
    px = list(img.pixels)
    means: list[float] = []
    for y in range(h):
        row = 0.0
        base = y * w * 4
        for x in range(w):
            row += px[base + x * 4]
        means.append(row / w)
    centre = sum(means) / max(len(means), 1)
    for y, raw in enumerate(means):
        value = max(0.0, min(1.0, centre + (raw - centre) * contrast))
        base = y * w * 4
        for x in range(w):
            o = base + x * 4
            px[o] = px[o + 1] = px[o + 2] = value
            px[o + 3] = 1.0
    img.pixels[:] = px


def bake_roughness(obj: bpy.types.Object, mat: bpy.types.Material) -> bpy.types.Image:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False

    img = bpy.data.images.new(f"{obj.name}_gold_rough", BAKE_SIZE, BAKE_SIZE, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    nodes = mat.node_tree.nodes
    bake_node = nodes.new("ShaderNodeTexImage")
    bake_node.image = img
    bake_node.select = True
    nodes.active = bake_node

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.bake(type="ROUGHNESS", margin=8, use_clear=True)
    collapse_along_u(img)
    img.pack()
    return img


def make_export_material(rough: bpy.types.Image) -> bpy.types.Material:
    mat = bpy.data.materials.new("Lonso Brushed Gold")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = rough
    tex.interpolation = "Smart"
    tex.extension = "REPEAT"
    bsdf.inputs["Base Color"].default_value = NATIVE_GOLD
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 1.0
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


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


def run_job(src: Path, obj_name: str, filename: str) -> Path:
    log(f"=== {filename}")
    clear_scene()
    bpy.ops.wm.append(
        filepath=f"{src}/Object/{obj_name}",
        directory=f"{src}/Object/",
        filename=obj_name,
    )
    obj = bpy.data.objects[obj_name]
    unwrap_length_u(obj)
    src_mat = append_brushed_gold()
    obj.data.materials.clear()
    obj.data.materials.append(src_mat)
    try:
        obj.data.calc_tangents()
    except Exception:
        pass
    rough = bake_roughness(obj, src_mat)
    export_mat = make_export_material(rough)
    obj.data.materials.clear()
    obj.data.materials.append(export_mat)
    dest = OUT / filename
    export_glb(dest, obj)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    (PUBLIC / filename).write_bytes(dest.read_bytes())
    log(f"  wrote {dest} ({dest.stat().st_size} bytes)")
    return dest


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for src, name, filename in JOBS:
        if not src.exists():
            raise SystemExit(f"missing {src}")
        run_job(src, name, filename)
    log("done")


if __name__ == "__main__":
    main()
