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
# Existing flare inspect point is three.js (-6.4, 4.6) => Blender (-6.4, -4.6).
FLARE_XY = (-6.4, -4.6)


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
    "sand": pbr("Sand", "#9a8b74", 0.9, 0.0, IMG_SAND),
    "asphalt": pbr("Asphalt", "#4a5058", 0.82, 0.0, IMG_ASPH),
    "concrete": pbr("Concrete", "#a39e94", 0.86, 0.0, IMG_CONC),
    "wall": pbr("Wall", "#ddd6c8", 0.72, 0.0, IMG_CONC),
    "yellow": pbr("TankYellow", "#e0b42e", 0.42, 0.08, IMG_YELLOW),
    "yellow_dk": pbr("TankYellowDark", "#c49a22", 0.44, 0.08, IMG_YELLOW),
    "white": pbr("PaintWhite", "#ececea", 0.42, 0.06, IMG_STEEL),
    "beige": pbr("Beige", "#d8c8aa", 0.55, 0.03),
    "grey": pbr("GreyRoof", "#b0b6bc", 0.4, 0.2, IMG_STEEL),
    "brown": pbr("BrownWall", "#a85a44", 0.62, 0.03),
    "steel": pbr("Steel", "#c5ccd2", 0.32, 0.8, IMG_STEEL),
    "steel_dk": pbr("SteelDark", "#5a6168", 0.45, 0.65),
    "pipe": pbr("PipeLight", "#ddd8cc", 0.38, 0.5),
    "pipe_dk": pbr("PipeDark", "#5a5a56", 0.46, 0.4),
    "lattice": pbr("Lattice", "#8a7d6c", 0.5, 0.4),
    "lattice_red": pbr("LatticeRed", "#a85040", 0.5, 0.3),
    "pond": pbr("PondDark", "#24343c", 0.16, 0.04, IMG_POND),
    "pond_blue": pbr("PondBlue", "#3d6d8a", 0.18, 0.04),
    "liner": pbr("Liner", "#3a464c", 0.65, 0.0),
    "fence": pbr("Fence", "#b0b6bc", 0.4, 0.55),
    "cabin": pbr("Cabin", "#f2f0ea", 0.48, 0.04),
    "found": pbr("Foundation", "#d0cac0", 0.84, 0.0, IMG_CONC),
}

EM = {
    "valve": emit("Emit_Valve", "#ff3333", 4.0),
    "flame_core": emit("Emit_FlameCore", "#ff7a1a", 6.0, 0.9),
    "flame_tip": emit("Emit_FlameTip", "#ffe2a0", 8.0, 0.9),
    "pilot": emit("Emit_Pilot", "#ff8a3a", 5.0),
    "red": emit("Emit_Red", "#ff3333", 5.0),
    "white": emit("Emit_White", "#e6f2ff", 3.0),
    "warm": emit("Emit_Warm", "#ffd2a0", 3.0),
    "sodium": emit("Emit_Sodium", "#ffae42", 5.0),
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
    h = h * 1.25
    r = r * 1.08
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
    h, r = 0.42, 0.13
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


def cabin_row(name, x0, y, n, dx=0.38):
    for i in range(n):
        building(f"{name}_{i}", x0 + i * dx, y, 0.32, 0.22, 0.22, MAT["cabin"], MAT["grey"], windows=True)


def rack_run(name, x0, y0, x1, y1, z=0.55, pipes=4):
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
# Site. Camp sits on +Y (near the dashboard CPF-1 camera). The flare stays on
# the inspect point. Plots sit apart, with open sand and roads between them.
# Process, tanks and vessels are shifted away from the flare so the pit reads
# as its own plot. The continuous outer wall is omitted: the footage does not
# show that boundary.
# ---------------------------------------------------------------------------
box("ground", (0, 0, -0.03), (15.6, 12.6, 0.06), MAT["sand"])

# roads with open desert between plots
box("road_central", (1.55, 0.05, 0.01), (0.4, 10.6, 0.02), MAT["asphalt"])
box("road_cross_camp", (0.5, 4.5, 0.012), (12.4, 0.3, 0.02), MAT["asphalt"])
box("road_cross_mid", (1.3, 1.15, 0.012), (9.6, 0.26, 0.02), MAT["asphalt"])
box("road_cross_tanks", (2.2, -2.45, 0.012), (7.6, 0.26, 0.02), MAT["asphalt"])
box("road_west", (-2.15, 0.55, 0.012), (0.26, 6.6, 0.02), MAT["asphalt"])
box("road_east", (5.7, 0.15, 0.012), (0.26, 6.2, 0.02), MAT["asphalt"])
box("road_flare", (-4.55, -3.15, 0.012), (2.2, 0.24, 0.02), MAT["asphalt"])
cyl("road_curve", (1.55, 5.55, 0.012), 0.62, 0.02, MAT["asphalt"], verts=20)
for i in range(6):
    box(f"crossing_{i}", (1.2 + i * 0.12, 5.15, 0.025), (0.06, 0.24, 0.01), MAT["white"])
box("gate_bar", (1.55, 5.85, 0.12), (0.62, 0.04, 0.04), MAT["brown"])

# plot walls, kept tight to each plot so sand gaps remain visible
wall_rect("plot_camp", -1.2, 5.5, 5.6, 1.25, h=0.12)
wall_rect("plot_vessels", 4.15, 2.35, 2.15, 1.05, h=0.12)
wall_rect("plot_t2", 6.6, 2.4, 1.7, 1.05, h=0.12)
wall_rect("plot_process", 2.7, -0.15, 3.3, 1.45, h=0.12)
wall_rect("plot_tanks", 3.35, -4.7, 5.0, 1.7, h=0.14)
wall_rect("plot_pond", -0.15, -3.45, 1.7, 1.2, h=0.11)
wall_rect("plot_build", -6.45, 2.55, 1.9, 1.55, h=0.11)

# camp and admin on the near / north side, matching the 02:15 master foreground
wall_rect("cabin_yard_a", -5.75, 5.5, 1.85, 1.25, h=0.14, mat=MAT["brown"])
cabin_row("cabin_a", -6.4, 5.72, 4)
cabin_row("cabin_b", -6.4, 5.28, 4)
building("hall", -1.55, 5.5, 1.85, 0.64, 0.52, MAT["beige"], MAT["grey"], windows=False)
for i, ox in enumerate((-0.55, -0.05, 0.45)):
    box(f"hall_ridge_{i}", (-1.55 + ox, 5.5, 0.58), (0.42, 0.66, 0.08), MAT["grey"])
for i in range(3):
    box(f"hall_bay_{i}", (-2.4, 5.26 + i * 0.22, 0.2), (0.08, 0.08, 0.4), MAT["steel"])
building("admin", 2.2, 5.5, 1.0, 0.66, 0.82, MAT["white"], MAT["grey"])
box("admin_base", (2.2, 5.5, 0.15), (1.02, 0.68, 0.3), MAT["brown"])
box("admin_stair", (2.78, 5.5, 0.38), (0.12, 0.22, 0.76), MAT["steel"], DRESS)
for i, (px, py) in enumerate(((-0.35, 5.82), (0.25, 5.84), (2.9, 5.84))):
    cyl(f"palm_t{i}", (px, py, 0.28), 0.03, 0.56, MAT["brown"], verts=6)
    sphere(f"palm_c{i}", (px, py, 0.6), 0.16, MAT["yellow_dk"], segs=8)

# small yellow vessels, separate plot east of the central road
for i in range(6):
    vessel_small(f"sv_f{i}", 3.35 + i * 0.32, 2.15)
for i in range(6):
    vessel_small(f"sv_r{i}", 3.35 + i * 0.32, 2.55)
pipe("sv_header", (3.25, 2.35, 0.1), (5.05, 2.35, 0.1), 0.025, MAT["pipe"])

# second tank group: two conical-roof tanks, crop 03
tank("t2a", 6.2, 2.4, 0.36, 0.95, roof="cone")
tank("t2b", 7.0, 2.4, 0.36, 0.95, roof="cone")
wall_rect("bund_t2", 6.6, 2.4, 1.65, 1.0, h=0.13)

# main tank farm: three tanks in separate bunds, on the far plot and clear of the flare
# Smaller conical tank stays on the near side of the farm so all three read
# from the dashboard CPF-1 camera.
tank("t_small", 1.45, -4.05, 0.4, 0.85, roof="cone")
tank("t_big_a", 3.35, -5.15, 0.58, 0.95, roof="shallow")
tank("t_big_b", 5.5, -5.15, 0.58, 0.95, roof="shallow")
wall_rect("bund_small", 1.45, -4.05, 1.2, 1.05, h=0.14)
wall_rect("bund_a", 3.35, -5.15, 1.5, 1.3, h=0.14)
wall_rect("bund_b", 5.5, -5.15, 1.5, 1.3, h=0.14)

# dark lined pond, in front of the main tank farm and clear of the flare pit
box("pond_liner", (-0.15, -3.45, 0.02), (1.4, 0.95, 0.04), MAT["liner"])
box("pond_water", (-0.15, -3.45, 0.06), (1.22, 0.78, 0.04), MAT["pond"])
MAT["pond"].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = rgba("#1a2830")
fence_rect("pond_fence", -0.15, -3.45, 1.6, 1.12, h=0.2)
pipe("pond_in", (0.65, -3.05, 0.18), (0.4, -3.25, 0.08), 0.025, MAT["pipe"])

# other ponds, approximate, east edge
box("pond_blue", (6.85, -3.2, 0.04), (1.0, 0.62, 0.03), MAT["pond_blue"])
box("pond_irr_a", (6.7, -4.7, 0.035), (0.95, 0.5, 0.03), MAT["pond"])
box("pond_irr_b", (7.0, -4.95, 0.03), (0.5, 0.32, 0.025), MAT["pond"])

# process buildings, approximate, kept in the process plot and east of the flare
building("pb_long", 2.15, 0.05, 1.4, 0.42, 0.4, MAT["beige"], MAT["grey"])
building("pb_a", 3.55, -0.4, 0.58, 0.38, 0.3, MAT["beige"], MAT["grey"])
building("pb_b", 4.1, 0.22, 0.46, 0.34, 0.26, MAT["white"], MAT["grey"])
building("pb_mod", 1.35, 0.35, 0.54, 0.28, 0.24, MAT["cabin"], MAT["grey"])
box("shelter_roof", (3.05, -0.78, 0.36), (0.72, 0.38, 0.04), MAT["brown"])
for dx, dy in ((-0.3, -0.12), (0.3, -0.12), (-0.3, 0.12), (0.3, 0.12)):
    box(f"shelter_p_{dx}_{dy}", (3.05 + dx, -0.78 + dy, 0.18), (0.05, 0.05, 0.36), MAT["steel"])

# process columns: visible ones only
cyl("col_main", (2.75, -0.05, 0.85), 0.16, 1.7, MAT["yellow"], verts=16)
for z in (0.55, 1.05, 1.5):
    railing_ring(f"col_main_p{z}", 2.75, -0.05, z, 0.22)
pipe("col_main_top", (2.75, -0.05, 1.7), (3.05, 0.15, 1.45), 0.03, MAT["pipe"])
cyl("col_b", (2.25, 0.25, 0.7), 0.12, 1.4, MAT["yellow"], verts=14)
cyl("incl_a", (3.35, 0.05, 0.38), 0.12, 0.7, MAT["yellow"], verts=12, rot=(0, math.radians(62), 0.3))
cyl("incl_b", (3.65, -0.15, 0.34), 0.11, 0.62, MAT["yellow"], verts=12, rot=(0, math.radians(58), -0.2))

lattice_tower("lattice", 1.7, -0.4, 4.4, base=0.34, top=0.16)
lattice_tower("lattice_base", 1.7, -0.4, 0.7, base=0.42, top=0.34, mat=MAT["lattice_red"])

for i, z in enumerate((0.45, 1.15, 1.85, 2.55)):
    cyl(f"stack_seg{i}", (6.85, -1.2, z), 0.16, 0.68, MAT["white"], verts=16)
cyl("stack_open", (6.85, -1.2, 2.95), 0.13, 0.08, MAT["steel_dk"], verts=16)
for z in (1.3, 2.0, 2.6):
    cyl(f"stack_hole{z}", (6.85, -1.03, z), 0.035, 0.04, MAT["steel_dk"], verts=8, rot=(math.radians(90), 0, 0))
box("stack_base_eq", (6.55, -1.2, 0.16), (0.35, 0.28, 0.28), MAT["pond_blue"])
lattice_tower("vent", 7.2, -1.7, 1.35, base=0.16, top=0.12, mat=MAT["yellow_dk"])
pipe("vent_pipe", (7.2, -1.7, 1.35), (7.35, -1.5, 1.15), 0.02, MAT["pipe"])

rack_run("rack_main", 0.9, -0.95, 4.6, -0.95, z=0.58, pipes=4)
rack_run("rack_cross", 3.2, -1.9, 3.2, 1.0, z=0.52, pipes=3)
rack_run("rack_tanks", 1.6, -3.05, 4.8, -3.05, z=0.42, pipes=3)
ground_corridor("corr", [(-1.7, -1.55), (-1.7, 2.2), (0.6, 2.2)], n=5)

# construction yard, west plot with open ground around it
cyl("found_ring_a", (-6.7, 2.3, 0.06), 0.38, 0.1, MAT["found"], verts=20)
cyl("found_ring_a_in", (-6.7, 2.3, 0.07), 0.28, 0.08, MAT["sand"], verts=20)
cyl("found_ring_b", (-6.7, 3.0, 0.05), 0.24, 0.08, MAT["found"], verts=16)
cyl("found_ring_b_in", (-6.7, 3.0, 0.06), 0.16, 0.06, MAT["sand"], verts=16)
box("found_slab", (-5.55, 2.65, 0.04), (1.0, 0.52, 0.06), MAT["found"])
for i in range(4):
    for j in range(2):
        box(f"footing_{i}_{j}", (-5.9 + i * 0.24, 2.5 + j * 0.26, 0.09), (0.1, 0.1, 0.08), MAT["concrete"])
for i in range(5):
    cyl(f"lay_pipe_{i}", (-7.15, 1.75 + i * 0.08, 0.06), 0.03, 0.55, MAT["pipe"], verts=8, rot=(0, math.radians(90), 0))
box("crane_base", (-0.3, -1.35, 0.12), (0.28, 0.22, 0.2), MAT["brown"])
pipe("crane_boom", (-0.3, -1.35, 0.25), (0.4, -0.85, 1.15), 0.025, MAT["yellow_dk"])

# flare pit at the existing inspect point, with open sand toward the process plots
fx, fy = FLARE_XY
wall_rect("flare_pit", fx, fy, 2.3, 2.1, h=0.22, t=0.08)
fence_rect("flare_fence", fx, fy, 2.05, 1.85, h=0.32)
box("flare_pad", (fx, fy, 0.03), (1.7, 1.5, 0.04), MAT["concrete"])
lattice_tower("flare_lat", fx + 0.18, fy, 4.6, base=0.38, top=0.22, mat=MAT["steel_dk"])
cyl("flare_riser", (fx, fy, 3.35), 0.08, 6.7, MAT["steel_dk"], verts=12)
box("flare_plat", (fx, fy, 5.55), (0.42, 0.42, 0.04), MAT["steel"], DRESS)
pipe("flare_feed", (fx + 0.9, fy, 0.2), (fx + 0.15, fy, 1.4), 0.05, MAT["pipe_dk"])
pipe("flare_feed2", (fx + 0.15, fy, 1.4), (fx, fy, 2.2), 0.045, MAT["pipe_dk"])
cyl("flare_ladder", (fx - 0.12, fy, 2.6), 0.015, 5.2, MAT["steel"], verts=6, bucket=DRESS)

# inlet header on the plant side of the open flare approach
for i, y in enumerate((-1.35, -2.15, -2.95)):
    cyl(f"inlet_stem_{i}", (-3.15, y, 0.7), 0.03, 0.7, MAT["steel_dk"], verts=8)
    sphere(f"InletValve_{i+1}", (-3.15, y, 1.15), 0.12, EM["valve"], KEEP, segs=12)

# lamps
for i, (x, y) in enumerate(((-2.15, 4.5), (3.4, 4.5), (-2.15, 1.15), (5.7, -2.45), (1.55, 5.45), (-4.55, -3.15))):
    lamp(f"lamp{i}", x, y)

# named emissive groups
# flames: origin at base so the app can scale Y for flicker
def flame_node(name, loc, r, h, mat):
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=r, radius2=0.02, depth=h, location=(0, 0, h / 2))
    ob = bpy.context.object
    ob.name = name
    ob.location = loc
    ob.data.materials.append(mat)
    KEEP.append(ob)
    return ob


flame_node("Flame_Core", (fx, fy, 6.68), 0.32, 0.95, EM["flame_core"])
flame_node("Flame_Tip", (fx, fy, 7.15), 0.18, 0.78, EM["flame_tip"])
sphere("Pilot", (fx + 0.08, fy, 6.22), 0.035, EM["pilot"], KEEP, segs=8)

# aviation lights on lattice and stack
for name, loc in (
    ("av1", (1.7, -0.4, 4.42)),
    ("av2", (6.85, -1.2, 3.02)),
    ("av3", (fx, fy, 6.55)),
):
    sphere(name, loc, 0.04, EM["red"], KEEP, segs=8)

# tank lights
for i, (x, y, z) in enumerate(((1.45, -4.55, 1.15), (4.15, -4.7, 1.15), (5.5, -4.7, 1.05), (6.2, 2.25, 1.15), (7.0, 2.25, 1.15))):
    sphere(f"tl{i}", (x, y, z), 0.03, EM["warm"], KEEP, segs=8)

# mast lights
for i, (x, y) in enumerate(((-3.4, 3.7), (4.6, 0.7), (1.2, -2.0))):
    cyl(f"mast{i}", (x, y, 0.9), 0.03, 1.8, MAT["steel"], verts=8)
    sphere(f"ml{i}", (x, y, 1.85), 0.05, EM["white"], KEEP, segs=8)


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
