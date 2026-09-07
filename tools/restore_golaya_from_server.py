"""Restore naked handle .blend files from Aug-27 production GLB mesh (pre hole-shift)."""

from __future__ import annotations

import shutil
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
SERVER = ROOT / "assets" / "handle-glbs" / "from-server"
DOWNLOADS = Path("/home/dav/Загрузки")
ASSETS = ROOT / "assets"

JOBS = (
    (SERVER / "ruchka-matte-black.glb", "ruchka", "ruchka_golaya.blend"),
    (
        SERVER / "ruchka_pryamaya-matte-black.glb",
        "ruchka_pryamaya",
        "ruchka_pryamaya_golaya.blend",
    ),
)


def log(msg: str) -> None:
    print(msg, flush=True)


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.objects):
        for block in list(coll):
            if getattr(block, "users", 1) == 0:
                try:
                    coll.remove(block)
                except Exception:
                    pass


def import_mesh(glb: Path, obj_name: str) -> bpy.types.Object:
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(glb))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"no mesh in {glb}")
    obj = max(meshes, key=lambda o: len(o.data.vertices))
    obj.name = obj_name
    obj.data.name = obj_name
    for other in meshes:
        if other != obj:
            bpy.data.objects.remove(other, do_unlink=True)
    for o in list(bpy.context.scene.objects):
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    obj.data.materials.clear()
    return obj


def save_blend(obj_name: str, filename: str) -> None:
    dest = DOWNLOADS / filename
    backup = ASSETS / filename
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest))
    shutil.copy2(dest, backup)
    log(f"  saved {dest} ({dest.stat().st_size} bytes) + assets backup")


def main() -> None:
    for glb, obj_name, blend_name in JOBS:
        if not glb.exists():
            raise FileNotFoundError(glb)
        log(f"=== restore {blend_name} from {glb.name}")
        import_mesh(glb, obj_name)
        save_blend(obj_name, blend_name)
    log("done — use improve_handle_finish_glbs.py to re-export finishes")


if __name__ == "__main__":
    main()
