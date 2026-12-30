"""
AG-25 drone-layout rebuild (v3). Builds only ag25.glb.

  blender -b --factory-startup --python assets/blender/build_ag25_v3.py -- <repo_root> <raw_glb_dir>

Keeps the drop-in contract: same file name, +Y up, origin at base centre,
1 unit = 1 m in the file, emissive node names the app drives
(GasLights, MastLights, AviationLights, Flame_Core, Flame_Tip, Pilot, SodiumLights).
Layout follows the 21 Dec 2026 drone overhead and the AG-25 element notes.
"""
import bpy
import math
import os
import sys
from mathutils import Vector

_argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
sys.path.insert(0, os.path.join(os.path.abspath(_argv[0] if _argv else os.getcwd()), "assets", "blender"))
import plant_style as STYLE

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
ROOT = os.path.abspath(argv[0] if argv else os.getcwd())
RAW = os.path.abspath(argv[1] if len(argv) > 1 else os.path.join(ROOT, "public", "models"))
os.makedirs(RAW, exist_ok=True)
PREV = os.path.join(ROOT, "assets", "blender", "previews", "v3")
os.makedirs(PREV, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Process pad, file units. Long axis east-west. Origin at pad centre.
PAD_L = 11.0
PAD_W = 7.4
PAD_H = 0.12


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


def rgba(h):
    return (*srgb(h), 1.0)


MATS = {}
TEX_DIR = os.path.join(ROOT, "assets", "blender", "textures_v3")
os.makedirs(TEX_DIR, exist_ok=True)


def concrete_webp():
    """Small procedural concrete map so the GLB carries a WebP texture like the other field models."""
    path = os.path.join(TEX_DIR, "ag25_concrete.webp")
    if os.path.exists(path):
        return path
    import numpy as np

    n = 256
    rng = np.random.default_rng(25)
    noise = rng.random((n, n))
    base = np.zeros((n, n, 4), np.float32)
    # Match the v2 concrete #77736b, with only a light grain so the pad stays the shared floor colour.
    tone = 0.42 + 0.04 * noise
    base[..., 0] = tone * 0.98
    base[..., 1] = tone * 0.94
    base[..., 2] = tone * 0.88
    base[..., 3] = 1.0
    img = bpy.data.images.new("ag25_concrete", n, n, alpha=True)
    img.pixels = base.reshape(-1).tolist()
    img.filepath_raw = path
    img.file_format = "WEBP"
    try:
        img.save(filepath=path, quality=80)
    except TypeError:
        img.save()
    return path


def apply_concrete_map(material):
    path = concrete_webp()
    nt = material.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(path)
    tex.image.colorspace_settings.name = "sRGB"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    # Keep a box projection so the joined pad still shows grain.
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (0.35, 0.35, 0.35)
    nt.links.new(coord.outputs["Object"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    tex.projection = "BOX"
    tex.projection_blend = 0.2


def mat(name, hexcol, rough=0.55, metal=0.0, emit=None, emit_str=0.0, alpha=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgba(hexcol)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = rgba(emit)
        b.inputs["Emission Strength"].default_value = emit_str
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(m, attr, val)
            except Exception:
                pass
    MATS[name] = m
    return m


def link(ob, col):
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    col.objects.link(ob)
    return ob


def box(col, name, size, loc, material, rotz=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = size
    ob.rotation_euler[2] = rotz
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    ob.data.materials.append(material)
    return link(ob, col)


def cyl(col, name, r, h, loc, material, axis="Z", segs=16):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=segs, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    if axis == "X":
        ob.rotation_euler[1] = math.pi / 2
    elif axis == "Y":
        ob.rotation_euler[0] = math.pi / 2
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    ob.data.materials.append(material)
    return link(ob, col)


def cone(col, name, r1, r2, h, loc, material, segs=12):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=h, vertices=segs, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(material)
    return link(ob, col)


def sphere(col, name, r, loc, material, segs=12):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=segs, ring_count=8, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(material)
    return link(ob, col)


def rounded_slab(col, name, length, width, height, loc, material, radius=0.55, segs=6):
    """Axis-aligned slab with quarter-circle corners, built as a prism."""
    hx, hy = length / 2, width / 2
    r = min(radius, hx - 0.05, hy - 0.05)
    pts = []
    corners = (
        (hx - r, hy - r, 0.0),
        (-hx + r, hy - r, math.pi / 2),
        (-hx + r, -hy + r, math.pi),
        (hx - r, -hy + r, 3 * math.pi / 2),
    )
    for cx, cy, a0 in corners:
        for i in range(segs + 1):
            a = a0 + (math.pi / 2) * i / segs
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    mesh = bpy.data.meshes.new(name)
    verts = [(x, y, 0.0) for x, y in pts] + [(x, y, height) for x, y in pts]
    n = len(pts)
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    ob = bpy.data.objects.new(name, mesh)
    ob.location = loc
    ob.data.materials.append(material)
    col.objects.link(ob)
    return ob


def pipe(col, name, a, b, r, material, segs=8):
    a, b = Vector(a), Vector(b)
    d = b - a
    length = d.length
    if length < 1e-4:
        return None
    mid = (a + b) / 2
    ob = cyl(col, name, r, length, mid, material, segs=segs)
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = d.to_track_quat("Z", "Y")
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    ob.select_set(False)
    return ob


def rail_run(col, prefix, x0, x1, y, z, material, posts=6):
    box(col, prefix + "_rail", (abs(x1 - x0), 0.03, 0.03), ((x0 + x1) / 2, y, z), material)
    for i in range(posts):
        t = i / max(1, posts - 1)
        x = x0 + (x1 - x0) * t
        box(col, f"{prefix}_post{i}", (0.03, 0.03, 0.28), (x, y, z - 0.28), material)


def stairs(col, prefix, x, y, z0, z1, material, along="Y"):
    steps = 6
    rise = (z1 - z0) / steps
    for i in range(steps):
        if along == "Y":
            box(col, f"{prefix}_st{i}", (0.28, 0.12, 0.03), (x, y + i * 0.12, z0 + i * rise), material)
        else:
            box(col, f"{prefix}_st{i}", (0.12, 0.28, 0.03), (x + i * 0.12, y, z0 + i * rise), material)
    if along == "Y":
        box(col, prefix + "_hr", (0.03, 0.72, 0.03), (x + 0.16, y + 0.3, z1 + 0.12), material)
    else:
        box(col, prefix + "_hr", (0.72, 0.03, 0.03), (x + 0.3, y + 0.16, z1 + 0.12), material)


def rack_bay(col, prefix, x, y, z, length, width, pipes, axis="X"):
    steel = mat("SteelDark", "#4b5157", 0.5, 0.55)
    galv = mat("Galv", "#b7bec4", 0.38, 0.85)
    yellow = mat("RailYellow", "#d4a017", 0.45, 0.15)
    n = max(3, int(length / 0.85) + 1)
    for i in range(n):
        t = i / (n - 1)
        if axis == "X":
            px, py = x + t * length, y
            for s, tag in ((-1, "L"), (1, "R")):
                box(col, f"{prefix}_leg{tag}{i}", (0.07, 0.07, z), (px, py + s * width / 2, 0), steel)
                box(col, f"{prefix}_foot{tag}{i}", (0.16, 0.16, 0.06), (px, py + s * width / 2, 0), steel)
                box(col, f"{prefix}_knee{tag}{i}", (0.04, 0.22, 0.04), (px, py + s * (width / 2 - 0.12), z - 0.18), steel)
            box(col, f"{prefix}_beam{i}", (0.08, width + 0.08, 0.08), (px, py, z), steel)
            box(col, f"{prefix}_brace{i}", (0.035, width * 0.72, 0.035), (px, py, z * 0.48), steel)
        else:
            px, py = x, y + t * length
            for s, tag in ((-1, "L"), (1, "R")):
                box(col, f"{prefix}_leg{tag}{i}", (0.07, 0.07, z), (px + s * width / 2, py, 0), steel)
                box(col, f"{prefix}_foot{tag}{i}", (0.16, 0.16, 0.06), (px + s * width / 2, py, 0), steel)
            box(col, f"{prefix}_beam{i}", (width + 0.08, 0.08, 0.08), (px, py, z), steel)
    for k, (pr, pmat) in enumerate(pipes):
        off = -width / 2 + 0.1 + k * ((width - 0.2) / max(1, len(pipes) - 1))
        if axis == "X":
            cyl(col, f"{prefix}_p{k}", pr, length, (x + length / 2, y + off, z + 0.08 + pr), pmat, axis="X", segs=10)
            cyl(col, f"{prefix}_p2{k}", pr * 0.75, length, (x + length / 2, y + off, z + 0.28 + pr), pmat, axis="X", segs=8)
        else:
            cyl(col, f"{prefix}_p{k}", pr, length, (x + off, y + length / 2, z + 0.08 + pr), pmat, axis="Y", segs=10)
    if axis == "X":
        rail_run(col, prefix + "_yr", x, x + length, y - width / 2 - 0.08, z + 0.34, yellow, posts=max(4, n))
        rail_run(col, prefix + "_yl", x, x + length, y + width / 2 + 0.08, z + 0.34, yellow, posts=max(4, n))
        for i, t in enumerate((0.18, 0.5, 0.82)):
            cx = x + length * t
            box(col, f"{prefix}_xing{i}", (0.22, width + 0.28, 0.04), (cx, y, z + 0.36), yellow)
    else:
        box(col, prefix + "_yr", (0.03, length, 0.03), (x - width / 2 - 0.08, y + length / 2, z + 0.34), yellow)
        box(col, prefix + "_yl", (0.03, length, 0.03), (x + width / 2 + 0.08, y + length / 2, z + 0.34), yellow)


def finfan(col, prefix, x, y, nx, ny, elevated):
    galv = mat("Galv", "#b7bec4", 0.38, 0.85)
    dark = mat("SteelDark", "#4b5157", 0.5, 0.55)
    louvre = mat("Louvre", "#8d959c", 0.42, 0.7)
    cell_x, cell_y = 0.28, 0.32
    sx, sy = nx * cell_x, ny * cell_y
    z0 = 0.78 if elevated else 0.34
    for ix in range(nx + 1):
        for iy in (0, ny):
            px = x - sx / 2 + ix * cell_x
            py = y - sy / 2 + iy * cell_y
            box(col, f"{prefix}_leg{ix}_{iy}", (0.045, 0.045, z0), (px, py, 0.12), dark)
            box(col, f"{prefix}_ft{ix}_{iy}", (0.1, 0.1, 0.04), (px, py, 0.12), dark)
    for iy in range(ny):
        py = y - sy / 2 + (iy + 0.5) * cell_y
        box(col, f"{prefix}_brL{iy}", (0.03, cell_y * 0.65, 0.03), (x - sx / 2, py, z0 * 0.5), dark)
        box(col, f"{prefix}_brR{iy}", (0.03, cell_y * 0.65, 0.03), (x + sx / 2, py, z0 * 0.5), dark)
    box(col, prefix + "_deck", (sx + 0.1, sy + 0.1, 0.07), (x, y, z0), galv)
    cyl(col, prefix + "_hdrA", 0.035, sy, (x - sx / 2 - 0.04, y, z0 + 0.02), galv, axis="Y", segs=8)
    cyl(col, prefix + "_hdrB", 0.035, sy, (x + sx / 2 + 0.04, y, z0 + 0.02), galv, axis="Y", segs=8)
    for i in range(nx):
        for j in range(ny):
            cx = x - sx / 2 + (i + 0.5) * cell_x
            cy = y - sy / 2 + (j + 0.5) * cell_y
            box(col, f"{prefix}_c{i}_{j}", (cell_x - 0.035, cell_y - 0.035, 0.045), (cx, cy, z0 + 0.07), louvre)
            for k in range(4):
                box(col, f"{prefix}_l{i}_{j}_{k}", (cell_x - 0.07, 0.012, 0.016), (cx, cy - 0.1 + k * 0.065, z0 + 0.11), dark)
            cyl(col, f"{prefix}_fan{i}_{j}", 0.07, 0.02, (cx, cy, z0 - 0.02), dark, segs=10)


def column_plain(col, x, y, h):
    grey = mat("PaintGrey", "#9aa1a6", 0.48, 0.25)
    yellow = mat("RailYellow", "#d4a017", 0.45, 0.15)
    dark = mat("SteelDark", "#4b5157", 0.5, 0.55)
    cyl(col, "col_plain", 0.22, h, (x, y, PAD_H + h / 2), grey, segs=18)
    cone(col, "col_plain_top", 0.22, 0.08, 0.28, (x, y, PAD_H + h + 0.1), grey, segs=16)
    for i, zh in enumerate((1.3, 2.3, 3.3, 4.2)):
        if zh < h - 0.2:
            cyl(col, f"col_plain_ring{i}", 0.34, 0.04, (x, y, PAD_H + zh), yellow, segs=16)
            cyl(col, f"col_plain_rail{i}", 0.36, 0.03, (x, y, PAD_H + zh + 0.22), yellow, segs=16)
    box(col, "col_plain_ladder", (0.04, 0.12, h - 0.3), (x + 0.26, y, PAD_H), dark)


def column_lattice(col, x, y, h):
    grey = mat("PaintGrey", "#9aa1a6", 0.48, 0.25)
    steel = mat("SteelDark", "#4b5157", 0.5, 0.55)
    yellow = mat("RailYellow", "#d4a017", 0.45, 0.15)
    cyl(col, "col_lat", 0.16, h, (x, y, PAD_H + h / 2), grey, segs=14)
    s = 0.38
    for sx in (-s, s):
        for sy in (-s, s):
            box(col, f"col_lat_leg{sx}{sy}", (0.05, 0.05, h), (x + sx, y + sy, PAD_H), steel)
    for zh in (0.8, 1.8, 2.8, 3.6):
        if zh < h:
            box(col, f"col_lat_bx{zh}", (s * 2, 0.04, 0.04), (x, y - s, PAD_H + zh), steel)
            box(col, f"col_lat_bx2{zh}", (s * 2, 0.04, 0.04), (x, y + s, PAD_H + zh), steel)
            box(col, f"col_lat_by{zh}", (0.04, s * 2, 0.04), (x - s, y, PAD_H + zh), steel)
            box(col, f"col_lat_by2{zh}", (0.04, s * 2, 0.04), (x + s, y, PAD_H + zh), steel)
            box(col, f"col_lat_plat{zh}", (s * 2 + 0.1, s * 2 + 0.1, 0.03), (x, y, PAD_H + zh), yellow)
            pipe(col, f"col_lat_d1{zh}", (x - s, y - s, PAD_H + zh), (x + s, y + s, PAD_H + min(h, zh + 0.9)), 0.015, steel, segs=5)
            pipe(col, f"col_lat_d2{zh}", (x + s, y - s, PAD_H + zh), (x - s, y + s, PAD_H + min(h, zh + 0.9)), 0.015, steel, segs=5)


def white_unit(col, prefix, x, y):
    white = mat("RoofWhite", "#e6e8ea", 0.42, 0.08)
    wall = mat("WallGrey", "#c5c9cc", 0.5, 0.12)
    steel = mat("SteelDark", "#4b5157", 0.5, 0.55)
    red = mat("PipeRed", "#a33a32", 0.45, 0.2)
    for sx in (-0.24, 0.24):
        for sy in (-0.46, 0.46):
            box(col, f"{prefix}_leg{sx}{sy}", (0.06, 0.06, 0.7), (x + sx, y + sy, PAD_H), steel)
    box(col, prefix + "_body", (0.62, 1.15, 0.85), (x, y, PAD_H + 0.7), wall)
    box(col, prefix + "_roof", (0.68, 1.22, 0.08), (x, y, PAD_H + 1.55), white)
    box(col, prefix + "_seam", (0.03, 1.22, 0.03), (x, y, PAD_H + 1.62), wall)
    for i in range(12):
        box(col, f"{prefix}_rib{i}", (0.68, 0.025, 0.02), (x, y - 0.52 + i * 0.095, PAD_H + 1.62), white)
    box(col, prefix + "_red", (0.55, 0.035, 0.035), (x, y - 0.72, PAD_H + 0.95), red)
    cyl(col, prefix + "_drop", 0.03, 0.7, (x + 0.18, y - 0.85, PAD_H + 0.7), galv := mat("Galv", "#b7bec4", 0.38, 0.85), segs=8)
    cyl(col, prefix + "_run", 0.03, 0.9, (x + 0.18, y - 1.25, PAD_H + 0.42), mat("PipeRed", "#a33a32", 0.45, 0.2), axis="Y", segs=8)


def process_train(col, prefix, x, y):
    dark = mat("SteelDark", "#4b5157", 0.5, 0.55)
    blue = mat("EquipBlue", "#2f5f8a", 0.42, 0.25)
    white = mat("PaintWhite", "#d5d8da", 0.46, 0.12)
    red = mat("PipeRed", "#a33a32", 0.45, 0.2)
    yellow = mat("RailYellow", "#d4a017", 0.45, 0.15)
    box(col, prefix + "_skid", (0.9, 1.7, 0.08), (x, y, PAD_H), dark)
    box(col, prefix + "_top", (0.62, 0.42, 0.38), (x, y + 0.58, PAD_H + 0.08), dark)
    box(col, prefix + "_deck", (0.78, 0.7, 0.03), (x, y + 0.15, PAD_H + 0.42), mat("Galv", "#b7bec4", 0.38, 0.85))
    for i, dx in enumerate((-0.22, 0.0, 0.22)):
        cyl(col, f"{prefix}_v{i}", 0.09, 0.62, (x + dx, y - 0.28, PAD_H + 0.4), blue if i != 1 else white, segs=12)
        cyl(col, f"{prefix}_noz{i}", 0.03, 0.22, (x + dx, y - 0.28, PAD_H + 0.78), white, segs=8)
    for i, yy in enumerate((-0.05, 0.12, 0.28)):
        box(col, f"{prefix}_red{i}", (0.72, 0.03, 0.03), (x, y + yy, PAD_H + 0.58), red)
    cyl(col, prefix + "_hdr", 0.035, 1.2, (x - 0.38, y, PAD_H + 0.5), mat("Galv", "#b7bec4", 0.38, 0.85), axis="Y", segs=8)
    stairs(col, prefix, x + 0.4, y - 0.78, PAD_H, PAD_H + 0.55, yellow, along="Y")
    box(col, prefix + "_rail", (0.7, 0.03, 0.03), (x, y + 0.15, PAD_H + 0.62), yellow)


def blue_skid(col, prefix, x, y):
    pad = mat("Concrete", "#8a8478", 0.88, 0.0)
    blue = mat("EquipBlue", "#1f4f86", 0.4, 0.3)
    grey = mat("Galv", "#b7bec4", 0.38, 0.85)
    box(col, prefix + "_pad", (0.62, 1.45, 0.08), (x, y, PAD_H), pad)
    cyl(col, prefix + "_unit", 0.15, 1.05, (x, y, PAD_H + 0.28), blue, axis="Y", segs=14)
    sphere(col, prefix + "_capA", 0.15, (x, y - 0.52, PAD_H + 0.28), blue, segs=10)
    sphere(col, prefix + "_capB", 0.15, (x, y + 0.52, PAD_H + 0.28), blue, segs=10)
    cyl(col, prefix + "_pipe", 0.04, 1.15, (x + 0.2, y, PAD_H + 0.4), grey, axis="Y", segs=8)
    cyl(col, prefix + "_riser", 0.03, 0.35, (x + 0.2, y + 0.4, PAD_H + 0.4), grey, segs=8)
    box(col, prefix + "_plat", (0.26, 0.26, 0.03), (x - 0.16, y + 0.48, PAD_H + 0.42), grey)
    box(col, prefix + "_rail", (0.26, 0.03, 0.03), (x - 0.16, y + 0.6, PAD_H + 0.58), mat("RailYellow", "#d4a017", 0.45, 0.15))


def h_vessel(col, x, y):
    grey = mat("PaintGrey", "#9aa1a6", 0.48, 0.25)
    steel = mat("SteelDark", "#4b5157", 0.5, 0.55)
    cyl(col, "h_vessel", 0.28, 1.7, (x, y, PAD_H + 0.55), grey, axis="Y", segs=16)
    sphere(col, "h_vessel_a", 0.28, (x, y - 0.85, PAD_H + 0.55), grey, segs=12)
    sphere(col, "h_vessel_b", 0.28, (x, y + 0.85, PAD_H + 0.55), grey, segs=12)
    for sy in (-0.55, 0.55):
        box(col, f"h_saddle{sy}", (0.46, 0.14, 0.32), (x, y + sy, PAD_H), steel)
        box(col, f"h_foot{sy}", (0.56, 0.22, 0.06), (x, y + sy, PAD_H), steel)
    cyl(col, "h_noz", 0.05, 0.28, (x + 0.28, y, PAD_H + 0.7), grey, axis="X", segs=8)
    cyl(col, "h_pipe", 0.04, 1.1, (x + 0.7, y, PAD_H + 0.7), mat("Galv", "#b7bec4", 0.38, 0.85), axis="X", segs=8)
    cyl(col, "h_drop", 0.04, 0.45, (x, y + 0.95, PAD_H + 0.55), grey, segs=8)


def shed(col, prefix, x, y, sx=0.45, sy=0.35):
    white = mat("RoofWhite", "#e6e8ea", 0.42, 0.08)
    wall = mat("WallGrey", "#c5c9cc", 0.5, 0.12)
    box(col, prefix + "_w", (sx, sy, 0.32), (x, y, PAD_H), wall)
    box(col, prefix + "_r", (sx + 0.04, sy + 0.04, 0.04), (x, y, PAD_H + 0.32), white)


def valve(col, name, x, y, z, material):
    cyl(col, name + "_w", 0.045, 0.016, (x, y, z), material, segs=10)
    cyl(col, name + "_s", 0.012, 0.08, (x, y, z - 0.04), material, segs=6)


def add_zoom_density(col):
    """Visible pipe and equipment density from the 0011_Z zoom, kept inside the current footprint."""
    galv = mat("Galv", "#b7bec4", 0.38, 0.85)
    grey = mat("PaintGrey", "#9aa1a6", 0.48, 0.25)
    steel = mat("SteelDark", "#4b5157", 0.5, 0.55)
    red = mat("PipeRed", "#a33a32", 0.45, 0.2)
    blue = mat("EquipBlue", "#1f4f86", 0.4, 0.3)
    yellow = mat("RailYellow", "#d4a017", 0.45, 0.15)
    white = mat("PaintWhite", "#d5d8da", 0.46, 0.12)
    rack_y = 1.31

    # Third tier of smaller rack lines, plus shoes so the pipes sit on the beams.
    for k, off in enumerate((-0.32, -0.16, 0.0, 0.16, 0.32)):
        cyl(col, f"rack_t3_{k}", 0.016, 9.2, (-0.05, rack_y + off, 1.58), galv if k % 2 == 0 else red, axis="X", segs=8)
    for i, x in enumerate((-4.4, -3.5, -2.6, -1.7, -0.8, 0.1, 1.0, 1.9, 2.8, 3.7, 4.4)):
        box(col, f"rack_shoe{i}", (0.08, 0.78, 0.03), (x, rack_y, 1.18), steel)
        for s in (-1, 1):
            box(col, f"rack_clamp{i}{s}", (0.04, 0.04, 0.08), (x, rack_y + s * 0.28, 1.22), steel)

    # Elbowed branches that leave the rack and drop onto the equipment rows.
    for i, x in enumerate((-4.55, -3.7, -2.85, -1.5, -0.55, 0.5, 1.7, 2.4, 3.15, 3.9, 4.6)):
        pipe(col, f"elb_n{i}", (x, rack_y + 0.15, 1.42), (x, rack_y + 0.95, 1.42), 0.018, galv, segs=7)
        pipe(col, f"elb_nd{i}", (x, rack_y + 0.95, 1.42), (x, rack_y + 0.95, PAD_H + 0.55), 0.018, red if i % 2 == 0 else galv, segs=7)
        valve(col, f"vlv_n{i}", x, rack_y + 0.55, 1.48, yellow)
    for i, x in enumerate((-4.2, -3.1, -1.8, -0.2, 0.9, 2.0, 3.1, 4.2)):
        pipe(col, f"elb_s{i}", (x, rack_y - 0.15, 1.36), (x, rack_y - 1.15, 1.36), 0.018, galv, segs=7)
        pipe(col, f"elb_sd{i}", (x, rack_y - 1.15, 1.36), (x, rack_y - 1.15, PAD_H + 0.42), 0.018, galv, segs=7)
        valve(col, f"vlv_s{i}", x, rack_y - 0.7, 1.42, yellow)

    # Process trains: extra verticals, red manifolds, and a header tied back to the rack.
    for i, x in enumerate((-1.43, -0.48, 0.59)):
        for j, dx in enumerate((-0.32, -0.12, 0.12, 0.32)):
            cyl(col, f"trd_v{i}_{j}", 0.055, 0.78, (x + dx, 2.15, PAD_H + 0.5), blue if j % 2 == 0 else white, segs=10)
            cyl(col, f"trd_n{i}_{j}", 0.02, 0.18, (x + dx, 2.15, PAD_H + 0.95), grey, segs=6)
        for j, yy in enumerate((2.35, 2.55, 2.78, 3.02)):
            box(col, f"trd_r{i}_{j}", (0.78, 0.022, 0.022), (x, yy, PAD_H + 0.72), red)
        cyl(col, f"trd_h{i}", 0.022, 1.15, (x + 0.42, 2.55, PAD_H + 0.62), galv, axis="Y", segs=7)
        pipe(col, f"trd_rack{i}", (x, 2.05, PAD_H + 0.7), (x, rack_y + 0.42, 1.35), 0.02, galv, segs=7)
        for k in range(5):
            box(col, f"trd_gr{i}_{k}", (0.7, 0.015, 0.012), (x, 2.35 + k * 0.12, PAD_H + 0.46), steel)
        valve(col, f"trd_vl{i}", x - 0.28, 2.2, PAD_H + 0.78, red)

    # White units: connected loops and red valve clusters on the rack face.
    for i, x in enumerate((-4.70, -3.85, -2.97)):
        cyl(col, f"wud_loop{i}", 0.02, 0.7, (x - 0.22, 1.85, PAD_H + 0.85), galv, axis="Y", segs=7)
        cyl(col, f"wud_red{i}", 0.018, 0.55, (x + 0.2, 1.78, PAD_H + 0.7), red, axis="Y", segs=7)
        valve(col, f"wud_v{i}", x, 1.7, PAD_H + 0.95, red)
        pipe(col, f"wud_rack{i}", (x, 1.7, PAD_H + 0.55), (x, rack_y + 0.4, 1.28), 0.018, galv, segs=7)

    # Right end of the rack, both sides, filled with connected skids.
    for i, x in enumerate((3.35, 3.85, 4.35, 4.85)):
        box(col, f"ren_sk{i}", (0.38, 0.72, 0.07), (x, 2.35, PAD_H), steel)
        cyl(col, f"ren_v{i}", 0.08, 0.7, (x, 2.35, PAD_H + 0.45), grey, segs=10)
        cyl(col, f"ren_b{i}", 0.06, 0.42, (x + 0.12, 2.55, PAD_H + 0.32), blue, segs=8)
        pipe(col, f"ren_p{i}", (x, 2.05, PAD_H + 0.55), (x, rack_y + 0.4, 1.3), 0.016, red, segs=6)
        box(col, f"ren_rail{i}", (0.32, 0.02, 0.02), (x, 2.68, PAD_H + 0.55), yellow)
    for i, x in enumerate((3.55, 4.15, 4.7)):
        box(col, f"res_sk{i}", (0.4, 0.62, 0.07), (x, -1.55, PAD_H), steel)
        cyl(col, f"res_h{i}", 0.09, 0.55, (x, -1.55, PAD_H + 0.28), grey, axis="Y", segs=10)
        pipe(col, f"res_p{i}", (x, -1.2, PAD_H + 0.48), (x, rack_y - 0.45, 1.2), 0.016, galv, segs=6)
    cyl(col, "re_hdr_n", 0.024, 1.7, (4.1, 2.05, PAD_H + 0.62), galv, axis="X", segs=8)
    cyl(col, "re_hdr_s", 0.022, 1.5, (4.15, -1.2, PAD_H + 0.5), red, axis="X", segs=8)

    # Vessel: extra nozzles, a ladder, and a pipe loop on the saddles.
    cyl(col, "h_noz2", 0.04, 0.22, (2.95, -0.24, PAD_H + 0.85), grey, axis="X", segs=8)
    cyl(col, "h_noz3", 0.035, 0.2, (3.19, 0.7, PAD_H + 0.85), grey, segs=8)
    box(col, "h_ladder", (0.04, 0.08, 0.7), (3.48, -0.24, PAD_H + 0.2), steel)
    pipe(col, "h_loop", (3.19, -1.15, PAD_H + 0.55), (3.55, -1.15, PAD_H + 0.55), 0.02, galv, segs=7)
    pipe(col, "h_loop2", (3.55, -1.15, PAD_H + 0.55), (3.55, 0.55, PAD_H + 0.55), 0.02, galv, segs=7)
    valve(col, "h_vlv", 3.4, -0.24, PAD_H + 0.78, yellow)

    # Cooler side bracing and inlet drops.
    for prefix, x, y, sy, z0 in (("ff_sq", -4.46, -0.58, 1.92, 0.34), ("ff_lg", 0.70, -0.99, 2.56, 0.78)):
        for s in (-1, 1):
            pipe(col, f"{prefix}_diag{s}", (x + s * 0.5, y - sy / 2, 0.16), (x + s * 0.5, y + sy / 2, z0), 0.012, steel, segs=5)
        cyl(col, f"{prefix}_in", 0.02, 0.7, (x, y + sy / 2 + 0.2, PAD_H + 0.4), galv, axis="Y", segs=6)

    # Lattice diagonals on the remaining faces, tied down to the pad.
    lx, ly, lh = -0.31, -0.13, 2.45
    s = 0.38
    for zh in (0.7, 1.5):
        pipe(col, f"lat_x1{zh}", (lx - s, ly - s, PAD_H + zh), (lx + s, ly - s, PAD_H + min(lh, zh + 0.8)), 0.012, steel, segs=5)
        pipe(col, f"lat_x2{zh}", (lx + s, ly + s, PAD_H + zh), (lx - s, ly + s, PAD_H + min(lh, zh + 0.8)), 0.012, steel, segs=5)
    for sx in (-s, s):
        for sy in (-s, s):
            box(col, f"lat_foot{sx}{sy}", (0.12, 0.12, 0.05), (lx + sx, ly + sy, PAD_H), steel)

    add_audit_density(col)


def add_audit_density(col):
    """Readable pipe and equipment density for the overhead and the zoom crops."""
    galv = mat("Galv", "#b7bec4", 0.38, 0.85)
    grey = mat("PaintGrey", "#9aa1a6", 0.48, 0.25)
    steel = mat("SteelDark", "#4b5157", 0.5, 0.55)
    red = mat("PipeRed", "#a33a32", 0.45, 0.2)
    blue = mat("EquipBlue", "#1f4f86", 0.4, 0.3)
    yellow = mat("RailYellow", "#d4a017", 0.45, 0.15)
    white = mat("PaintWhite", "#d5d8da", 0.46, 0.12)
    rack_y = 1.31

    # Extra rack tiers so the spine reads as a multi-pipe band from above.
    for tier, z in enumerate((1.22, 1.34, 1.46, 1.58, 1.70, 1.82)):
        for k, off in enumerate((-0.22, -0.16, -0.10, -0.04, 0.04, 0.10, 0.16, 0.22)):
            cyl(
                col,
                f"aud_rack{tier}_{k}",
                0.022 if k % 3 else 0.028,
                9.15,
                (-0.02, rack_y + off, z),
                red if (k + tier) % 4 == 0 else galv,
                axis="X",
                segs=8,
            )
    for i, x in enumerate((-4.5, -3.6, -2.7, -1.8, -0.9, 0.0, 0.9, 1.8, 2.7, 3.6, 4.5)):
        box(col, f"aud_beam{i}", (0.05, 0.50, 0.04), (x, rack_y, 1.16), steel)
        box(col, f"aud_beam2{i}", (0.04, 0.50, 0.035), (x, rack_y, 1.52), steel)
        for s in (-1, 1):
            box(col, f"aud_hanger{i}{s}", (0.03, 0.03, 0.42), (x, rack_y + s * 0.4, 1.16), steel)

    # Crossovers and stair landings along the rack.
    for i, x in enumerate((-3.9, -2.6, -1.2, 0.3, 1.8, 3.3)):
        box(col, f"aud_xing{i}", (0.22, 0.62, 0.03), (x, rack_y, 1.86), yellow)
        box(col, f"aud_xrail{i}", (0.22, 0.03, 0.03), (x, rack_y - 0.32, 2.02), yellow)
        stairs(col, f"aud_st{i}", x + 0.22, rack_y - 0.78, PAD_H, 1.15, yellow)

    # Process trains: denser verticals, red headers, and grating.
    for i, x in enumerate((-1.43, -0.48, 0.59)):
        for j, dx in enumerate((-0.36, -0.18, 0.0, 0.18, 0.36)):
            cyl(col, f"aud_trv{i}_{j}", 0.045, 0.95, (x + dx, 2.42, PAD_H + 0.58), blue if j % 2 == 0 else white, segs=10)
            cyl(col, f"aud_trn{i}_{j}", 0.016, 0.2, (x + dx, 2.42, PAD_H + 1.12), grey, segs=6)
        for j, yy in enumerate((2.22, 2.48, 2.72, 2.96, 3.18)):
            box(col, f"aud_trr{i}_{j}", (0.86, 0.02, 0.02), (x, yy, PAD_H + 0.84), red)
            box(col, f"aud_trg{i}_{j}", (0.86, 0.018, 0.012), (x, yy, PAD_H + 0.5), steel)
        cyl(col, f"aud_trh{i}", 0.02, 1.2, (x - 0.42, 2.7, PAD_H + 0.7), galv, axis="Y", segs=7)
        pipe(col, f"aud_trp{i}", (x + 0.4, 2.2, PAD_H + 0.78), (x + 0.4, rack_y + 0.45, 1.4), 0.018, red, segs=6)
        valve(col, f"aud_trvl{i}", x + 0.4, 1.9, PAD_H + 0.95, red)

    # White units: ribbed roof stays, plus connected loops on both ends.
    for i, x in enumerate((-4.70, -3.85, -2.97)):
        for k in range(8):
            box(col, f"aud_rib{i}_{k}", (0.7, 0.02, 0.018), (x, 1.78 + k * 0.12, PAD_H + 1.66), white)
        cyl(col, f"aud_wu_a{i}", 0.018, 0.85, (x - 0.28, 1.7, PAD_H + 0.72), galv, axis="Y", segs=7)
        cyl(col, f"aud_wu_b{i}", 0.016, 0.7, (x + 0.26, 1.65, PAD_H + 0.62), red, axis="Y", segs=7)
        pipe(col, f"aud_wu_c{i}", (x, 1.55, PAD_H + 0.9), (x, rack_y + 0.42, 1.35), 0.016, galv, segs=6)
        valve(col, f"aud_wu_v{i}", x - 0.28, 1.85, PAD_H + 0.78, red)

    # Right end of the rack, filled with connected skids and pipe loops.
    for i, x in enumerate((3.25, 3.7, 4.15, 4.6, 5.0)):
        box(col, f"aud_re{i}", (0.34, 0.78, 0.06), (x, 2.15, PAD_H), steel)
        cyl(col, f"aud_rev{i}", 0.07, 0.78, (x - 0.06, 2.15, PAD_H + 0.48), grey, segs=10)
        cyl(col, f"aud_reb{i}", 0.055, 0.5, (x + 0.1, 2.32, PAD_H + 0.36), blue, segs=8)
        pipe(col, f"aud_rep{i}", (x, 1.78, PAD_H + 0.58), (x, rack_y + 0.42, 1.32), 0.015, red if i % 2 == 0 else galv, segs=6)
        box(col, f"aud_rer{i}", (0.28, 0.018, 0.018), (x, 2.5, PAD_H + 0.62), yellow)
    for i, x in enumerate((3.4, 3.95, 4.5, 4.95)):
        box(col, f"aud_rs{i}", (0.36, 0.58, 0.06), (x, -1.85, PAD_H), steel)
        cyl(col, f"aud_rsh{i}", 0.08, 0.62, (x, -1.85, PAD_H + 0.26), grey, axis="Y", segs=10)
        pipe(col, f"aud_rsp{i}", (x, -1.5, PAD_H + 0.46), (x, rack_y - 0.48, 1.22), 0.015, galv, segs=6)
    cyl(col, "aud_re_hdr", 0.022, 1.9, (4.15, 1.78, PAD_H + 0.64), galv, axis="X", segs=8)
    cyl(col, "aud_rs_hdr", 0.02, 1.7, (4.2, -1.48, PAD_H + 0.5), red, axis="X", segs=8)

    # Cooler bays: extra louvres and inlet drops so each bay reads separately.
    for prefix, x, y, nx, ny, z0 in (("ff_sq", -4.46, -0.58, 4, 6, 0.34), ("ff_lg", 0.70, -0.99, 4, 8, 0.78)):
        cell_x, cell_y = 0.28, 0.32
        sx, sy = nx * cell_x, ny * cell_y
        for i in range(nx):
            for j in range(ny):
                cx = x - sx / 2 + (i + 0.5) * cell_x
                cy = y - sy / 2 + (j + 0.5) * cell_y
                for k in range(3):
                    box(col, f"aud_{prefix}_{i}_{j}_{k}", (cell_x - 0.08, 0.01, 0.012), (cx, cy - 0.08 + k * 0.07, z0 + 0.13), steel)
        cyl(col, f"aud_{prefix}_hdr", 0.02, sy, (x - sx / 2 - 0.08, y, z0 + 0.08), galv, axis="Y", segs=7)
        pipe(col, f"aud_{prefix}_tie", (x, y + sy / 2, z0 + 0.1), (x, rack_y - 0.5, 1.25), 0.018, galv, segs=6)

    # Vessel saddles, ladder, and a pipe loop back to the rack.
    for sy in (-0.7, 0.0, 0.7):
        cyl(col, f"aud_vn{sy}", 0.03, 0.22, (3.19, -0.24 + sy, PAD_H + 0.88), grey, segs=8)
    pipe(col, "aud_vloop", (3.5, -1.05, PAD_H + 0.62), (3.5, 0.7, PAD_H + 0.62), 0.018, galv, segs=7)
    pipe(col, "aud_vrack", (3.5, 0.7, PAD_H + 0.62), (3.5, rack_y - 0.45, 1.28), 0.018, galv, segs=6)
    valve(col, "aud_vvl", 3.5, -0.2, PAD_H + 0.7, yellow)
    box(col, "aud_vlad", (0.035, 0.07, 0.85), (3.52, -0.24, PAD_H + 0.15), steel)


def light_mast(col, prefix, x, y, h=2.1):
    steel = mat("SteelDark", "#4b5157", 0.5, 0.55)
    box(col, prefix + "_base", (0.22, 0.22, 0.08), (x, y, PAD_H), steel)
    box(col, prefix, (0.07, 0.07, h), (x, y, PAD_H + 0.08), steel)
    box(col, prefix + "_head", (0.18, 0.12, 0.06), (x, y, PAD_H + h), steel)
    box(col, prefix + "_arm", (0.28, 0.04, 0.04), (x, y, PAD_H + h - 0.08), steel)


def set_origin_bottom(ob):
    bpy.context.view_layer.update()
    mw = ob.matrix_world
    zs = [(mw @ v.co).z for v in ob.data.vertices]
    min_z = min(zs)
    local = Vector((0, 0, min_z - ob.location.z))
    ob.data.transform(__import__("mathutils").Matrix.Translation(-local))
    ob.location.z = min_z


def build():
    col = bpy.data.collections.new("ag25")
    scene.collection.children.link(col)
    root = bpy.data.objects.new("ag25", None)
    col.objects.link(root)

    concrete = mat("Concrete", STYLE.CONCRETE, STYLE.CONCRETE_ROUGH, 0.0)
    apply_concrete_map(concrete)
    asphalt = mat("Asphalt", STYLE.ASPHALT, STYLE.ASPHALT_ROUGH, 0.0)
    sand = mat("Sand", STYLE.CONCRETE, STYLE.CONCRETE_ROUGH, 0.0)
    berm = mat("Berm", STYLE.BERM, STYLE.BERM_ROUGH, 0.0)
    wallc = mat("WallConc", STYLE.WALL, STYLE.WALL_ROUGH, 0.0)
    red = mat("PipeRed", STYLE.PIPE_RED, 0.45, 0.2)
    gravel = mat("Gravel", STYLE.GRAVEL, 0.88, 0.0)
    lawn = mat("Lawn", "#4f7a45", 0.85, 0.0)
    white = mat("RoofWhite", STYLE.PAINT_WHITE, STYLE.PAINT_WHITE_ROUGH, 0.08)
    cabin = mat("Cabin", STYLE.CABIN, 0.5, 0.05)
    galv = mat("Galv", STYLE.GALV, STYLE.GALV_ROUGH, 0.85)
    yellow = mat("RailYellow", STYLE.PAINT_YELLOW, STYLE.PAINT_YELLOW_ROUGH, 0.15)
    grey = mat("PaintGrey", STYLE.PAINT_GREY, STYLE.PAINT_GREY_ROUGH, 0.25)
    steel = mat("SteelDark", STYLE.STEEL_DARK, STYLE.STEEL_DARK_ROUGH, 0.55)
    blue = mat("EquipBlue", STYLE.EQUIP_BLUE, 0.4, 0.3)

    # No oversized sand slab: the terrain and the yellow site outline stay visible around the berms.

    # Outer stepped berms. Tops stay below the road and pad so the asphalt ring stays visible.
    rounded_slab(col, "berm_outer", PAD_L + 3.3, PAD_W + 3.3, 0.05, (0, 0, 0.0), berm, radius=1.15)
    rounded_slab(col, "berm_inner", PAD_L + 2.55, PAD_W + 2.55, 0.045, (0, 0, 0.05), berm, radius=0.95)

    # Perimeter road sits above the berms. The pad covers the inner edge of the asphalt.
    rounded_slab(col, "road", PAD_L + 1.85, PAD_W + 1.85, 0.04, (0, 0, 0.095), asphalt, radius=0.85)
    rounded_slab(col, "pad", PAD_L, PAD_W, PAD_H, (0, 0, 0.08), concrete, radius=0.55)

    # Red line just outside the perimeter road, above the outer berm.
    rounded_slab(col, "redline", PAD_L + 2.25, PAD_W + 2.25, 0.02, (0, 0, 0.096), red, radius=1.0)
    rounded_slab(col, "redcut", PAD_L + 2.05, PAD_W + 2.05, 0.025, (0, 0, 0.097), berm, radius=0.92)

    # U-turn on the north edge, near the pad centreline, toward the building compound.
    cyl(col, "uturn_outer", 1.15, 0.05, (-0.15, PAD_W / 2 + 0.95, 0.155), asphalt, segs=32)
    box(col, "uturn_neck", (1.8, 0.55, 0.045), (0.9, PAD_W / 2 + 0.28, 0.145), asphalt)
    cyl(col, "uturn_island", 0.55, 0.055, (-0.15, PAD_W / 2 + 0.95, 0.165), gravel, segs=28)

    # Main pipe rack spine, slightly north of pad centre.
    rack_y = 1.31
    pipes = (
        (0.048, galv), (0.042, galv), (0.038, grey), (0.044, galv), (0.034, red),
        (0.040, galv), (0.036, grey), (0.032, galv), (0.030, red), (0.036, galv),
        (0.028, galv), (0.026, grey),
    )
    rack_bay(col, "rack_main", -4.7, rack_y, STYLE.RACK_Z, 9.3, STYLE.RACK_W, pipes, axis="X")
    stairs(col, "rack_st1", -2.2, rack_y - 0.7, PAD_H, 1.15, yellow)
    stairs(col, "rack_st2", 1.4, rack_y - 0.7, PAD_H, 1.15, yellow)

    # West branch: south along the west edge, then east, then out across the south road.
    rack_bay(col, "rack_br_w", -4.7, -3.15, STYLE.RACK_Z - 0.06, 4.46, 0.46, pipes[:6], axis="Y")
    rack_bay(col, "rack_br_s", -4.7, -3.15, STYLE.RACK_Z - 0.06, 2.4, 0.46, pipes[:6], axis="X")
    cyl(col, "rack_exit", 0.06, 1.6, (-2.3, -PAD_W / 2 - 0.55, 0.28), galv, axis="Y", segs=8)

    # Three white roofed units, north of the rack, west half.
    for i, x in enumerate((-4.70, -3.85, -2.97)):
        white_unit(col, f"wu{i}", x, 2.29)

    # Three process trains, north of the rack, centre of the pad.
    for i, x in enumerate((-1.43, -0.48, 0.59)):
        process_train(col, f"tr{i}", x, 2.64)

    # Fin fans south of the rack.
    finfan(col, "ff_sq", -4.46, -0.58, 4, 6, elevated=False)
    finfan(col, "ff_lg", 0.70, -0.99, 4, 8, elevated=True)

    # One large horizontal vessel east of the blue skids, long axis north-south.
    h_vessel(col, 3.19, -0.24)

    # Two tall columns just south of the rack: lattice west, plain taller east.
    # Columns stay above the rack and below the flare, matching the south oblique.
    column_lattice(col, -0.31, -0.13, STYLE.COLUMN_H)
    column_plain(col, 0.30, -0.13, STYLE.COLUMN_H_TALL)

    # Three blue skids east of the long cooler bank and west of the vessel.
    for i, x in enumerate((1.85, 2.25, 2.65)):
        blue_skid(col, f"sk{i}", x, -0.41)
    # Right end of the rack: repeated small equipment, not extra named counts.
    for i, x in enumerate((3.45, 3.95, 4.45, 4.9)):
        box(col, f"re_sk{i}", (0.4, 0.85, 0.08), (x, 0.42, PAD_H), steel)
        cyl(col, f"re_v{i}", 0.09, 0.62, (x - 0.08, 0.42, PAD_H + 0.4), grey, segs=10)
        cyl(col, f"re_b{i}", 0.07, 0.48, (x + 0.1, 0.42, PAD_H + 0.34), blue, segs=10)
        cyl(col, f"re_p{i}", 0.022, 0.85, (x, 0.95, PAD_H + 0.62), red, axis="Y", segs=6)
        cyl(col, f"re_drop{i}", 0.02, 0.5, (x, 0.95, PAD_H + 0.36), galv, segs=6)
    # South-east fill beside the vessel: small skids and a pipe header, still generic.
    for i, x in enumerate((3.7, 4.25, 4.8)):
        box(col, f"se_sk{i}", (0.42, 0.7, 0.07), (x, -2.15, PAD_H), steel)
        cyl(col, f"se_h{i}", 0.1, 0.7, (x, -2.15, PAD_H + 0.28), grey, axis="X", segs=10)
        cyl(col, f"se_n{i}", 0.025, 0.45, (x, -1.75, PAD_H + 0.4), galv, axis="Y", segs=6)
    cyl(col, "se_hdr", 0.03, 1.5, (4.25, -1.7, PAD_H + 0.42), galv, axis="X", segs=8)

    # Visible pipe density from the zoom crops: branches off the rack, headers, and drops.
    for i, x in enumerate((-4.7, -3.85, -2.97, -1.43, -0.48, 0.59, 1.85, 2.25, 2.65, 3.19, 3.7, 4.3, 4.85)):
        cyl(col, f"brn{i}", 0.022, 1.15, (x, rack_y + 0.7, PAD_H + 0.72), galv, axis="Y", segs=6)
        cyl(col, f"brn_d{i}", 0.02, 0.55, (x, rack_y + 1.2, PAD_H + 0.42), red if i % 3 == 0 else galv, segs=6)
    for i, x in enumerate((-4.4, -3.2, -1.6, 0.2, 1.6, 3.0, 4.4)):
        cyl(col, f"brs{i}", 0.022, 1.35, (x, rack_y - 0.85, PAD_H + 0.62), galv, axis="Y", segs=6)
        cyl(col, f"brs_d{i}", 0.02, 0.48, (x, rack_y - 1.45, PAD_H + 0.36), galv, segs=6)
    cyl(col, "hdr_n", 0.028, 9.2, (0.0, rack_y + 1.25, PAD_H + 0.78), galv, axis="X", segs=8)
    cyl(col, "hdr_s", 0.026, 8.6, (0.1, rack_y - 1.5, PAD_H + 0.55), galv, axis="X", segs=8)
    cyl(col, "hdr_red", 0.02, 8.4, (0.1, rack_y - 1.62, PAD_H + 0.48), red, axis="X", segs=8)
    # Cooler headers tied back to the rack.
    cyl(col, "ff_sq_tie", 0.025, 1.5, (-4.46, 0.35, PAD_H + 0.5), galv, axis="Y", segs=6)
    cyl(col, "ff_lg_tie", 0.025, 1.7, (0.70, 0.15, PAD_H + 0.85), galv, axis="Y", segs=6)
    # Vessel piping back toward the blue skids and the rack.
    cyl(col, "ves_tie", 0.028, 1.3, (2.5, -0.24, PAD_H + 0.72), galv, axis="X", segs=8)
    cyl(col, "ves_rack", 0.024, 1.4, (3.19, 0.7, PAD_H + 0.7), galv, axis="Y", segs=6)
    for i, x in enumerate((-2.0, -0.4, 1.2, 2.8)):
        stairs(col, f"rack_x{i}", x, rack_y - 0.72, PAD_H, 1.15, yellow)

    # Lower-left approximate rows: one blue skid, 6 small cylinders, two yellow skids.
    blue_skid(col, "ll_blue", -3.9, -2.60)
    for i in range(6):
        cyl(col, f"ll_cyl{i}", 0.08, 0.85, (-4.85 + i * 0.2, -2.60, PAD_H + 0.16), grey, axis="Y", segs=10)
    for i, x in enumerate((-1.3, -0.55)):
        box(col, f"ll_ysk{i}", (0.55, 0.7, 0.08), (x, -2.85, PAD_H), yellow)
        box(col, f"ll_yeq{i}", (0.35, 0.4, 0.28), (x, -2.85, PAD_H + 0.08), blue)

    # Generic small sheds.
    shed(col, "shed1", 4.6, 2.4, 0.5, 0.38)
    shed(col, "shed2", -4.7, 2.5, 0.42, 0.32)
    shed(col, "shed3", 4.5, -2.9, 0.4, 0.3)
    shed(col, "shed4", 0.2, -3.05, 0.36, 0.28)

    # Pipe bridge north to the building compound.
    rack_bay(col, "bridge", -1.70, PAD_W / 2 + 0.15, STYLE.RACK_Z, 2.5, 0.46, pipes[:5], axis="Y")
    stairs(col, "br_st1", -1.15, PAD_W / 2 + 0.7, PAD_H, 1.2, yellow)
    stairs(col, "br_st2", -1.15, PAD_W / 2 + 1.7, PAD_H, 1.2, yellow)
    box(col, "bridge_red", (0.35, 0.2, 0.25), (-1.70, PAD_W / 2 + 0.2, 1.15), red)

    # Building compound, north, approximate. Kept close so the site still clears CPF-1.
    by = 7.35
    box(col, "bldg_ground", (8.2, 2.5, 0.06), (0.2, by, 0.0), sand)
    box(col, "bldg_wall_n", (8.2, 0.1, 0.45), (0.2, by + 1.2, 0.0), wallc)
    box(col, "bldg_wall_s", (8.2, 0.1, 0.45), (0.2, by - 1.2, 0.0), wallc)
    box(col, "bldg_wall_w", (0.1, 2.5, 0.45), (0.2 - 4.05, by, 0.0), wallc)
    box(col, "bldg_wall_e", (0.1, 2.5, 0.45), (0.2 + 4.05, by, 0.0), wallc)
    cyl(col, "lawn", 0.7, 0.05, (-1.3, by + 0.15, 0.06), lawn, segs=20)
    for i, (x, y, sx, sy) in enumerate(
        (
            (-2.8, by - 0.7, 1.5, 0.8),
            (-0.9, by - 0.85, 1.3, 0.7),
            (1.3, by - 0.6, 1.7, 0.9),
            (3.1, by + 0.5, 1.2, 0.7),
            (-3.0, by + 0.85, 1.1, 0.55),
        )
    ):
        box(col, f"bldg{i}", (sx, sy, 0.55), (x, y, 0.06), cabin)
        box(col, f"bldg{i}r", (sx + 0.06, sy + 0.06, 0.05), (x, y, 0.61), white)
    for i in range(5):
        box(col, f"cabin{i}", (0.7, 0.32, 0.32), (0.4 + i * 0.78, by + 0.85, 0.06), white)

    # Flare pit, southwest of the pad, with open ground between it and the perimeter road.
    fx, fy = -2.35, -6.55
    box(col, "flare_berm", (3.6, 2.3, 0.16), (fx, fy, 0.0), berm)
    box(col, "flare_wall_n", (3.0, 0.12, 0.62), (fx, fy + 0.9, 0.1), wallc)
    box(col, "flare_wall_s", (3.0, 0.12, 0.62), (fx, fy - 0.9, 0.1), wallc)
    box(col, "flare_wall_w", (0.12, 1.9, 0.62), (fx - 1.45, fy, 0.1), wallc)
    box(col, "flare_wall_e", (0.12, 1.9, 0.62), (fx + 1.45, fy, 0.1), wallc)
    box(col, "flare_floor", (2.7, 1.6, 0.06), (fx, fy, 0.08), concrete)
    cyl(col, "flare_stack", 0.08, STYLE.FLARE_H_AG, (fx, fy, 0.1 + STYLE.FLARE_H_AG / 2), grey, segs=12)
    box(col, "flare_ladder", (0.04, 0.1, 3.85), (fx + 0.12, fy, 0.2), steel)
    for i in range(5):
        cyl(col, f"flare_pf{i}", 0.16, 0.03, (fx, fy, 0.85 + i * 0.7), yellow, segs=10)
    for i, x in enumerate((fx - 0.8, fx, fx + 0.8)):
        box(col, f"flare_tr{i}", (0.06, 0.06, 0.4), (x, fy + 0.55, 0.1), steel)
        box(col, f"flare_tb{i}", (0.12, 0.12, 0.05), (x, fy + 0.55, 0.1), steel)
    cyl(col, "flare_pipe", 0.04, 1.8, (fx, fy + 0.55, 0.5), galv, axis="X", segs=8)

    # Vent stack enclosure, west-southwest, separated from the process road.
    vx, vy = -7.85, -4.35
    box(col, "vent_wall_n", (2.2, 0.1, 0.55), (vx, vy + 0.9, 0.05), wallc)
    box(col, "vent_wall_s", (2.2, 0.1, 0.55), (vx, vy - 0.9, 0.05), wallc)
    box(col, "vent_wall_w", (0.1, 1.9, 0.55), (vx - 1.05, vy, 0.05), wallc)
    box(col, "vent_wall_e", (0.1, 1.9, 0.55), (vx + 1.05, vy, 0.05), wallc)
    box(col, "vent_floor", (1.9, 1.6, 0.05), (vx, vy, 0.05), concrete)
    cyl(col, "vent_stack", 0.12, 2.15, (vx, vy, 0.08 + 1.075), grey, segs=14)
    sphere(col, "vent_top", 0.12, (vx, vy, 0.08 + 2.15), grey, segs=12)
    box(col, "vent_ladder", (0.04, 0.08, 1.95), (vx + 0.16, vy, 0.1), steel)
    cyl(col, "vent_corr", 0.04, 2.0, (vx + 1.6, vy + 1.3, 0.22), galv, axis="X", segs=8)

    add_zoom_density(col)

    # Light masts at pad corners.
    for i, (x, y) in enumerate(((-5.1, -3.3), (5.1, -3.3), (-5.1, 3.3), (5.1, 3.3))):
        light_mast(col, f"mast{i}", x, y)

    # Emissive nodes. Pivots for flames sit at the flame base.
    emit_warm = mat("Emit_Warm", STYLE.EMIT["warm"][0], 0.4, 0.0, emit=STYLE.EMIT["warm"][0], emit_str=STYLE.EMIT["warm"][1])
    emit_white = mat("Emit_White", STYLE.EMIT["white"][0], 0.4, 0.0, emit=STYLE.EMIT["white"][0], emit_str=STYLE.EMIT["white"][1])
    emit_sodium = mat("Emit_Sodium", STYLE.EMIT["sodium"][0], 0.4, 0.0, emit=STYLE.EMIT["sodium"][0], emit_str=STYLE.EMIT["sodium"][1])
    emit_red = mat("Emit_Red", STYLE.EMIT["red"][0], 0.4, 0.0, emit=STYLE.EMIT["red"][0], emit_str=STYLE.EMIT["red"][1])
    emit_core = mat("Emit_FlameCore", STYLE.EMIT["flame_core"][0], 0.4, 0.0, emit=STYLE.EMIT["flame_core"][0], emit_str=STYLE.EMIT["flame_core"][1], alpha=STYLE.EMIT["flame_core"][2])
    emit_tip = mat("Emit_FlameTip", STYLE.EMIT["flame_tip"][0], 0.4, 0.0, emit=STYLE.EMIT["flame_tip"][0], emit_str=STYLE.EMIT["flame_tip"][1], alpha=STYLE.EMIT["flame_tip"][2])
    emit_pilot = mat("Emit_Pilot", STYLE.EMIT["pilot"][0], 0.4, 0.0, emit=STYLE.EMIT["pilot"][0], emit_str=STYLE.EMIT["pilot"][1])

    gas = []
    for i, x in enumerate((-4.70, -3.85, -2.97, -1.43, -0.48, 0.59)):
        gas.append(sphere(col, f"gas{i}", 0.045, (x, 1.7, 1.35), emit_warm, segs=8))
    mast_lights = []
    sodium = []
    for i, (x, y) in enumerate(((-5.1, -3.3), (5.1, -3.3), (-5.1, 3.3), (5.1, 3.3))):
        mast_lights.append(box(col, f"ml{i}", (0.12, 0.08, 0.05), (x, y, PAD_H + 2.12), emit_white))
        sodium.append(box(col, f"sl{i}", (0.1, 0.06, 0.04), (x, y, PAD_H + 2.05), emit_sodium))
    aviation = [
        sphere(col, "av0", 0.04, (0.85, -0.35, PAD_H + 2.95), emit_red, segs=8),
        sphere(col, "av1", 0.04, (fx, fy, 0.1 + STYLE.FLARE_H_AG), emit_red, segs=8),
    ]

    flame_base = 0.1 + STYLE.FLARE_H_AG
    core = cone(col, "Flame_Core", STYLE.FLAME_CORE_R, 0.02, STYLE.FLAME_CORE_H, (fx, fy, flame_base + STYLE.FLAME_CORE_H / 2), emit_core, segs=10)
    tip = cone(col, "Flame_Tip", STYLE.FLAME_TIP_R, 0.01, STYLE.FLAME_TIP_H, (fx, fy, flame_base + STYLE.FLAME_CORE_H * 0.45 + STYLE.FLAME_TIP_H / 2), emit_tip, segs=10)
    set_origin_bottom(core)
    set_origin_bottom(tip)
    pilot = sphere(col, "Pilot", 0.03, (fx + 0.12, fy, 0.1 + STYLE.FLARE_H_AG - 0.08), emit_pilot, segs=8)

    def join_named(name, objects, material):
        objects = [o for o in objects if o is not None]
        bpy.ops.object.select_all(action="DESELECT")
        for o in objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        if len(objects) > 1:
            bpy.ops.object.join()
        ob = bpy.context.active_object
        ob.name = name
        ob.data.name = name
        if ob.data.materials:
            ob.data.materials[0] = material
        else:
            ob.data.materials.append(material)
        return ob

    gas_ob = join_named("GasLights", gas, emit_warm)
    mast_ob = join_named("MastLights", mast_lights, emit_white)
    sod_ob = join_named("SodiumLights", sodium, emit_sodium)
    av_ob = join_named("AviationLights", aviation, emit_red)

    # Join remaining body meshes.
    keep = {root, gas_ob, mast_ob, sod_ob, av_ob, core, tip, pilot}
    body = [o for o in col.objects if o.type == "MESH" and o not in keep]
    bpy.ops.object.select_all(action="DESELECT")
    for o in body:
        o.select_set(True)
    bpy.context.view_layer.objects.active = body[0]
    bpy.ops.object.join()
    body_ob = bpy.context.active_object
    body_ob.name = "ag25_Body"
    body_ob.data.name = "ag25_Body"

    for o in (body_ob, gas_ob, mast_ob, sod_ob, av_ob, core, tip, pilot):
        o.parent = root

    # Bake transforms, then shift every mesh so the origin is the base centre.
    bpy.context.view_layer.update()
    meshes = [o for o in col.objects if o.type == "MESH"]
    for o in meshes:
        o.parent = None
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.select_set(False)
    xs, ys, zs = [], [], []
    for o in meshes:
        for v in o.data.vertices:
            xs.append(v.co.x)
            ys.append(v.co.y)
            zs.append(v.co.z)
    cx = (min(xs) + max(xs)) / 2
    cy = (min(ys) + max(ys)) / 2
    min_z = min(zs)
    for o in meshes:
        for v in o.data.vertices:
            v.co.x -= cx
            v.co.y -= cy
            v.co.z -= min_z
        o.data.update()
        o.location = (0, 0, 0)
        o.parent = root
    # Flame flicker scales these nodes in Y, so the pivot must stay at the flame base.
    for flame_name in ("Flame_Core", "Flame_Tip"):
        fo = bpy.data.objects.get(flame_name)
        if not fo or not fo.data.vertices:
            continue
        fx = sum(v.co.x for v in fo.data.vertices) / len(fo.data.vertices)
        fy = sum(v.co.y for v in fo.data.vertices) / len(fo.data.vertices)
        fz = min(v.co.z for v in fo.data.vertices)
        for v in fo.data.vertices:
            v.co.x -= fx
            v.co.y -= fy
            v.co.z -= fz
        fo.data.update()
        fo.location = (fx, fy, fz)
    root.location = (0, 0, 0)

    # RT-36 sits just south of the surveyed AG-25 centre. Keep the site depth
    # inside the old clearance so the well stays outside the model box.
    depth = max(ys) - min(ys)
    width = max(xs) - min(xs)
    # Fit the footprint so RT-36 stays clear. Keep heights, so AG-25 is not dwarfed.
    fit = min(1.0, 8.4 / depth, 12.2 / width)
    if fit < 0.999:
        for o in col.objects:
            if o.type != "MESH":
                continue
            for v in o.data.vertices:
                v.co.x *= fit
                v.co.y *= fit
            o.data.update()
            o.location.x *= fit
            o.location.y *= fit
        xs = [x * fit for x in xs]
        ys = [y * fit for y in ys]

    return col, dict(
        size=(max(xs) - min(xs), max(zs) - min(zs), max(ys) - min(ys)),
        fit=fit,
        nodes=sorted(o.name for o in col.objects),
    )


def export(col):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in col.objects:
        o.select_set(True)
    path = os.path.join(RAW, "ag25.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_tangents=False,
        export_image_format="WEBP",
        export_materials="EXPORT",
        export_extras=False,
        export_cameras=False,
        export_lights=False,
    )
    return path


def preview(col):
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue
    scene.render.resolution_x, scene.render.resolution_y = 960, 720
    scene.render.image_settings.file_format = "PNG"
    world = bpy.data.worlds.new("NavyNight")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = rgba("#0a0b10")
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    scene.world = world
    sun = bpy.data.lights.new("Moon", "SUN")
    sun.energy = 1.6
    sun.color = srgb("#b9cdf0")
    sun_ob = bpy.data.objects.new("Moon", sun)
    sun_ob.rotation_euler = (math.radians(55), 0, math.radians(30))
    scene.collection.objects.link(sun_ob)
    cam = bpy.data.cameras.new("PreviewCam")
    cam.lens = 40
    cam_ob = bpy.data.objects.new("PreviewCam", cam)
    scene.collection.objects.link(cam_ob)
    scene.camera = cam_ob
    cam_ob.location = (11.2, -12.4, 8.6)
    cam_ob.rotation_euler = (math.radians(58), 0, math.radians(42))
    path = os.path.join(PREV, "ag25.png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    # Overhead preview for the side-by-side with the drone master.
    cam_ob.location = (0.0, 0.0, 22.0)
    cam_ob.rotation_euler = (0.0, 0.0, 0.0)
    cam.type = "ORTHO"
    cam.ortho_scale = 16.8
    over = os.path.join(PREV, "ag25_overhead.png")
    scene.render.filepath = over
    bpy.ops.render.render(write_still=True)
    return path, over


col, info = build()
glb = export(col)
print("EXPORTED", glb, os.path.getsize(glb), "size", info["size"], "nodes", info["nodes"], flush=True)
try:
    preview(col)
except Exception as e:
    print("PREVIEW_FAIL", e, flush=True)
print("DONE", flush=True)
