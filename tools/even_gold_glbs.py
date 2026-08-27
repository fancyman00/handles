"""Make gold GLBs a uniform wrap-paper color; keep only a clean linear brush normal."""

from __future__ import annotations

import json
import struct
from pathlib import Path

WRAP = [0.8895391821861267, 0.32890743017196655, 0.0795690044760704, 1.0]
ROOT = Path("/home/dav/Видео/1/handles/assets/handle-glbs")
PUBLIC = Path("/home/dav/Видео/1/handles/client/public/models/finishes")
FILES = ("ruchka-matte-gold.glb", "ruchka_pryamaya-matte-gold.glb")


def parse_glb(data: bytes) -> tuple[dict, bytes]:
    json_len, _ = struct.unpack_from("<I4s", data, 12)
    js = json.loads(data[20 : 20 + json_len])
    bin_off = 20 + json_len
    bin_len, _ = struct.unpack_from("<I4s", data, bin_off)
    blob = data[bin_off + 8 : bin_off + 8 + bin_len]
    return js, blob


def pad4(b: bytes, fill: bytes) -> bytes:
    return b + fill * ((4 - (len(b) % 4)) % 4)


def used_view_indices(js: dict) -> set[int]:
    used: set[int] = set()
    for acc in js.get("accessors", []):
        if "bufferView" in acc:
            used.add(acc["bufferView"])
        sparse = acc.get("sparse") or {}
        for key in ("indices", "values"):
            view = (sparse.get(key) or {}).get("bufferView")
            if view is not None:
                used.add(view)
    for image in js.get("images", []):
        if "bufferView" in image:
            used.add(image["bufferView"])
    return used


def rebuild(js: dict, blob: bytes, keep_views: set[int]) -> bytes:
    old_views = js.get("bufferViews", [])
    remap: dict[int, int] = {}
    parts: list[bytes] = []
    cursor = 0
    new_views = []
    for old_idx, view in enumerate(old_views):
        if old_idx not in keep_views:
            continue
        start = view.get("byteOffset", 0)
        data = blob[start : start + view["byteLength"]]
        remap[old_idx] = len(new_views)
        new_view = dict(view)
        new_view["byteOffset"] = cursor
        new_view["byteLength"] = len(data)
        new_views.append(new_view)
        parts.append(data)
        pad = (4 - (len(data) % 4)) % 4
        if pad:
            parts.append(b"\x00" * pad)
        cursor += len(data) + pad

    def retarget(idx: int) -> int:
        return remap[idx]

    for acc in js.get("accessors", []):
        if "bufferView" in acc:
            acc["bufferView"] = retarget(acc["bufferView"])
        sparse = acc.get("sparse") or {}
        for key in ("indices", "values"):
            block = sparse.get(key)
            if block and "bufferView" in block:
                block["bufferView"] = retarget(block["bufferView"])
    for image in js.get("images", []):
        if "bufferView" in image:
            image["bufferView"] = retarget(image["bufferView"])

    js["bufferViews"] = new_views
    new_blob = b"".join(parts)
    js["buffers"] = [{"byteLength": len(new_blob)}]
    json_bytes = pad4(json.dumps(js, separators=(",", ":")).encode("utf-8"), b" ")
    bin_bytes = pad4(new_blob, b"\x00")
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    return (
        struct.pack("<4sII", b"glTF", 2, total)
        + struct.pack("<I4s", len(json_bytes), b"JSON")
        + json_bytes
        + struct.pack("<I4s", len(bin_bytes), b"BIN\x00")
        + bin_bytes
    )


def even_gold(js: dict) -> set[int]:
    """Uniform wrap-paper gold: no photo maps. Powder-coat PBR, not a mirror."""
    js.pop("extensionsUsed", None)
    js.pop("extensionsRequired", None)
    js.pop("images", None)
    js.pop("textures", None)
    js.pop("samplers", None)

    for mat in js.get("materials", []):
        mat.pop("extensions", None)
        mat.pop("normalTexture", None)
        mat.pop("occlusionTexture", None)
        mat.pop("emissiveTexture", None)
        mat["pbrMetallicRoughness"] = {
            "baseColorFactor": WRAP,
            "metallicFactor": 0.82,
            "roughnessFactor": 0.48,
        }

    return used_view_indices(js)


def main() -> None:
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for name in FILES:
        path = ROOT / name
        src = path.read_bytes()
        js, blob = parse_glb(src)
        keep = even_gold(js)
        out = rebuild(js, blob, keep)
        path.write_bytes(out)
        (PUBLIC / name).write_bytes(out)
        print(f"{name}: {len(src)} -> {len(out)}")


if __name__ == "__main__":
    main()
