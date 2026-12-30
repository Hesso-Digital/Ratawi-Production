"""
CPF-1 plant model, v3: layout from the drone footage (02:15 master oblique).

  blender -b --factory-startup --python assets/blender/build_cpf1_v3.py -- <repo_root> <raw_glb_dir>

Keeps the drop-in contract of the current GLB:
  same file name, +Y up, origin at base centre, similar overall size,
  named emissive nodes the app looks up, WebP textures.
Meshopt compression is applied afterwards.

Does not build or export AG-25.
"""
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector

argv_preview = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
_ROOT_FOR_IMPORT = os.path.abspath(argv_preview[0] if argv_preview else os.getcwd())
sys.path.insert(0, os.path.join(_ROOT_FOR_IMPORT, "assets", "blender"))
import plant_style as STYLE

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
ROOT = os.path.abspath(argv[0] if argv else os.getcwd())
RAW = os.path.abspath(argv[1] if len(argv) > 1 else os.path.join(ROOT, "public", "models"))
PREV = os.path.join(ROOT, "assets", "blender", "previews", "cpf1_v3")
TEX = os.path.join(ROOT, "assets", "blender", "textures_cpf1_v3")
for d in (RAW, PREV, TEX):
    os.makedirs(d, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"

# Blender is Z-up. glTF export_yup maps (x, y, z) -> (x, z, -y).
# Flare sits at the far end of the central road. three.js inspect point is
# (FLARE_XY[0], -FLARE_XY[1]), kept in sync with src/scene/world.ts.
FLARE_XY = (0.15, -4.85)


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


def rgba(h):
    return (*srgb(h), 1.0)


def make_image(name, hex_a, hex_b, size=256, kind="noise"):
    img = bpy.data.images.new(name, size, size, alpha=False)
    a = srgb(hex_a)
    b = srgb(hex_b)
    px = [0.0] * (size * size * 4)
    for y in range(size):
        for x in range(size):
            n = ((x * 13 + y * 7) ^ (x * y * 3)) & 255
            t = n / 255.0
            if kind == "stripe":
                t = 0.15 if (x // 16) % 2 == 0 else 0.85
            elif kind == "liner":
                t = 0.2 + 0.15 * math.sin(x * 0.2) * math.sin(y * 0.17)
            i = (y * size + x) * 4
            px[i] = a[0] * (1 - t) + b[0] * t
            px[i + 1] = a[1] * (1 - t) + b[1] * t
            px[i + 2] = a[2] * (1 - t) + b[2] * t
            px[i + 3] = 1.0
    img.pixels = px
    path = os.path.join(TEX, name + ".png")
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    return img


IMG_SAND = make_image("sand", "#8a7b66", "#b0a088")
IMG_CONC = make_image("concrete", "#9a958c", "#c2bdb4")
IMG_STEEL = make_image("steel", "#b0b6bc", "#d5dade")
IMG_YELLOW = make_image("yellow", "#c9a227", "#efc84a")
IMG_ASPH = make_image("asphalt", "#454b54", "#5c636c")
IMG_POND = make_image("pond", "#1c2a30", "#2c4048", kind="liner")


def pbr(name, hexcol, rough=0.55, metal=0.05, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba(hexcol)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        uv = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(uv.outputs["UV"], tex.inputs["Vector"])
    return m


def emit(name, hexcol, strength, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba(hexcol)
    bsdf.inputs["Roughness"].default_value = 0.4
    bsdf.inputs["Emission Color"].default_value = rgba(hexcol)
    bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"
    return m


MAT = {
    "sand": pbr("Concrete", STYLE.CONCRETE, STYLE.CONCRETE_ROUGH, 0.0),
    "asphalt": pbr("Asphalt", STYLE.ASPHALT, STYLE.ASPHALT_ROUGH, 0.0),
    "concrete": pbr("PadConcrete", STYLE.CONCRETE, STYLE.CONCRETE_ROUGH, 0.0),
    "wall": pbr("Wall", STYLE.WALL, STYLE.WALL_ROUGH, 0.0),
    "yellow": pbr("TankYellow", STYLE.PAINT_YELLOW, STYLE.PAINT_YELLOW_ROUGH, 0.08),
    "yellow_dk": pbr("TankYellowDark", STYLE.PAINT_YELLOW_DK, STYLE.PAINT_YELLOW_ROUGH, 0.08),
    "white": pbr("PaintWhite", STYLE.PAINT_WHITE, STYLE.PAINT_WHITE_ROUGH, 0.06),
    "beige": pbr("Beige", STYLE.BEIGE, 0.55, 0.03),
    "grey": pbr("GreyRoof", STYLE.ROOF, STYLE.ROOF_ROUGH, 0.2),
    "brown": pbr("WallClad", STYLE.WALL_CLAD, 0.55, 0.2),
    "steel": pbr("Steel", STYLE.GALV, STYLE.GALV_ROUGH, 0.8),
    "steel_dk": pbr("SteelDark", STYLE.STEEL_DARK, STYLE.STEEL_DARK_ROUGH, 0.55),
    "pipe": pbr("PipeLight", STYLE.PAINT_GREY, STYLE.PAINT_GREY_ROUGH, 0.45),
    "pipe_dk": pbr("PipeDark", STYLE.STEEL_DARK, 0.5, 0.4),
    "lattice": pbr("Lattice", STYLE.STEEL_DARK, 0.5, 0.4),
    "lattice_red": pbr("LatticeRed", STYLE.PIPE_RED, 0.5, 0.3),
    "pond": pbr("PondDark", "#24343c", 0.22, 0.04),
    "pond_blue": pbr("PondBlue", "#3d5c6e", 0.28, 0.04),
    "liner": pbr("Liner", "#3a464c", 0.65, 0.0),
    "fence": pbr("Fence", STYLE.GALV, 0.45, 0.55),
    "cabin": pbr("Cabin", STYLE.CABIN, STYLE.PAINT_WHITE_ROUGH, 0.04),
    "found": pbr("Foundation", STYLE.CONCRETE, STYLE.CONCRETE_ROUGH, 0.0),
}

EM = {
    "valve": emit("Emit_Valve", *STYLE.EMIT["valve"]),
    "flame_core": emit("Emit_FlameCore", *STYLE.EMIT["flame_core"]),
    "flame_tip": emit("Emit_FlameTip", *STYLE.EMIT["flame_tip"]),
    "pilot": emit("Emit_Pilot", *STYLE.EMIT["pilot"]),
    "red": emit("Emit_Red", *STYLE.EMIT["red"]),
    "white": emit("Emit_White", *STYLE.EMIT["white"]),
    "warm": emit("Emit_Warm", *STYLE.EMIT["warm"]),
    "sodium": emit("Emit_Sodium", *STYLE.EMIT["sodium"]),
}

BODY = []
DRESS = []
KEEP = []


def link(ob, bucket):
    bucket.append(ob)
    return ob


def shade(ob):
    mesh = ob.data
    if hasattr(mesh, "use_auto_smooth"):
        mesh.use_auto_smooth = True
    for p in mesh.polygons:
        p.use_smooth = True


def box(name, loc, size, mat, bucket=BODY):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(mat)
    return link(ob, bucket)


def cyl(name, loc, radius, depth, mat, verts=20, bucket=BODY, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(mat)
    shade(ob)
    return link(ob, bucket)


def cone(name, loc, r1, r2, depth, mat, verts=16, bucket=BODY):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(mat)
    shade(ob)
    return link(ob, bucket)


def sphere(name, loc, radius, mat, bucket=BODY, segs=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=8, radius=radius, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(mat)
    shade(ob)
    return link(ob, bucket)


def pipe(name, a, b, radius, mat, bucket=BODY, verts=8):
    a, b = Vector(a), Vector(b)
    d = b - a
    length = d.length
    if length < 1e-4:
        return None
    mid = (a + b) / 2
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=length, location=mid)
    ob = bpy.context.object
    ob.name = name
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = d.to_track_quat("Z", "Y")
    ob.data.materials.append(mat)
    shade(ob)
    return link(ob, bucket)


def wall_rect(name, cx, cy, sx, sy, h=0.18, t=0.06, mat=None):
    mat = mat or MAT["wall"]
    z = h / 2
    box(f"{name}_n", (cx, cy + sy / 2, z), (sx, t, h), mat)
    box(f"{name}_s", (cx, cy - sy / 2, z), (sx, t, h), mat)
    box(f"{name}_e", (cx + sx / 2, cy, z), (t, sy, h), mat)
    box(f"{name}_w", (cx - sx / 2, cy, z), (t, sy, h), mat)


def fence_rect(name, cx, cy, sx, sy, h=0.28):
    t = 0.025
    z = h / 2
    box(f"{name}_n", (cx, cy + sy / 2, z), (sx, t, h), MAT["fence"])
    box(f"{name}_s", (cx, cy - sy / 2, z), (sx, t, h), MAT["fence"])
    box(f"{name}_e", (cx + sx / 2, cy, z), (t, sy, h), MAT["fence"])
    box(f"{name}_w", (cx - sx / 2, cy, z), (t, sy, h), MAT["fence"])


def stairs(name, x, y, z0, h, mat=None):
    mat = mat or MAT["steel"]
    steps = 7
    for i in range(steps):
        box(f"{name}_{i}", (x, y + i * 0.05, z0 + (i + 0.5) * h / steps), (0.12, 0.05, h / steps), mat, DRESS)


def railing_ring(name, x, y, z, r):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.012, location=(x, y, z), major_segments=20, minor_segments=6)
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(MAT["steel"])
    return link(ob, DRESS)


def tank(name, x, y, r, h, roof="shallow"):
    cyl(f"{name}_shell", (x, y, h / 2), r, h, MAT["yellow"], verts=24)
    if roof == "cone":
        # Crop 03: second-group tanks have a clear conical roof.
        cone(f"{name}_roof", (x, y, h + r * 0.28), r * 1.02, 0.03, r * 0.56, MAT["yellow_dk"], verts=20)
    else:
        # Crops 01/02: the two large main-farm tanks have shallow, nearly flat dome roofs.
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=r * 0.98, location=(x, y, h))
        dome = bpy.context.object
        dome.name = f"{name}_roof"
        dome.scale = (1.0, 1.0, 0.22)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        dome.data.materials.append(MAT["yellow_dk"])
        shade(dome)
        link(dome, BODY)
        railing_ring(f"{name}_rail", x, y, h + 0.06, r * 0.92)
    stairs(f"{name}_stair", x + r + 0.04, y - 0.12, 0.02, h)
    cyl(f"{name}_ladder", (x - r - 0.03, y, h / 2), 0.018, h, MAT["steel"], verts=6, bucket=DRESS)
    pipe(f"{name}_out", (x, y, 0.12), (x, y - r - 0.35, 0.12), 0.03, MAT["pipe"])


def vessel_small(name, x, y):
    h, r = STYLE.VESSEL_H, STYLE.VESSEL_R
    cyl(f"{name}_shell", (x, y, h / 2), r, h, MAT["yellow"], verts=12)
    sphere(f"{name}_top", (x, y, h), r * 0.95, MAT["yellow"], segs=10)
    cyl(f"{name}_fit", (x, y, h + 0.08), 0.025, 0.06, MAT["white"], verts=8, bucket=DRESS)


def lattice_tower(name, x, y, h, base=0.28, top=0.16, mat=None, bucket=BODY):
    mat = mat or MAT["lattice"]
    legs = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for i, (sx, sy) in enumerate(legs):
        pipe(
            f"{name}_leg{i}",
            (x + sx * base / 2, y + sy * base / 2, 0.02),
            (x + sx * top / 2, y + sy * top / 2, h),
            0.018,
            mat,
            bucket,
            verts=6,
        )
    levels = 7
    for lv in range(levels + 1):
        t = lv / levels
        z = 0.08 + t * (h - 0.08)
        w = base * (1 - t) + top * t
        corners = [(x + sx * w / 2, y + sy * w / 2, z) for sx, sy in legs]
        for i in range(4):
            pipe(f"{name}_ring{lv}_{i}", corners[i], corners[(i + 1) % 4], 0.01, mat, bucket, verts=5)
        if lv < levels:
            t2 = (lv + 1) / levels
            z2 = 0.08 + t2 * (h - 0.08)
            w2 = base * (1 - t2) + top * t2
            nxt = [(x + sx * w2 / 2, y + sy * w2 / 2, z2) for sx, sy in legs]
            for i in range(4):
                pipe(f"{name}_x{lv}_{i}a", corners[i], nxt[(i + 1) % 4], 0.008, mat, bucket, verts=4)


def building(name, x, y, sx, sy, h, wall, roof, windows=True):
    box(f"{name}_wall", (x, y, h / 2), (sx, sy, h), wall)
    box(f"{name}_roof", (x, y, h + 0.03), (sx * 1.04, sy * 1.04, 0.06), roof)
    if windows:
        n = max(1, int(sx / 0.35))
        for i in range(n):
            wx = x - sx / 2 + 0.18 + i * (sx - 0.3) / max(1, n - 1) if n > 1 else x
            box(f"{name}_win{i}", (wx, y + sy / 2 + 0.01, h * 0.55), (0.1, 0.02, 0.1), EM["warm"], KEEP)


def cabin_row(name, x0, y, n, dx=0.42):
    for i in range(n):
        building(f"{name}_{i}", x0 + i * dx, y, 0.36, 0.26, 0.42, MAT["cabin"], MAT["grey"], windows=True)


def rack_run(name, x0, y0, x1, y1, z=STYLE.RACK_Z, pipes=4):
    length = math.hypot(x1 - x0, y1 - y0)
    bays = max(2, int(length / 0.7))
    for i in range(bays + 1):
        t = i / bays
        x = x0 + (x1 - x0) * t
        y = y0 + (y1 - y0) * t
        box(f"{name}_postL{i}", (x, y - 0.12, z / 2), (0.04, 0.04, z), MAT["steel_dk"])
        box(f"{name}_postR{i}", (x, y + 0.12, z / 2), (0.04, 0.04, z), MAT["steel_dk"])
        box(f"{name}_beam{i}", (x, y, z), (0.05, 0.28, 0.03), MAT["steel"])
    for p in range(pipes):
        oy = -0.09 + p * 0.06
        pipe(f"{name}_p{p}", (x0, y0 + oy, z + 0.04), (x1, y1 + oy, z + 0.04), 0.018, MAT["pipe"], verts=6)


def ground_corridor(name, pts, n=5):
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        for k in range(n):
            off = (k - (n - 1) / 2) * 0.05
            pipe(
                f"{name}_{i}_{k}",
                (a[0], a[1] + off, 0.08),
                (b[0], b[1] + off, 0.08),
                0.016,
                MAT["pipe_dk"],
                verts=6,
            )
        # fence along the run
        pipe(f"{name}_f{i}a", (a[0], a[1] + 0.22, 0.16), (b[0], b[1] + 0.22, 0.16), 0.01, MAT["fence"], verts=5)
        pipe(f"{name}_f{i}b", (a[0], a[1] - 0.22, 0.16), (b[0], b[1] - 0.22, 0.16), 0.01, MAT["fence"], verts=5)


def lamp(name, x, y, h=1.15):
    cyl(f"{name}_pole", (x, y, h / 2), 0.025, h, MAT["steel_dk"], verts=8)
    box(f"{name}_head", (x, y, h + 0.04), (0.12, 0.08, 0.05), EM["sodium"], KEEP)


# ---------------------------------------------------------------------------
# Site. 02:15 master: camp in the foreground (+Y, near the dashboard camera),
# central road running to the flare in the distance (-Y). Main tank farm and
# ponds on the left (+X reads screen-left from the CPF-1 camera). Second tank
# pair and small vessel rows on the right. Process area is denser and sits
# between the road and the flare. Ground is the shared v2 concrete pad.
# ---------------------------------------------------------------------------
box("ground", (0, 0, STYLE.PAD_H / 2), (14.2, 11.2, STYLE.PAD_H), MAT["concrete"])
box("pad_curb_n", (0, 5.55, 0.2), (14.2, 0.1, 0.1), MAT["wall"])
box("pad_curb_s", (0, -5.55, 0.2), (14.2, 0.1, 0.1), MAT["wall"])
box("pad_curb_e", (7.05, 0, 0.2), (0.1, 11.2, 0.1), MAT["wall"])
box("pad_curb_w", (-7.05, 0, 0.2), (0.1, 11.2, 0.1), MAT["wall"])

# central road from the camp gate to the flare
box("road_central", (0.15, 0.15, STYLE.PAD_H + 0.01), (0.46, 9.4, 0.02), MAT["asphalt"])
box("road_cross_camp", (0.1, 3.55, STYLE.PAD_H + 0.012), (11.6, 0.32, 0.02), MAT["asphalt"])
box("road_cross_mid", (0.1, 0.55, STYLE.PAD_H + 0.012), (10.4, 0.28, 0.02), MAT["asphalt"])
box("road_cross_far", (0.1, -2.55, STYLE.PAD_H + 0.012), (10.2, 0.26, 0.02), MAT["asphalt"])
box("road_left", (3.55, 0.2, STYLE.PAD_H + 0.012), (0.26, 6.4, 0.02), MAT["asphalt"])
box("road_right", (-3.35, 0.4, STYLE.PAD_H + 0.012), (0.26, 6.2, 0.02), MAT["asphalt"])
for i in range(6):
    box(f"crossing_{i}", (-0.12 + i * 0.12, 4.55, STYLE.PAD_H + 0.03), (0.06, 0.22, 0.01), MAT["white"])
box("gate_bar", (0.15, 5.15, 0.28), (0.62, 0.04, 0.04), MAT["steel_dk"])

# camp and admin, foreground, both sides of the central road
wall_rect("cabin_yard", -2.55, 4.55, 2.3, 1.35, h=0.16, mat=MAT["wall"])
cabin_row("cabin_a", -3.45, 4.78, 4)
cabin_row("cabin_b", -3.45, 4.32, 4)
building("hall", 2.15, 4.55, 2.05, 0.78, STYLE.BUILDING_H, MAT["beige"], MAT["grey"], windows=False)
for i, ox in enumerate((-0.6, 0.0, 0.6)):
    box(f"hall_ridge_{i}", (2.15 + ox, 4.55, STYLE.BUILDING_H + 0.08), (0.48, 0.8, 0.08), MAT["grey"])
building("admin", 4.55, 4.5, 1.15, 0.78, STYLE.BUILDING_H_TALL, MAT["white"], MAT["grey"])
box("admin_base", (4.55, 4.5, 0.28), (1.18, 0.8, 0.28), MAT["brown"])

# small vessel rows and second tank pair, right of the central road
for i in range(6):
    vessel_small(f"sv_f{i}", -1.55 - i * 0.32, 2.15)
for i in range(6):
    vessel_small(f"sv_r{i}", -1.55 - i * 0.32, 2.55)
pipe("sv_header", (-1.45, 2.35, 0.22), (-3.25, 2.35, 0.22), 0.025, MAT["pipe"])
wall_rect("plot_vessels", -2.4, 2.35, 2.3, 1.15, h=0.12)

tank("t2a", -4.55, 1.55, STYLE.TANK_R_PAIR, STYLE.TANK_H_PAIR, roof="cone")
tank("t2b", -5.55, 1.55, STYLE.TANK_R_PAIR, STYLE.TANK_H_PAIR, roof="cone")
wall_rect("bund_t2", -5.05, 1.55, 2.15, 1.25, h=0.14)

# main tank farm and ponds, left of the central road
tank("t_small", 2.15, -0.55, STYLE.TANK_R_SMALL, STYLE.TANK_H_SMALL, roof="cone")
tank("t_big_a", 3.55, -1.85, STYLE.TANK_R_LARGE, STYLE.TANK_H_LARGE, roof="shallow")
tank("t_big_b", 5.15, -1.85, STYLE.TANK_R_LARGE, STYLE.TANK_H_LARGE, roof="shallow")
wall_rect("bund_small", 2.15, -0.55, 1.35, 1.25, h=0.14)
wall_rect("bund_a", 3.55, -1.85, 1.7, 1.55, h=0.14)
wall_rect("bund_b", 5.15, -1.85, 1.7, 1.55, h=0.14)

box("pond_liner", (2.35, 1.55, STYLE.PAD_H + 0.02), (1.55, 1.05, 0.04), MAT["liner"])
box("pond_water", (2.35, 1.55, STYLE.PAD_H + 0.05), (1.35, 0.86, 0.04), MAT["pond"])
fence_rect("pond_fence", 2.35, 1.55, 1.75, 1.22, h=0.22)
pipe("pond_in", (3.15, 1.15, 0.28), (2.7, 1.35, 0.18), 0.025, MAT["pipe"])
box("pond_blue", (5.55, 1.35, STYLE.PAD_H + 0.03), (1.15, 0.7, 0.03), MAT["pond_blue"])
box("pond_irr_a", (5.7, -3.55, STYLE.PAD_H + 0.03), (1.05, 0.55, 0.03), MAT["pond"])
box("pond_irr_b", (6.05, -3.85, STYLE.PAD_H + 0.025), (0.55, 0.34, 0.025), MAT["pond"])

# denser process area, centre, toward the flare
building("pb_long", -0.85, -0.85, 1.55, 0.55, 0.62, MAT["beige"], MAT["grey"])
building("pb_a", 0.85, -1.15, 0.7, 0.48, 0.5, MAT["beige"], MAT["grey"])
building("pb_b", 1.55, -0.55, 0.58, 0.42, 0.46, MAT["white"], MAT["grey"])
building("pb_mod", -1.55, -0.45, 0.62, 0.36, 0.42, MAT["cabin"], MAT["grey"])
building("pb_c", -0.35, -1.85, 0.85, 0.48, 0.55, MAT["beige"], MAT["grey"])
building("pb_d", 1.15, -2.15, 0.7, 0.42, 0.48, MAT["white"], MAT["grey"])
box("shelter_roof", (0.15, -1.45, 0.62), (0.85, 0.46, 0.04), MAT["steel_dk"])
for dx, dy in ((-0.34, -0.16), (0.34, -0.16), (-0.34, 0.16), (0.34, 0.16)):
    box(f"shelter_p_{dx}_{dy}", (0.15 + dx, -1.45 + dy, 0.32), (0.05, 0.05, 0.58), MAT["steel"])

cyl("col_main", (0.55, -0.15, STYLE.COLUMN_H / 2), STYLE.COLUMN_R, STYLE.COLUMN_H, MAT["white"], verts=16)
for z in (1.1, 2.1, 3.1):
    railing_ring(f"col_main_p{z}", 0.55, -0.15, z, STYLE.COLUMN_R + 0.08)
cyl("col_b", (-0.15, -0.35, STYLE.COLUMN_H_TALL * 0.42), 0.16, STYLE.COLUMN_H_TALL * 0.84, MAT["grey"], verts=14)
cyl("incl_a", (1.35, -0.95, 0.55), 0.14, 0.95, MAT["grey"], verts=12, rot=(0, math.radians(62), 0.3))
cyl("incl_b", (1.7, -1.15, 0.5), 0.13, 0.85, MAT["grey"], verts=12, rot=(0, math.radians(58), -0.2))

lattice_tower("lattice", -1.15, -1.55, 4.3, base=0.36, top=0.16)
lattice_tower("lattice_base", -1.15, -1.55, 0.75, base=0.44, top=0.36, mat=MAT["lattice_red"])

for i, z in enumerate((0.7, 1.55, 2.4, 3.2)):
    cyl(f"stack_seg{i}", (1.85, -2.85, z), 0.15, 0.82, MAT["white"], verts=16)
cyl("stack_open", (1.85, -2.85, 3.7), 0.12, 0.08, MAT["steel_dk"], verts=16)
box("stack_base_eq", (1.5, -2.85, 0.28), (0.38, 0.3, 0.32), MAT["steel_dk"])

rack_run("rack_main", -1.7, -2.35, 1.7, -2.35, z=STYLE.RACK_Z, pipes=4)
rack_run("rack_cross", 0.15, -3.3, 0.15, 0.2, z=STYLE.RACK_Z - 0.06, pipes=3)
rack_run("rack_tanks", 1.9, -0.15, 4.6, -0.15, z=STYLE.RACK_Z - 0.08, pipes=3)
ground_corridor("corr", [(-1.9, -3.15), (-1.9, 0.4), (0.0, 0.4)], n=5)

# construction yard, right foreground, clear of the camp
cyl("found_ring_a", (-5.7, 3.35, 0.2), 0.4, 0.1, MAT["found"], verts=20)
cyl("found_ring_b", (-5.7, 4.05, 0.19), 0.26, 0.08, MAT["found"], verts=16)
box("found_slab", (-4.55, 3.7, 0.18), (1.05, 0.55, 0.06), MAT["found"])
for i in range(4):
    for j in range(2):
        box(f"footing_{i}_{j}", (-4.9 + i * 0.24, 3.55 + j * 0.26, 0.22), (0.1, 0.1, 0.08), MAT["concrete"])
box("crane_base", (-4.3, 2.7, 0.26), (0.28, 0.22, 0.22), MAT["steel_dk"])
pipe("crane_boom", (-4.3, 2.7, 0.4), (-3.6, 2.15, 1.35), 0.025, MAT["steel"])

# flare pit at the far end of the central road
fx, fy = FLARE_XY
wall_rect("flare_pit", fx, fy, 2.15, 1.7, h=0.24, t=0.08)
fence_rect("flare_fence", fx, fy, 1.9, 1.48, h=0.32)
box("flare_pad", (fx, fy, STYLE.PAD_H + 0.02), (1.55, 1.2, 0.04), MAT["concrete"])
lattice_tower("flare_lat", fx + 0.16, fy, 3.6, base=0.32, top=0.18, mat=MAT["steel_dk"])
cyl("flare_riser", (fx, fy, STYLE.FLARE_H_CPF / 2), 0.07, STYLE.FLARE_H_CPF, MAT["steel_dk"], verts=12)
box("flare_plat", (fx, fy, STYLE.FLARE_H_CPF - 0.15), (0.36, 0.36, 0.04), MAT["steel"], DRESS)
pipe("flare_feed", (fx + 0.7, fy + 0.7, 0.28), (fx + 0.12, fy, 1.3), 0.04, MAT["pipe_dk"])
cyl("flare_ladder", (fx - 0.1, fy, STYLE.FLARE_H_CPF / 2), 0.014, STYLE.FLARE_H_CPF - 0.3, MAT["steel"], verts=6, bucket=DRESS)

# inlet valves on the near plant edge, names unchanged
for i, x in enumerate((-1.3, 0.0, 1.3)):
    cyl(f"inlet_stem_{i}", (x, 5.15, 0.7), 0.03, 0.7, MAT["steel_dk"], verts=8)
    sphere(f"InletValve_{i+1}", (x, 5.15, 1.15), 0.1, EM["valve"], KEEP, segs=12)

for i, (x, y) in enumerate(((-2.4, 3.4), (2.6, 3.4), (-2.2, -2.4), (2.4, -3.3), (0.15, 4.9), (-4.6, 0.2))):
    lamp(f"lamp{i}", x, y)

def flame_node(name, loc, r, h, mat):
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=r, radius2=0.02, depth=h, location=(0, 0, h / 2))
    ob = bpy.context.object
    ob.name = name
    ob.location = loc
    ob.data.materials.append(mat)
    KEEP.append(ob)
    return ob

flame_z = STYLE.FLARE_H_CPF + 0.02
flame_node("Flame_Core", (fx, fy, flame_z), STYLE.FLAME_CORE_R, STYLE.FLAME_CORE_H, EM["flame_core"])
flame_node("Flame_Tip", (fx, fy, flame_z + STYLE.FLAME_CORE_H * 0.45), STYLE.FLAME_TIP_R, STYLE.FLAME_TIP_H, EM["flame_tip"])
sphere("Pilot", (fx + 0.08, fy, flame_z - 0.08), 0.03, EM["pilot"], KEEP, segs=8)

for name, loc in (
    ("av1", (-1.15, -1.55, 4.32)),
    ("av2", (1.85, -2.85, 3.78)),
    ("av3", (fx, fy, STYLE.FLARE_H_CPF + 0.05)),
):
    sphere(name, loc, 0.035, EM["red"], KEEP, segs=8)

for i, (x, y, z) in enumerate((
    (2.15, -0.55, STYLE.TANK_H_SMALL + 0.2),
    (3.55, -1.85, STYLE.TANK_H_LARGE + 0.15),
    (5.15, -1.85, STYLE.TANK_H_LARGE + 0.15),
    (-4.55, 1.55, STYLE.TANK_H_PAIR + 0.2),
    (-5.55, 1.55, STYLE.TANK_H_PAIR + 0.2),
)):
    sphere(f"tl{i}", (x, y, z), 0.028, EM["warm"], KEEP, segs=8)

for i, (x, y) in enumerate(((-3.2, 3.2), (3.4, 0.4), (0.2, -3.2))):
    cyl(f"mast{i}", (x, y, STYLE.MAST_H / 2), 0.028, STYLE.MAST_H, MAT["steel"], verts=8)
    sphere(f"ml{i}", (x, y, STYLE.MAST_H + 0.05), 0.045, EM["white"], KEEP, segs=8)


def join_named(objs, name, mat_fallback=None):
    objs = [o for o in objs if o and o.name in bpy.data.objects]
    if not objs:
        return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    # origin at world 0 so the model origin stays at base centre
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return ob


# Window / tank / mast / aviation / sodium collections as single named nodes
def collect_prefix(prefixes):
    out = []
    for o in list(bpy.data.objects):
        if any(o.name.startswith(p) or o.name == p for p in prefixes):
            out.append(o)
    return out


# Keep InletValve_* as separate named nodes (already named).
# Group the small emissive bits.
join_named([o for o in bpy.data.objects if o.name.startswith("av")], "AviationLights")
join_named([o for o in bpy.data.objects if o.name.startswith("ml")], "MastLights")
join_named([o for o in bpy.data.objects if "_win" in o.name], "WindowLights")
join_named([o for o in bpy.data.objects if o.name.startswith("tl")], "TankLights")
join_named([o for o in bpy.data.objects if o.name.endswith("_head") and o.name.startswith("lamp")], "SodiumLights")

# Body and dressing
body_objs = [o for o in BODY if o.name in bpy.data.objects and o.name not in ("cpf1_Body",)]
# BODY list still holds joined-away objects; filter live mesh objects that are not keep/emissive
keep_names = {
    "InletValve_1",
    "InletValve_2",
    "InletValve_3",
    "Flame_Core",
    "Flame_Tip",
    "Pilot",
    "AviationLights",
    "MastLights",
    "WindowLights",
    "TankLights",
    "SodiumLights",
}
dress_live = [o for o in bpy.data.objects if o.type == "MESH" and o in DRESS]
body_live = [o for o in bpy.data.objects if o.type == "MESH" and o.name not in keep_names and o not in dress_live]
join_named(body_live, "cpf1_Body")
join_named(dress_live, "cpf1_Dressing")

# root empty
root = bpy.data.objects.new("cpf1", None)
bpy.context.collection.objects.link(root)
for o in list(bpy.data.objects):
    if o != root and o.parent is None:
        o.parent = root

# UV unwrap body so WebP textures export cleanly
for name in ("cpf1_Body", "cpf1_Dressing"):
    ob = bpy.data.objects.get(name)
    if not ob:
        continue
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")

# export
out = os.path.join(RAW, "cpf1.glb")
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="WEBP",
    export_image_quality=80,
    export_cameras=False,
    export_lights=False,
)
print("EXPORTED", out, os.path.getsize(out))

# preview, night-ish
cam_data = bpy.data.cameras.new("preview_cam")
cam = bpy.data.objects.new("preview_cam", cam_data)
bpy.context.collection.objects.link(cam)
cam.location = (9.5, 11.5, 8.2)
cam.rotation_euler = (math.radians(62), 0, math.radians(140))
scene.camera = cam
light_data = bpy.data.lights.new("sun", "SUN")
light_data.energy = 2.2
light_data.color = (0.55, 0.65, 0.9)
light = bpy.data.objects.new("sun", light_data)
bpy.context.collection.objects.link(light)
light.rotation_euler = (math.radians(40), 0, math.radians(30))
fill = bpy.data.lights.new("fill", "AREA")
fill.energy = 80
fill.color = (1.0, 0.72, 0.4)
fill_ob = bpy.data.objects.new("fill", fill)
bpy.context.collection.objects.link(fill_ob)
fill_ob.location = (0, 0, 8)
world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.02, 0.025, 0.04, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.4
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 960
scene.render.resolution_y = 720
scene.render.image_settings.file_format = "PNG"
views = {
    "cpf1_v3_preview.png": ((9.5, 11.5, 8.2), (math.radians(62), 0, math.radians(140))),
    "cpf1_v3_top.png": ((0.0, 0.0, 18.0), (0.0, 0.0, 0.0)),
    "cpf1_v3_camp.png": ((1.2, 12.4, 6.4), (math.radians(64), 0, math.radians(180))),
}
for fname, (loc, rot) in views.items():
    cam.location = loc
    cam.rotation_euler = rot
    if fname.endswith("top.png"):
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = 18.5
    else:
        cam_data.type = "PERSP"
        cam_data.lens = 35
    scene.render.filepath = os.path.join(PREV, fname)
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", scene.render.filepath)

# stats
mins = Vector((1e9, 1e9, 1e9))
maxs = Vector((-1e9, -1e9, -1e9))
tris = 0
for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    o.data.calc_loop_triangles()
    tris += len(o.data.loop_triangles)
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        mins.x, mins.y, mins.z = min(mins.x, w.x), min(mins.y, w.y), min(mins.z, w.z)
        maxs.x, maxs.y, maxs.z = max(maxs.x, w.x), max(maxs.y, w.y), max(maxs.z, w.z)
print("TRIS", tris)
print("BBOX", tuple(mins), tuple(maxs), "SIZE", tuple(maxs - mins))
print("NODES", sorted(o.name for o in bpy.data.objects if o.type in ("MESH", "EMPTY")))
