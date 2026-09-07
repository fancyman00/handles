"""Restore naked handle blends — do NOT auto-shift holes (breaks connected mesh).

Hole repositioning must be done manually in Blender on the source .blend
(move the hole cylinder / boolean), then re-export finish GLBs.

Usage:
  blender --background --python tools/center_handle_holes.py
  blender --background --python tools/restore_golaya_from_server.py
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESTORE = ROOT / "tools" / "restore_golaya_from_server.py"
BLENDER = shutil.which("blender") or "/snap/bin/blender"


def log(msg: str) -> None:
    print(msg, flush=True)


def main() -> None:
    log("Automated hole shifting breaks this mesh — restoring production geometry.")
    if not RESTORE.exists():
        raise FileNotFoundError(RESTORE)
    subprocess.check_call([BLENDER, "--background", "--python", str(RESTORE)])


if __name__ == "__main__":
    main()
