"""Rebuild metal finish GLBs for catalog: aluminum brush, clean UV, PNG maps."""

from __future__ import annotations

import math
import shutil
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "handle-glbs"
PUBLIC = ROOT / "client" / "public" / "models" / "finishes"
MAX_TEX = 2048

# Cool anodized aluminum — detail lives in normal + roughness, not noisy albedo.
ALUMINUM_COLOR = (0.58, 0.595, 0.61, 1.0)
GOLD_COLOR = (0.8000000715255737, 0.40123042464256287, 0.1110798642039299, 1.0)
BLACK_BRUSH_COLOR = (0.035, 0.037, 0.040, 1.0)
BLACK_SHAGREEN_COLOR = (0.028, 0.029, 0.032, 1.0)
WHITE_MATTE_COLOR = (0.82, 0.805, 0.76, 1.0)

# Blendkit silver-brushed.blend packs Metal010/3_Color under marketing names — skip it.
POLIIGON = ROOT / "textures"
POWDER = ROOT / "assets" / "blendkit-black-powder" / "maps"
SILVER_NORMAL = POLIIGON / "Poliigon_MetalSteelBrushed_7174_Normal.png"
SILVER_MR = (
    POLIIGON
    / "Poliigon_MetalSteelBrushed_7174_Metallic-Poliigon_MetalSteelBrushed_7174_Roughness.png"
)
PAINT_NORMAL = POLIIGON / "painted_metal_normal_opengl.jpg"
SHAGREEN_NORMAL = POWDER / "metal01_normal_opengl.jpg"
GOLD_BLEND = ROOT / "assets" / "blendkit-finishes" / "gold-brushed-49cb5e08" / "brushed-gold.blend"

JOBS = (
    (Path("/home/dav/Загрузки/ruchka_golaya.blend"), "ruchka"),
    (Path("/home/dav/Загрузки/ruchka_pryamaya_golaya.blend"), "ruchka_pryamaya"),
)

FINISHES = (
    ("brushed-silver", None, "silver"),
    ("matte-gold", None, "gold"),
    ("matte-black", None, "black-brush"),
    ("matte-black-premium", None, "black-shagreen"),
    ("matte-white", None, "white-matte"),
)

TILES = {
    "silver": 1.45,
    "gold": 1.45,
    "black-brush": 1.45,
    "black-shagreen": 3.2,
    "white-matte": 1.35,
}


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


def unwrap_length_along_u(obj: bpy.types.Object, u_tiles: float = 1.0, v_tiles: float = 1.0) -> None:
    """U = length, V = around the section — brush lines follow the handle."""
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
            uv[li].uv = (length * u_tiles, around * v_tiles)


def append_material(blend: Path, prefer: str) -> bpy.types.Material:
    with bpy.data.libraries.load(str(blend), link=False) as (data_from, data_to):
        names = [n for n in data_from.materials if n]
        preferred = [n for n in names if prefer in n.lower()]
        pick = preferred[0] if preferred else names[0]
        log(f"  append {pick!r} from {blend.name}")
        data_to.materials = [pick]
    mat = data_to.materials[0]
    if mat is None:
        raise RuntimeError(f"failed to append material from {blend}")
    return mat


def unlink_socket(nt: bpy.types.NodeTree, node: bpy.types.Node, name: str) -> None:
    sock = node.inputs.get(name)
    if not sock:
        return
    for link in list(nt.links):
        if link.to_socket == sock:
            nt.links.remove(link)


def load_image(path: Path, name: str, non_color: bool) -> bpy.types.Image:
    """Load and pack texture; keep real pixel data (no broken empty re-copy)."""
    import tempfile

    # check_existing=False avoids reusing a stale empty datablock from a prior export.
    img = bpy.data.images.load(str(path), check_existing=False)
    img.name = name
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    # Touch pixels to force Blender to decode the file into memory.
    try:
        if len(img.pixels) < 64:
            raise RuntimeError("empty pixels")
    except Exception as exc:
        raise RuntimeError(f"image failed to load: {path}") from exc
    # JPEG sources → temporary PNG so glTF AUTO keeps sharper normals.
    if path.suffix.lower() in {".jpg", ".jpeg"}:
        tmp = Path(tempfile.gettempdir()) / f"handles-{name}.png"
        img.filepath_raw = str(tmp)
        img.file_format = "PNG"
        img.save()
        bpy.data.images.remove(img)
        img = bpy.data.images.load(str(tmp), check_existing=False)
        img.name = name
        img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
        if len(img.pixels) < 64:
            raise RuntimeError(f"png rewrite failed: {path}")
    try:
        img.pack()
    except Exception:
        pass
    w, h = img.size
    if w < 64 or h < 64:
        raise RuntimeError(f"image too small after load: {path} -> {w}x{h}")
    return img


def lift_orm_roughness(img: bpy.types.Image, mul: float = 1.2, add: float = 0.03) -> None:
    """Bake anodized roughness lift into glTF ORM green channel (keeps R/B)."""
    px = list(img.pixels)
    for i in range(0, len(px), 4):
        g = px[i + 1] * mul + add
        px[i + 1] = 0.0 if g < 0.0 else (1.0 if g > 1.0 else g)
    img.pixels = px
    img.update()


def build_brushed_metal_material(
    name: str,
    color: tuple[float, float, float, float],
    *,
    anisotropic: float = 0.6,
    normal_strength: float = 0.95,
    roughness_mul: float = 1.2,
    roughness_add: float = 0.03,
    coat_weight: float = 0.0,
    coat_roughness: float = 0.3,
) -> bpy.types.Material:
    """Same fine Poliigon brush for silver/gold — detail in normal + roughness."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (720, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (420, 0)
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = 1.0
    if "Anisotropic" in bsdf.inputs:
        bsdf.inputs["Anisotropic"].default_value = anisotropic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.5
    if coat_weight > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        if "Coat Roughness" in bsdf.inputs:
            bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    tex_coord.location = (-520, 80)

    mr_img = load_image(SILVER_MR, f"{name}-mr", True)
    lift_orm_roughness(mr_img, mul=roughness_mul, add=roughness_add)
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
    nrm_tex.image = load_image(SILVER_NORMAL, f"{name}-normal", True)
    nrm_tex.extension = "REPEAT"
    nt.links.new(tex_coord.outputs["UV"], nrm_tex.inputs["Vector"])
    nrm = nt.nodes.new("ShaderNodeNormalMap")
    nrm.location = (40, 220)
    nrm.inputs["Strength"].default_value = normal_strength
    nt.links.new(nrm_tex.outputs["Color"], nrm.inputs["Color"])
    nt.links.new(nrm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def build_silver_material() -> bpy.types.Material:
    return build_brushed_metal_material("brushed-aluminum", ALUMINUM_COLOR)


def build_gold_material() -> bpy.types.Material:
    # Same Poliigon stack as silver, slightly stronger brush so gold reads tactile.
    return build_brushed_metal_material(
        "brushed-gold",
        GOLD_COLOR,
        anisotropic=0.65,
        normal_strength=1.18,
        roughness_mul=1.25,
        roughness_add=0.035,
    )


def build_paint_material(
    name: str,
    color: tuple[float, float, float, float],
    metallic: float,
    roughness: float,
    normal_path: Path | None,
    normal_strength: float,
    anisotropic: float = 0.0,
    specular: float = 0.35,
    coat_weight: float = 0.0,
    coat_roughness: float = 0.4,
) -> bpy.types.Material:
    """Powder / paint finish: flat albedo + optional micro normal."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (560, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (280, 0)
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Anisotropic" in bsdf.inputs:
        bsdf.inputs["Anisotropic"].default_value = anisotropic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if normal_path is not None:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        tex_coord.location = (-460, 120)
        nrm_tex = nt.nodes.new("ShaderNodeTexImage")
        nrm_tex.location = (-240, 160)
        nrm_tex.image = load_image(normal_path, f"{name}-normal", True)
        nrm_tex.extension = "REPEAT"
        nt.links.new(tex_coord.outputs["UV"], nrm_tex.inputs["Vector"])
        nrm = nt.nodes.new("ShaderNodeNormalMap")
        nrm.location = (40, 160)
        nrm.inputs["Strength"].default_value = normal_strength
        nt.links.new(nrm_tex.outputs["Color"], nrm.inputs["Color"])
        nt.links.new(nrm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def build_black_brush_material() -> bpy.types.Material:
    # Same Poliigon brush as gold/silver — deep black tint, slightly stronger relief.
    return build_brushed_metal_material(
        "black-brushed-metal",
        BLACK_BRUSH_COLOR,
        anisotropic=0.68,
        normal_strength=1.55,
        roughness_mul=1.12,
        roughness_add=0.04,
        coat_weight=0.04,
        coat_roughness=0.38,
    )


def build_black_shagreen_material() -> bpy.types.Material:
    # Crisp powder orange-peel: flat black + dense high-res normal (no soft diffuse).
    return build_paint_material(
        "black-shagreen-powder",
        BLACK_SHAGREEN_COLOR,
        metallic=0.03,
        roughness=0.42,
        normal_path=SHAGREEN_NORMAL,
        normal_strength=1.55,
        anisotropic=0.0,
        specular=0.4,
        coat_weight=0.06,
        coat_roughness=0.45,
    )


def build_white_matte_material() -> bpy.types.Material:
    return build_paint_material(
        "white-matte-powder",
        WHITE_MATTE_COLOR,
        metallic=0.02,
        roughness=0.66,
        normal_path=PAINT_NORMAL,
        normal_strength=0.32,
        anisotropic=0.0,
    )


def prepare_gold(mat: bpy.types.Material) -> None:
    """Legacy Blendkit path — prefer build_gold_material() for catalog GLBs."""
    if hasattr(mat, "displacement_method"):
        mat.displacement_method = "BUMP"
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    for link in list(nt.links):
        to_bsdf = link.to_node == bsdf and link.to_socket.name in {
            "Base Color",
            "Emission Color",
            "Emission Strength",
            "Alpha",
        }
        to_disp = link.to_node.type == "OUTPUT_MATERIAL" and link.to_socket.name == "Displacement"
        if to_bsdf or to_disp:
            nt.links.remove(link)
    bsdf.inputs["Base Color"].default_value = GOLD_COLOR
    if "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = 0.0
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = 1.0
    if "Anisotropic" in bsdf.inputs:
        bsdf.inputs["Anisotropic"].default_value = 0.4
    nrm = next((n for n in nt.nodes if n.type == "NORMAL_MAP"), None)
    if nrm:
        nrm.inputs["Strength"].default_value = 0.85
    for node in list(nt.nodes):
        if node.type == "TEX_IMAGE":
            node.extension = "REPEAT"
        if node.type != "MAPPING":
            continue
        incoming = [l for l in nt.links if l.to_node == node]
        outgoing = [l for l in nt.links if l.from_node == node]
        src = incoming[0].from_socket if incoming else None
        targets = [l.to_socket for l in outgoing]
        for link in incoming + outgoing:
            nt.links.remove(link)
        if src:
            for sock in targets:
                nt.links.new(src, sock)
        nt.nodes.remove(node)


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
    # AUTO keeps normals/roughness as PNG — JPEG flattens brush detail.
    try:
        bpy.ops.export_scene.gltf(**kwargs, export_image_format="AUTO")
    except TypeError:
        try:
            bpy.ops.export_scene.gltf(**kwargs, export_image_format="PNG")
        except TypeError:
            bpy.ops.export_scene.gltf(**kwargs)


def export_one(src: Path, obj_name: str, finish_id: str, blend: Path | None, kind: str) -> None:
    filename = f"{obj_name}-{finish_id}.glb"
    log(f"=== {filename}")
    clear_scene()
    bpy.ops.wm.append(
        filepath=f"{src}/Object/{obj_name}",
        directory=f"{src}/Object/",
        filename=obj_name,
    )
    obj = bpy.data.objects[obj_name]
    tiles = TILES.get(kind, 1.2)
    unwrap_length_along_u(obj, u_tiles=tiles, v_tiles=tiles)
    if kind == "silver":
        mat = build_silver_material()
    elif kind == "gold":
        mat = build_gold_material()
    elif kind == "black-brush":
        mat = build_black_brush_material()
    elif kind == "black-shagreen":
        mat = build_black_shagreen_material()
    elif kind == "white-matte":
        mat = build_white_matte_material()
    else:
        raise SystemExit(f"unknown finish kind {kind}")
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
    shutil.copy2(dest, PUBLIC / filename)
    log(f"  wrote {dest} ({dest.stat().st_size} bytes)")


def main(only: set[str] | None = None) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for src, name in JOBS:
        if not src.exists():
            raise SystemExit(f"missing {src}")
        for finish_id, blend, kind in FINISHES:
            if only is not None and finish_id not in only:
                continue
            if blend is not None and not blend.exists():
                raise SystemExit(f"missing {blend}")
            if kind in {"silver", "gold", "black-brush"} and (
                not SILVER_NORMAL.exists() or not SILVER_MR.exists()
            ):
                raise SystemExit("missing Poliigon brushed maps")
            if kind == "black-shagreen" and not SHAGREEN_NORMAL.exists():
                raise SystemExit("missing shagreen normal")
            if kind == "white-matte" and not PAINT_NORMAL.exists():
                raise SystemExit("missing paint normal")
            export_one(src, name, finish_id, blend, kind)
    log("done")


if __name__ == "__main__":
    main()
