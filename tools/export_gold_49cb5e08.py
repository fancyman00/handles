"""Apply Blendkit Brushed Gold 49cb5e08 maps with afcf6e96 gold color."""

from __future__ import annotations

import math
from pathlib import Path

import bpy

GOLD_COLOR = (0.8000000715255737, 0.40123042464256287, 0.1110798642039299, 1.0)
GOLD_BLEND = Path(
    "/home/dav/Видео/1/handles/assets/blendkit-finishes/gold-brushed-49cb5e08/brushed-gold.blend"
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


def unwrap_length_along_u(obj: bpy.types.Object) -> None:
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


def prepare_gold(mat: bpy.types.Material) -> None:
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    drop = []
    for link in nt.links:
        to_bsdf = link.to_node == bsdf and link.to_socket.name in {
            "Base Color",
            "Emission Color",
            "Emission Strength",
            "Alpha",
        }
        to_disp = link.to_node.type == "OUTPUT_MATERIAL" and link.to_socket.name == "Displacement"
        if to_bsdf or to_disp:
            drop.append(link)
    for link in drop:
        nt.links.remove(link)
    bsdf.inputs["Base Color"].default_value = GOLD_COLOR
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    if "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = 0.0
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = 1.0
    nrm = next((n for n in nt.nodes if n.type == "NORMAL_MAP"), None)
    if nrm:
        nrm.inputs["Strength"].default_value = 1.0
    for node in nt.nodes:
        if node.type == "TEX_IMAGE":
            node.extension = "REPEAT"
        if node.type == "MAPPING":
            # Horizontal brush in the map follows U = handle length.
            node.inputs["Rotation"].default_value = (0.0, 0.0, 0.0)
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
        try:
            img.pack()
        except Exception:
            pass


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


def export_one(src: Path, obj_name: str, filename: str) -> None:
    log(f"=== {filename}")
    clear_scene()
    bpy.ops.wm.append(
        filepath=f"{src}/Object/{obj_name}",
        directory=f"{src}/Object/",
        filename=obj_name,
    )
    obj = bpy.data.objects[obj_name]
    unwrap_length_along_u(obj)
    with bpy.data.libraries.load(str(GOLD_BLEND), link=False) as (data_from, data_to):
        names = [n for n in data_from.materials if n and "brushed gold" in n.lower()]
        data_to.materials = [names[0] if names else data_from.materials[0]]
    mat = data_to.materials[0]
    prepare_gold(mat)
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    downscale_and_pack()
    try:
        obj.data.calc_tangents()
    except Exception:
        pass
    dest = OUT / filename
    export_glb(dest, obj)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    (PUBLIC / filename).write_bytes(dest.read_bytes())
    log(f"  wrote {dest} ({dest.stat().st_size} bytes)")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for src, name, filename in JOBS:
        export_one(src, name, filename)
    log("done")


if __name__ == "__main__":
    main()
