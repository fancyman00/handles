from pathlib import Path

import bpy

out = Path("/home/dav/Видео/1/handles/assets/blendkit-black-powder/maps")
out.mkdir(parents=True, exist_ok=True)

print("materials", [m.name for m in bpy.data.materials])
for m in bpy.data.materials:
    if not m.node_tree:
        continue
    print("MAT", m.name)
    for n in m.node_tree.nodes:
        extra = ""
        if n.type == "TEX_IMAGE" and n.image:
            extra = f" img={n.image.name!r} packed={bool(n.image.packed_file)} size={list(n.image.size)}"
        if n.type == "BSDF_PRINCIPLED":
            extra = " metal=%s rough=%s" % (
                n.inputs.get("Metallic").default_value,
                n.inputs.get("Roughness").default_value,
            )
        print(" ", n.type, n.name, extra)
    print("LINKS")
    for l in m.node_tree.links:
        print("  ", f"{l.from_node.name}.{l.from_socket.name} -> {l.to_node.name}.{l.to_socket.name}")

print("images:")
for i in bpy.data.images:
    print(" ", i.name, list(i.size), "packed", bool(i.packed_file), (i.filepath or "")[-90:])
    if not i.packed_file:
        continue
    safe = "".join(c if c.isalnum() or c in "._-" else "_" for c in i.name)
    dest = out / (safe if Path(safe).suffix else f"{safe}.png")
    i.filepath_raw = str(dest)
    i.file_format = "PNG"
    i.save()
    print("  saved", dest, dest.stat().st_size)
