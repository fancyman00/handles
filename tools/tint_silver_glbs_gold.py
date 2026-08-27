"""Clone silver GLBs, keep brush maps, replace albedo with a solid gold factor."""

from __future__ import annotations

import json
import shutil
import struct
from pathlib import Path

# Blendkit Brushed Gold (afcf6e96) group Base Color, linear.
BLENDKIT_GOLD = [0.8000000715255737, 0.40123042464256287, 0.1110798642039299, 1.0]
ROOT = Path("/home/dav/Видео/1/handles/assets/handle-glbs")
PUBLIC = Path("/home/dav/Видео/1/handles/client/public/models/finishes")
PAIRS = (
    ("ruchka-brushed-silver.glb", "ruchka-matte-gold.glb"),
    ("ruchka_pryamaya-brushed-silver.glb", "ruchka_pryamaya-matte-gold.glb"),
)


def parse_glb(data: bytes) -> tuple[dict, int]:
    json_len, _ = struct.unpack_from("<I4s", data, 12)
    js = json.loads(data[20 : 20 + json_len])
    return js, json_len


def pad4(b: bytes, fill: bytes = b" ") -> bytes:
    return b + fill * ((4 - (len(b) % 4)) % 4)


def tint(js: dict) -> None:
    js.pop("extensionsUsed", None)
    js.pop("extensionsRequired", None)
    for mat in js.get("materials", []):
        mat.pop("extensions", None)
        mat["name"] = "Lonso Brushed Gold"
        pbr = dict(mat.get("pbrMetallicRoughness") or {})
        pbr.pop("baseColorTexture", None)
        pbr["baseColorFactor"] = BLENDKIT_GOLD
        pbr["metallicFactor"] = 1.0
        pbr["roughnessFactor"] = 1.0
        mat["pbrMetallicRoughness"] = pbr
        normal = mat.get("normalTexture") or {"index": 0}
        normal["scale"] = 1.0
        mat["normalTexture"] = normal


def write_glb(src: bytes, js: dict, dest: Path) -> None:
    json_len, _ = struct.unpack_from("<I4s", src, 12)
    bin_off = 20 + json_len
    bin_chunk = src[bin_off:]
    json_bytes = pad4(json.dumps(js, separators=(",", ":")).encode())
    total = 12 + 8 + len(json_bytes) + len(bin_chunk)
    dest.write_bytes(
        struct.pack("<4sII", b"glTF", 2, total)
        + struct.pack("<I4s", len(json_bytes), b"JSON")
        + json_bytes
        + bin_chunk
    )


def main() -> None:
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for silver_name, gold_name in PAIRS:
        src_path = ROOT / silver_name
        src = src_path.read_bytes()
        js, _ = parse_glb(src)
        tint(js)
        dest = ROOT / gold_name
        write_glb(src, js, dest)
        shutil.copy2(dest, PUBLIC / gold_name)
        print(f"{silver_name} -> {gold_name} ({dest.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
