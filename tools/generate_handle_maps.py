"""Generate tileable brushed/shagreen maps inside Blender (numpy, no Cycles)."""

from __future__ import annotations

import math
from pathlib import Path

import bpy
import numpy as np

ROOT = Path("/home/dav/Видео/1/handles")
OUT = ROOT / "client" / "public" / "materials" / "ruchka"
SIZE = 1024


def hash2(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    n = np.sin(x * 127.1 + y * 311.7) * 43758.5453
    return n - np.floor(n)


def noise(u: np.ndarray, v: np.ndarray) -> np.ndarray:
    x = np.floor(u)
    y = np.floor(v)
    fx = u - x
    fy = v - y
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    n00 = hash2(x, y)
    n10 = hash2(x + 1, y)
    n01 = hash2(x, y + 1)
    n11 = hash2(x + 1, y + 1)
    return (n00 * (1 - fx) + n10 * fx) * (1 - fy) + (n01 * (1 - fx) + n11 * fx) * fy


def fbm(u: np.ndarray, v: np.ndarray, octaves: int = 4) -> np.ndarray:
    value = np.zeros_like(u)
    amp = 0.5
    freq = 1.0
    for _ in range(octaves):
        value += amp * noise(u * freq, v * freq)
        amp *= 0.5
        freq *= 2.03
    return value


def height_to_normal(height: np.ndarray, strength: float) -> np.ndarray:
    dx = np.gradient(height, axis=1)
    dy = np.gradient(height, axis=0)
    nx = -dx * strength
    ny = -dy * strength
    nz = np.ones_like(height)
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx /= length
    ny /= length
    nz /= length
    return np.stack(
        [
            nx * 0.5 + 0.5,
            ny * 0.5 + 0.5,
            nz * 0.5 + 0.5,
        ],
        axis=-1,
    )


def save_png(path: Path, rgb: np.ndarray, is_data: bool) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img = bpy.data.images.new(path.stem, width=SIZE, height=SIZE, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
    rgba = np.ones((SIZE, SIZE, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(rgba.reshape(-1))
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()
    print("wrote", path)


def brushed_maps() -> None:
    """Fine longitudinal brush: U = length, V = around profile.

    Match photo refs: shallow satin scratches along the extrusion, not wood grain.
    """
    y, x = np.mgrid[0:SIZE, 0:SIZE]
    u = x / (SIZE - 1)
    v = y / (SIZE - 1)
    # Tiny lateral warp only — large fbm breakup reads as wood.
    warp = (fbm(u * 2.0, v * 3.5, 3) - 0.5) * 0.012
    fine = np.sin((v * 1400 + warp) * math.tau) * 0.28
    ultra = np.sin((v * 3200 + warp * 1.7) * math.tau) * 0.1
    hair = (noise(u * 28, v * 1100) - 0.5) * 0.07
    chatter = (fbm(u * 18, v * 1.5, 3) - 0.5) * 0.03
    height = fine + ultra + hair + chatter
    save_png(OUT / "brushed-normal.png", height_to_normal(height, 4.2), True)
    rough = np.clip(0.44 + fine * 0.035 + hair * 0.05, 0.34, 0.56)
    save_png(OUT / "brushed-roughness.png", np.stack([rough] * 3, axis=-1), True)


def shagreen_maps() -> None:
    y, x = np.mgrid[0:SIZE, 0:SIZE]
    u = x / (SIZE - 1) * 48
    v = y / (SIZE - 1) * 48
    height = fbm(u, v, 5) * 0.7 + noise(u * 3.4, v * 3.4) * 0.3
    save_png(OUT / "shagreen-normal.png", height_to_normal(height, 7.5), True)
    rough = np.clip(0.55 + (height - 0.5) * 0.28, 0.4, 0.82)
    save_png(OUT / "shagreen-roughness.png", np.stack([rough] * 3, axis=-1), True)


if __name__ == "__main__":
    brushed_maps()
    shagreen_maps()
    print("HANDLE_MAPS_DONE")
