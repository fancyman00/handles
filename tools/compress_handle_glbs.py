"""OPTIONAL size trim for finish GLBs.

Prefer `tools/improve_handle_finish_glbs.py` (PNG data maps). Running this script
re-encodes every embedded image as JPEG ~82, which flattens normal/roughness
brush detail — only use when you explicitly need smaller files.
"""

from __future__ import annotations

import io
import json
import struct
from pathlib import Path

from PIL import Image

ROOT = Path("/home/dav/Видео/1/handles/assets/handle-glbs")
MAX_TEX = 2048
JPEG_QUALITY = 82
TARGETS = [
    "ruchka-brushed-silver.glb",
    "ruchka_pryamaya-brushed-silver.glb",
    "ruchka-matte-gold.glb",
    "ruchka_pryamaya-matte-gold.glb",
]


def parse_glb(data: bytes) -> tuple[dict, bytes]:
    json_len, json_type = struct.unpack_from("<I4s", data, 12)
    js = json.loads(data[20 : 20 + json_len])
    bin_off = 20 + json_len
    bin_len, _ = struct.unpack_from("<I4s", data, bin_off)
    blob = data[bin_off + 8 : bin_off + 8 + bin_len]
    return js, blob


def pad4(b: bytes) -> bytes:
    return b + (b" " * ((4 - (len(b) % 4)) % 4))


def pad4_bin(b: bytes) -> bytes:
    return b + (b"\x00" * ((4 - (len(b) % 4)) % 4))


def compress_image(raw: bytes, mime: str) -> tuple[bytes, str]:
    img = Image.open(io.BytesIO(raw))
    img = img.convert("RGB")
    w, h = img.size
    if max(w, h) > MAX_TEX:
        scale = MAX_TEX / max(w, h)
        img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=JPEG_QUALITY, optimize=True)
    return out.getvalue(), "image/jpeg"


def strip_texture_transform(js: dict) -> None:
    js.pop("extensionsUsed", None)
    js.pop("extensionsRequired", None)

    def clean(node: dict) -> None:
        if not isinstance(node, dict):
            return
        ext = node.get("extensions")
        if isinstance(ext, dict) and "KHR_texture_transform" in ext:
            ext.pop("KHR_texture_transform", None)
            if not ext:
                node.pop("extensions", None)
        for value in node.values():
            if isinstance(value, dict):
                clean(value)
            elif isinstance(value, list):
                for item in value:
                    if isinstance(item, dict):
                        clean(item)

    for material in js.get("materials", []):
        clean(material)


def rebuild(js: dict, blob: bytes) -> bytes:
    views = js.get("bufferViews", [])
    images = js.get("images", [])
    replacements: dict[int, bytes] = {}
    for image in images:
        view_idx = image.get("bufferView")
        if view_idx is None:
            continue
        view = views[view_idx]
        start = view.get("byteOffset", 0)
        raw = blob[start : start + view["byteLength"]]
        try:
            new_raw, mime = compress_image(raw, image.get("mimeType") or "image/jpeg")
        except Exception as exc:
            print("  skip image", image.get("name"), exc)
            continue
        image["mimeType"] = mime
        replacements[view_idx] = new_raw

    parts: list[bytes] = []
    cursor = 0
    for idx, view in enumerate(views):
        data = replacements.get(idx)
        if data is None:
            start = view.get("byteOffset", 0)
            data = blob[start : start + view["byteLength"]]
        view["byteOffset"] = cursor
        view["byteLength"] = len(data)
        parts.append(data)
        pad = (4 - (len(data) % 4)) % 4
        if pad:
            parts.append(b"\x00" * pad)
        cursor += len(data) + pad

    new_blob = b"".join(parts)
    js["buffers"] = [{"byteLength": len(new_blob)}]
    json_bytes = pad4(json.dumps(js, separators=(",", ":")).encode("utf-8"))
    bin_bytes = pad4_bin(new_blob)
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    header = struct.pack("<4sII", b"glTF", 2, total)
    json_chunk = struct.pack("<I4s", len(json_bytes), b"JSON") + json_bytes
    bin_chunk = struct.pack("<I4s", len(bin_bytes), b"BIN\x00") + bin_bytes
    return header + json_chunk + bin_chunk


def main() -> None:
    for name in TARGETS:
        path = ROOT / name
        if not path.exists():
            print("missing", path)
            continue
        src = path.read_bytes()
        js, blob = parse_glb(src)
        strip_texture_transform(js)
        out = rebuild(js, blob)
        path.write_bytes(out)
        public = Path("/home/dav/Видео/1/handles/client/public/models/finishes") / name
        if public.parent.exists():
            public.write_bytes(out)
        print(f"{name}: {len(src)} -> {len(out)}")


if __name__ == "__main__":
    main()
