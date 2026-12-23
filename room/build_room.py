"""Cozy dusk bedroom Blender 5.3 Cycles builder (kayzee-xp inspired) for Utkarsh XP.
Window with twilight dusk sky & sheer curtains, warm golden-hour sunbeam, twinkling
fairy-light bulbs, warm desk lamp pool, chunky beige 17" CRT monitor, vintage PC tower,
boombox radio, teddy plushie, potted pothos, vintage film camera, books, and cozy wall art.

Usage:
  blender --background --factory-startup --python room/build_room.py -- preview
  blender --background --factory-startup --python room/build_room.py -- final
  blender --background --factory-startup --python room/build_room.py -- path
"""
import os
import sys
import json
import math
import time
import bpy
import bmesh
from mathutils import Vector, Matrix

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, "tex")
OUT = os.path.join(HERE, "build")
SITE_ROOM = os.path.join(HERE, "..", "site", "room")
os.makedirs(OUT, exist_ok=True)
os.makedirs(SITE_ROOM, exist_ok=True)

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["preview"]
MODE = ARGS[0] if ARGS else "preview"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"

prefs = bpy.context.preferences
cprefs = prefs.addons["cycles"].preferences
gpu_ok = False
for backend in ("OPTIX", "CUDA"):
    try:
        cprefs.compute_device_type = backend
        cprefs.get_devices()
        for d in cprefs.devices:
            d.use = (d.type == backend)
            if d.use:
                gpu_ok = True
        if gpu_ok:
            scene.cycles.device = "GPU"
            print(f"CYCLES_GPU={backend}")
            break
    except Exception:
        pass
if not gpu_ok:
    scene.cycles.device = "CPU"

scene.cycles.use_denoising = True
try:
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    if gpu_ok and cprefs.compute_device_type == "OPTIX":
        scene.cycles.denoiser = "OPTIX"
except Exception:
    pass
scene.cycles.max_bounces = 10
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 6
scene.cycles.transparent_max_bounces = 8
scene.cycles.sample_clamp_indirect = 10.0

static = []
def reg(o, s=True):
    if s:
        static.append(o)
    return o

def set_in(b, k, v):
    if k in b.inputs:
        b.inputs[k].default_value = v

def mat_pbr(name, color, roughness=0.5, metallic=0.0, coat=0.0, sheen=0.0,
            subsurf=0.0, trans=0.0, alpha=1.0, emission=None, em_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    set_in(b, "Base Color", (*color, 1.0))
    set_in(b, "Roughness", roughness)
    set_in(b, "Metallic", metallic)
    set_in(b, "Coat Weight", coat)
    if sheen > 0:
        set_in(b, "Sheen Weight", sheen)
        set_in(b, "Sheen Roughness", 0.55)
    if subsurf > 0:
        set_in(b, "Subsurface Weight", subsurf)
        set_in(b, "Subsurface Scale", 0.012)
    if trans > 0:
        set_in(b, "Transmission Weight", trans)
    if alpha < 1.0:
        set_in(b, "Alpha", alpha)
    if emission is not None and em_strength > 0:
        set_in(b, "Emission Color", (*emission, 1.0))
        set_in(b, "Emission Strength", em_strength)
    return m

def load_img(fn, cs="sRGB"):
    p = os.path.join(TEX, fn)
    if not os.path.exists(p):
        return None
    img = bpy.data.images.load(p)
    try:
        img.colorspace_settings.name = cs
    except Exception:
        pass
    return img

def mat_tex(name, col_f=None, rough_f=None, bump_f=None, color=(0.5, 0.5, 0.5),
            roughness=0.5, metallic=0.0, coat=0.0, bump_str=0.08, emit_str=0.0,
            uv_scale=(1, 1, 1), box_proj=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    set_in(b, "Base Color", (*color, 1.0))
    set_in(b, "Roughness", roughness)
    set_in(b, "Metallic", metallic)
    set_in(b, "Coat Weight", coat)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = uv_scale
    nt.links.new(tc.outputs["Object" if box_proj else "UV"], mp.inputs["Vector"])

    def add_t(fn, cs):
        im = load_img(fn, cs)
        if not im:
            return None
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = im
        if box_proj:
            tn.projection = "BOX"
            tn.projection_blend = 0.2
        nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
        return tn

    if col_f:
        t = add_t(col_f, "sRGB")
        if t:
            nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
            if emit_str > 0:
                nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
                set_in(b, "Emission Strength", emit_str)
    if rough_f:
        t = add_t(rough_f, "Non-Color")
        if t:
            nt.links.new(t.outputs["Color"], b.inputs["Roughness"])
    if bump_f:
        t = add_t(bump_f, "Non-Color")
        if t:
            bn = nt.nodes.new("ShaderNodeBump")
            bn.inputs["Strength"].default_value = bump_str
            bn.inputs["Distance"].default_value = 0.003
            nt.links.new(t.outputs["Color"], bn.inputs["Height"])
            nt.links.new(bn.outputs["Normal"], b.inputs["Normal"])
    return m

def box(name, size, loc, m, bevel=0.0, rot=(0, 0, 0), seg=3, s=True):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        md = o.modifiers.new("bev", "BEVEL")
        md.width = bevel
        md.segments = seg
        md.limit_method = "ANGLE"
        bpy.ops.object.modifier_apply(modifier=md.name)
        bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o, s)

def cyl(name, r, d, loc, m, rot=(0, 0, 0), verts=32, bevel=0.0, s=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if bevel > 0:
        md = o.modifiers.new("bev", "BEVEL")
        md.width = bevel
        md.segments = 2
        bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o, s)

def sphere(name, r, loc, m, scale=(1, 1, 1), segs=28, rings=18, s=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o, s)

def plane(name, w, h, loc, rot, m, s=True):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (w, h, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    return reg(o, s)

def tube(name, pts, r, m, res=6, bev=5, s=True):
    cd = bpy.data.curves.new(name + "_c", "CURVE")
    cd.dimensions = "3D"
    cd.resolution_u = res
    cd.bevel_depth = r
    cd.bevel_resolution = bev
    cd.use_fill_caps = True
    sp = cd.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (p[0], p[1], p[2], 1.0)
    co = bpy.data.objects.new(name, cd)
    bpy.context.collection.objects.link(co)
    bpy.ops.object.select_all(action="DESELECT")
    co.select_set(True)
    bpy.context.view_layer.objects.active = co
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o, s)

def lathe(name, prof, loc, m, segs=32, s=True):
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * k / segs), r * math.sin(2 * math.pi * k / segs), z)) for k in range(segs)] for r, z in prof]
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    if prof[0][0] > 0.0005:
        bm.faces.new(list(reversed(rings[0])))
    if prof[-1][0] > 0.0005:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o, s)

def pothos_leaf(name, length, width, loc, rot, m):
    bm = bmesh.new()
    grid = []
    for il in range(7):
        t = il / 6.0
        prof = math.sin((t / 0.28) * math.pi * 0.5) if t < 0.28 else max(0.0, (1 - (t - 0.28) / 0.72) ** 1.15)
        hw = width * 0.5 * prof
        y = t * length
        za = math.sin(t * math.pi * 0.85) * length * 0.14 - t * t * length * 0.26
        grid.append([bm.verts.new((u * hw, y, za + abs(u) * width * 0.07)) for u in (-1, -0.5, 0, 0.5, 1)])
    for il in range(6):
        for iw in range(4):
            bm.faces.new((grid[il][iw], grid[il][iw + 1], grid[il + 1][iw + 1], grid[il + 1][iw]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    o.rotation_euler = rot
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()
    sol = o.modifiers.new("sol", "SOLIDIFY")
    sol.thickness = 0.0012
    bpy.ops.object.modifier_apply(modifier=sol.name)
    o.data.materials.append(m)
    return reg(o)

# ---------------------------------------------------------------- materials
wall_mat = mat_tex("wallCream", "wall-cream.png", bump_f="wall-cream-bump.png", roughness=0.90, bump_str=0.06, uv_scale=(0.8, 0.8, 0.8), box_proj=True)
trim_mat = mat_pbr("trimIvory", (0.76, 0.72, 0.64), roughness=0.48)
oak_mat = mat_tex("oakWood", "wood-oak.png", "wood-oak-rough.png", "wood-oak-bump.png", roughness=0.40, coat=0.14, bump_str=0.05, uv_scale=(1.2, 1.2, 1.2), box_proj=True)
floor_mat = mat_tex("floorWood", "wood-oak.png", "wood-oak-rough.png", "wood-oak-bump.png", roughness=0.48, coat=0.10, bump_str=0.06, uv_scale=(0.75, 0.75, 0.75), box_proj=True)
rug_mat = mat_tex("rugWoven", "rug-woven.png", roughness=0.95)
sky_mat = mat_tex("duskSky", "dusk-sky.png", roughness=1.0, emit_str=2.2)

# Vintage 90s/00s warm beige PC plastics
crt_beige = mat_pbr("crtBeige", (0.68, 0.64, 0.54), roughness=0.46, coat=0.08)
crt_dark = mat_pbr("crtDark", (0.42, 0.39, 0.33), roughness=0.52)
crt_screen = mat_tex("crtXP", "crt-xp.png", roughness=0.22, emit_str=1.55)
set_in(crt_screen.node_tree.nodes["Principled BSDF"], "Specular IOR Level", 0.14)
keys_mat = mat_tex("retroKeys", "retro-keys.png", roughness=0.44)
keycap_light = mat_pbr("keycapLight", (0.76, 0.72, 0.62), roughness=0.44)
keycap_gray = mat_pbr("keycapGray", (0.50, 0.47, 0.40), roughness=0.46)
mousepad_mat = mat_pbr("mousepad", (0.09, 0.13, 0.22), roughness=0.88)

metal_chrome = mat_pbr("chrome", (0.78, 0.80, 0.84), roughness=0.18, metallic=0.96)
metal_brass = mat_pbr("brass", (0.78, 0.56, 0.24), roughness=0.26, metallic=0.94)
lamp_shade_mat = mat_pbr("lampShade", (0.14, 0.26, 0.20), roughness=0.32, metallic=0.18, coat=0.45)  # classic forest-green/brass study lamp!
lamp_bulb = mat_pbr("lampBulb", (1.0, 0.68, 0.26), roughness=0.1, emission=(1.0, 0.62, 0.20), em_strength=38.0)
fairy_bulb = mat_pbr("fairyBulb", (1.0, 0.74, 0.34), roughness=0.1, emission=(1.0, 0.68, 0.24), em_strength=28.0)
led_green = mat_pbr("ledGreen", (0.18, 0.94, 0.32), roughness=0.2, emission=(0.18, 0.96, 0.34), em_strength=8.0)
led_amber = mat_pbr("ledAmber", (1.0, 0.56, 0.12), roughness=0.2, emission=(1.0, 0.56, 0.12), em_strength=6.0)
wire_dark = mat_pbr("wireDark", (0.05, 0.05, 0.06), roughness=0.65)
curtain_mat = mat_pbr("curtainSheer", (0.86, 0.80, 0.72), roughness=0.88, sheen=0.4, subsurf=0.35, alpha=0.82)

# Cozy props materials
teddy_fur = mat_pbr("teddyFur", (0.38, 0.22, 0.12), roughness=0.92, sheen=0.85)
teddy_snout = mat_pbr("teddySnout", (0.66, 0.48, 0.32), roughness=0.88, sheen=0.6)
teddy_scarf = mat_pbr("teddyScarf", (0.58, 0.16, 0.14), roughness=0.86, sheen=0.5)
eye_gloss = mat_pbr("eyeGloss", (0.01, 0.01, 0.012), roughness=0.05, coat=1.0)
mug_mat = mat_pbr("mugCream", (0.78, 0.74, 0.68), roughness=0.24, coat=0.55)
coffee_mat = mat_pbr("coffee", (0.04, 0.02, 0.01), roughness=0.08, coat=1.0)
paper_mat = mat_pbr("paper", (0.88, 0.84, 0.74), roughness=0.90)
sticky_yellow = mat_pbr("stickyYellow", (0.94, 0.78, 0.14), roughness=0.86)
pot_mat = mat_pbr("potTerracotta", (0.52, 0.24, 0.14), roughness=0.72)
soil_mat = mat_pbr("soil", (0.04, 0.026, 0.018), roughness=0.95)
leaf_d = mat_pbr("leafDark", (0.045, 0.18, 0.032), roughness=0.42, coat=0.14, subsurf=0.10)
leaf_b = mat_pbr("leafBright", (0.085, 0.28, 0.048), roughness=0.40, coat=0.14, subsurf=0.12)
stem_mat = mat_pbr("stem", (0.08, 0.19, 0.04), roughness=0.56)
frame_oak = mat_pbr("frameOak", (0.18, 0.11, 0.065), roughness=0.46)
cam_body = mat_pbr("camBody", (0.05, 0.05, 0.06), roughness=0.42)
boombox_mat = mat_tex("boomboxFace", "boombox.png", roughness=0.38, emit_str=0.22)
book_mats = [mat_tex(f"book_{i}", f"book-{i}.png", roughness=0.74) for i in range(5)]

art_mats = {
    "mountains": mat_tex("artMtn", "art-mountains.png", roughness=0.82),
    "camera": mat_tex("artCam", "art-camera.png", roughness=0.82),
    "startsmall": mat_tex("artStart", "art-startsmall.png", roughness=0.82),
    "sky": mat_tex("artSky", "art-sky.png", roughness=0.82),
}

# ---------------------------------------------------------------- room architecture & dusk window
WALL_Y = 0.78
LEFT_X = -1.16
DZ = 0.76

# Back wall, right wall, floor, ceiling
box("wall_back", (4.8, 0.06, 3.0), (0.5, WALL_Y + 0.03, 1.5), wall_mat)
box("wall_right", (0.06, 4.4, 3.0), (2.4, -1.2, 1.5), wall_mat)
box("floor", (4.8, 4.4, 0.04), (0.5, -1.2, -0.02), floor_mat)
box("ceiling", (4.8, 4.4, 0.04), (0.5, -1.2, 3.0), wall_mat)
box("baseboard_b", (4.4, 0.022, 0.12), (0.5, WALL_Y - 0.011, 0.06), trim_mat, bevel=0.003)
plane("rug", 1.75, 1.15, (0.02, -0.35, 0.002), (0, 0, 0.03), rug_mat)

# Left wall with real window cutout (y: -0.35..0.55, z: 0.88..2.05)
WY0, WY1 = -0.35, 0.55
WZ0, WZ1 = 0.88, 2.05
box("wl_bot", (0.08, 4.4, WZ0), (LEFT_X - 0.04, -1.2, WZ0 / 2), wall_mat)
box("wl_top", (0.08, 4.4, 3.0 - WZ1), (LEFT_X - 0.04, -1.2, (WZ1 + 3.0) / 2), wall_mat)
box("wl_back", (0.08, 1.1, WZ1 - WZ0), (LEFT_X - 0.04, WY1 + 0.55, (WZ0 + WZ1) / 2), wall_mat)
box("wl_front", (0.08, 2.8, WZ1 - WZ0), (LEFT_X - 0.04, WY0 - 1.4, (WZ0 + WZ1) / 2), wall_mat)

# Window frame, mullions, deep windowsill & dusk sky plane outside!
box("win_sill", (0.20, WY1 - WY0 + 0.16, 0.035), (LEFT_X + 0.04, (WY0 + WY1) / 2, WZ0 - 0.01), trim_mat, bevel=0.005)
box("win_top", (0.12, WY1 - WY0 + 0.08, 0.045), (LEFT_X - 0.02, (WY0 + WY1) / 2, WZ1 + 0.015), trim_mat, bevel=0.004)
box("win_ml_v", (0.03, 0.03, WZ1 - WZ0), (LEFT_X - 0.03, (WY0 + WY1) / 2, (WZ0 + WZ1) / 2), trim_mat)
box("win_ml_h", (0.03, WY1 - WY0, 0.03), (LEFT_X - 0.03, (WY0 + WY1) / 2, (WZ0 + WZ1) / 2 + 0.12), trim_mat)
plane("dusk_backdrop", 2.4, 2.4, (LEFT_X - 0.72, (WY0 + WY1) / 2 + 0.1, (WZ0 + WZ1) / 2 + 0.08), (0, math.pi / 2, 0), sky_mat)

# Pleated sheer cream curtains flanking window
def make_curtain(prefix, y_center, width):
    for k in range(5):
        yc = y_center + (k - 2) * (width / 5.0)
        xc = LEFT_X + 0.065 + (0.024 if k % 2 == 0 else -0.006)
        cyl(f"{prefix}_{k}", 0.032, 1.56, (xc, yc, 1.38), curtain_mat, verts=14)
make_curtain("curt_b", WY1 + 0.04, 0.24)
make_curtain("curt_f", WY0 - 0.04, 0.24)
cyl("curt_rod", 0.010, WY1 - WY0 + 0.62, (LEFT_X + 0.075, (WY0 + WY1) / 2, 2.15), metal_brass, rot=(math.pi / 2, 0, 0), verts=16)

# ---------------------------------------------------------------- warm oak desk
DX0, DX1 = -0.82, 0.78
DY0, DY1 = -0.02, WALL_Y - 0.02
DW, DD = DX1 - DX0, DY1 - DY0
DCX, DCY = (DX0 + DX1) / 2, (DY0 + DY1) / 2
box("desk_top", (DW, DD, 0.042), (DCX, DCY, DZ - 0.021), oak_mat, bevel=0.006, seg=3)
# Left tapered leg frame + right drawer pedestal with brass pulls!
box("desk_leg_l", (0.048, DD - 0.08, DZ - 0.042), (DX0 + 0.06, DCY, (DZ - 0.042) / 2), oak_mat, bevel=0.004)
box("desk_drawers", (0.36, DD - 0.08, DZ - 0.042), (DX1 - 0.20, DCY, (DZ - 0.042) / 2), oak_mat, bevel=0.004)
for idx, dz_c in enumerate((0.60, 0.42, 0.22)):
    box(f"drawer_f_{idx}", (0.32, 0.016, 0.145), (DX1 - 0.20, DY0 + 0.036, dz_c), oak_mat, bevel=0.004)
    cyl(f"drawer_pull_{idx}", 0.011, 0.016, (DX1 - 0.20, DY0 + 0.022, dz_c), metal_brass, rot=(math.pi / 2, 0, 0), verts=16)
box("desk_apron", (DW - 0.40, 0.022, 0.11), (DCX - 0.16, DY0 + 0.045, DZ - 0.098), oak_mat, bevel=0.003)

# ---------------------------------------------------------------- chunky vintage beige 17" CRT Monitor (4:3 Screen!)
CRT_X, CRT_Y, CRT_Z = -0.08, 0.36, 1.04
SW, SH = 0.416, 0.312  # classic 4:3 CRT glass!
# Swivel base + neck
box("crt_base", (0.28, 0.26, 0.026), (CRT_X, CRT_Y + 0.04, DZ + 0.013), crt_beige, bevel=0.008)
cyl("crt_neck", 0.068, 0.042, (CRT_X, CRT_Y + 0.04, DZ + 0.042), crt_dark, verts=28)
# Deep chunky CRT front housing bezel + tapered back shell
box("crt_front", (0.505, 0.11, 0.405), (CRT_X, CRT_Y + 0.06, CRT_Z), crt_beige, bevel=0.016, seg=4)
box("crt_rear", (0.39, 0.24, 0.305), (CRT_X, CRT_Y + 0.22, CRT_Z + 0.01), crt_beige, bevel=0.024, seg=4)
# Inner dark bezel recess around glass + green LED + tiny control buttons
box("crt_recess", (SW + 0.022, 0.014, SH + 0.022), (CRT_X, CRT_Y + 0.008, CRT_Z + 0.005), crt_dark, bevel=0.005)
box("crt_led", (0.010, 0.006, 0.006), (CRT_X + 0.195, CRT_Y - 0.002, CRT_Z - 0.172), led_green)
for k in range(3):
    box(f"crt_btn_{k}", (0.016, 0.006, 0.008), (CRT_X + 0.12 + k * 0.022, CRT_Y - 0.002, CRT_Z - 0.172), crt_dark, bevel=0.001)
# Separate flat Screen quad cleanly IN FRONT of recess for pixel-exact Three.js Utkarsh XP iframe!
scr_obj = plane("Screen", SW, SH, (CRT_X, CRT_Y - 0.003, CRT_Z + 0.005), (math.pi / 2, 0, 0), crt_screen, s=False)

# 3 yellow sticky notes clearly on bezel/wall — ZERO overlap with the live XP screen glass!
NOTE_OBJS = []
for i, (nx, ny, nz, rz, txt) in enumerate([
    (CRT_X + 0.255, CRT_Y - 0.002, CRT_Z + 0.215, -0.06, "Hi! Click the screen"),
    (CRT_X - 0.252, CRT_Y - 0.002, CRT_Z + 0.215, 0.07, "Utkarsh XP"),
    (0.18, WALL_Y - 0.006, 1.38, -0.04, "SIH '26 · FitForge"),
]):
    o = plane(f"sticky{i}", 0.076, 0.076, (nx, ny, nz), (math.pi / 2, rz, 0), sticky_yellow)
    NOTE_OBJS.append((o, txt))

# ---------------------------------------------------------------- vintage beige PC tower (right of CRT)
PC_X, PC_Y = 0.42, 0.42
box("pc_case", (0.20, 0.40, 0.44), (PC_X, PC_Y, DZ + 0.22), crt_beige, bevel=0.010, seg=3)
box("pc_front", (0.194, 0.018, 0.432), (PC_X, PC_Y - 0.204, DZ + 0.22), crt_beige, bevel=0.006)
# CD-ROM drive & 3.5" floppy bay
box("pc_cd", (0.152, 0.008, 0.042), (PC_X, PC_Y - 0.214, DZ + 0.37), crt_dark, bevel=0.002)
box("pc_floppy", (0.105, 0.008, 0.024), (PC_X, PC_Y - 0.214, DZ + 0.31), crt_dark, bevel=0.001)
box("pc_slot", (0.088, 0.006, 0.005), (PC_X, PC_Y - 0.216, DZ + 0.31), wire_dark)
# Front vent louvers
for k in range(6):
    box(f"pc_vent_{k}", (0.14, 0.005, 0.006), (PC_X, PC_Y - 0.214, DZ + 0.09 + k * 0.016), crt_dark)
# Power button + green/amber LEDs
cyl("pc_pwr", 0.014, 0.008, (PC_X - 0.055, PC_Y - 0.216, DZ + 0.23), crt_dark, rot=(math.pi / 2, 0, 0), verts=18)
sphere("pc_led_g", 0.0035, (PC_X + 0.04, PC_Y - 0.215, DZ + 0.235), led_green, segs=10, rings=8)
sphere("pc_led_a", 0.0035, (PC_X + 0.058, PC_Y - 0.215, DZ + 0.235), led_amber, segs=10, rings=8)

# ---------------------------------------------------------------- beige keyboard + mouse + stitched pad
KB_X, KB_Y = -0.10, 0.14
KB_TILT = math.radians(6.0)
box("kb_body", (0.40, 0.148, 0.024), (KB_X, KB_Y, DZ + 0.012), crt_beige, bevel=0.005, rot=(KB_TILT, 0, 0.03))
plane("kb_keys", 0.376, 0.124, (KB_X, KB_Y + 0.002, DZ + 0.0265), (KB_TILT, 0, 0.03), keys_mat)
# Coiled keyboard cord to back
coil = [(KB_X - 0.12 + (i / 35.0) * 0.08, KB_Y + 0.085 + (i / 35.0) * 0.18 + math.cos(i * 1.4) * 0.008, DZ + 0.012 + math.sin(i * 1.4) * 0.008) for i in range(36)]
tube("kb_cord", coil, 0.0025, crt_dark, res=4, bev=4)

# Dark fabric mousepad + chunky beige mouse
box("mousepad", (0.20, 0.22, 0.0035), (0.23, 0.14, DZ + 0.0018), mousepad_mat, bevel=0.0015)
sphere("mouse_body", 0.034, (0.23, 0.14, DZ + 0.018), crt_beige, scale=(0.86, 1.55, 0.56), segs=24, rings=16)
box("mouse_split", (0.002, 0.044, 0.006), (0.23, 0.168, DZ + 0.031), crt_dark)

# ---------------------------------------------------------------- classic articulated study lamp (left side!)
LX, LY = -0.58, 0.34
cyl("lamp_base", 0.082, 0.022, (LX, LY, DZ + 0.011), metal_brass, bevel=0.005, verts=32)
tube("lamp_arm", [(LX, LY, DZ + 0.02), (LX - 0.05, LY + 0.04, DZ + 0.26), (LX + 0.06, LY - 0.04, DZ + 0.44), (LX + 0.13, LY - 0.07, DZ + 0.39)], 0.007, metal_brass, res=6, bev=8)
# Conical domed shade angled down & right toward CRT and teddy bear (not at camera)
shade_prof = [(0.022, 0.0), (0.036, -0.02), (0.095, -0.105), (0.089, -0.105), (0.032, -0.022)]
shade = lathe("lamp_shade", shade_prof, (LX + 0.13, LY - 0.07, DZ + 0.40), lamp_shade_mat, segs=32)
shade.rotation_euler = (-0.18, 0.56, -0.18)
BULB_POS = (LX + 0.155, LY - 0.06, DZ + 0.34)
sphere("lamp_bulb", 0.020, BULB_POS, lamp_bulb, segs=20, rings=14)

# ---------------------------------------------------------------- cozy plush teddy bear (left corner of shelf/desk)
TB_X, TB_Y, TB_Z = -0.56, 0.56, DZ
sphere("tb_body", 0.068, (TB_X, TB_Y, TB_Z + 0.075), teddy_fur, scale=(0.95, 0.88, 1.12))
sphere("tb_belly", 0.044, (TB_X, TB_Y - 0.045, TB_Z + 0.072), teddy_snout, scale=(0.92, 0.45, 0.96))
sphere("tb_head", 0.056, (TB_X, TB_Y - 0.006, TB_Z + 0.175), teddy_fur)
sphere("tb_snout", 0.024, (TB_X, TB_Y - 0.054, TB_Z + 0.166), teddy_snout, scale=(1.05, 0.68, 0.82))
sphere("tb_nose", 0.007, (TB_X, TB_Y - 0.070, TB_Z + 0.172), eye_gloss, segs=12, rings=8)
for sx in (-0.019, 0.019):
    sphere("tb_eye", 0.0065, (TB_X + sx, TB_Y - 0.054, TB_Z + 0.190), eye_gloss, segs=12, rings=8)
    sphere("tb_ear", 0.020, (TB_X + sx * 2.1, TB_Y + 0.004, TB_Z + 0.220), teddy_fur)
    sphere("tb_leg", 0.026, (TB_X + sx * 1.9, TB_Y - 0.054, TB_Z + 0.024), teddy_fur, scale=(0.92, 1.4, 0.82))
    sphere("tb_arm", 0.020, (TB_X + sx * 3.1, TB_Y - 0.024, TB_Z + 0.095), teddy_fur, scale=(0.82, 1.15, 1.45))
# Tiny knitted scarf
bpy.ops.mesh.primitive_torus_add(major_radius=0.045, minor_radius=0.012, location=(TB_X, TB_Y - 0.004, TB_Z + 0.130))
scarf = reg(bpy.context.active_object); scarf.name = "tb_scarf"; scarf.data.materials.append(teddy_scarf)

# ---------------------------------------------------------------- retro boombox radio (right front of desk!)
BB_X, BB_Y = 0.62, 0.22
box("boombox_body", (0.28, 0.105, 0.132), (BB_X, BB_Y, DZ + 0.066), crt_dark, bevel=0.010, rot=(0, 0, -0.34))
plane("boombox_face", 0.268, 0.118, (BB_X - 0.018, BB_Y - 0.051, DZ + 0.066), (math.pi / 2, 0, -0.34), boombox_mat)
# Chrome handle + antenna
tube("boombox_handle", [(BB_X - 0.08, BB_Y + 0.03, DZ + 0.13), (BB_X - 0.08, BB_Y + 0.03, DZ + 0.168), (BB_X + 0.08, BB_Y - 0.025, DZ + 0.168), (BB_X + 0.08, BB_Y - 0.025, DZ + 0.13)], 0.005, metal_chrome)
cyl("boombox_ant", 0.0022, 0.24, (BB_X + 0.10, BB_Y + 0.01, DZ + 0.23), metal_chrome, rot=(0.08, 0.36, 0), verts=10)

# ---------------------------------------------------------------- ceramic coffee mug + spiral notebook
MX, MY = -0.38, 0.12
mug_prof = [(0, 0), (0.036, 0), (0.038, 0.088), (0.034, 0.090), (0.032, 0.010), (0, 0.010)]
lathe("mug_body", mug_prof, (MX, MY, DZ), mug_mat, segs=28)
cyl("mug_coffee", 0.032, 0.004, (MX, MY, DZ + 0.072), coffee_mat, verts=24)
bpy.ops.mesh.primitive_torus_add(major_radius=0.024, minor_radius=0.0055, location=(MX + 0.042, MY, DZ + 0.048), rotation=(math.pi / 2, 0, 0))
mh = reg(bpy.context.active_object); mh.name = "mug_handle"; mh.data.materials.append(mug_mat)

# Open notebook + pen
box("notebook", (0.16, 0.21, 0.010), (-0.42, 0.28, DZ + 0.005), paper_mat, bevel=0.002, rot=(0, 0, 0.22))
cyl("nb_pen", 0.0045, 0.145, (-0.37, 0.27, DZ + 0.014), metal_brass, rot=(math.pi / 2, 0, 0.42), verts=12)

# ---------------------------------------------------------------- organic potted plants builder
def add_plant(prefix, x, y, z0, pr=0.056, ph=0.095, n=14, sc=1.0):
    lathe(f"{prefix}_pot", [(0, 0), (pr * 0.72, 0), (pr, ph * 0.90), (pr * 1.06, ph), (pr * 0.88, ph), (pr * 0.85, ph * 0.82), (0, ph * 0.82)], (x, y, z0), pot_mat, segs=28)
    cyl(f"{prefix}_soil", pr * 0.85, 0.008, (x, y, z0 + ph * 0.84), soil_mat, verts=20)
    for k in range(n):
        ang = k * 2.39996
        tier = k / max(1, n - 1)
        ex = x + math.cos(ang) * (pr * (0.35 + 0.7 * tier) + 0.02)
        ey = y + math.sin(ang) * (pr * (0.35 + 0.7 * tier) + 0.02)
        ez = z0 + ph + (0.095 - tier * 0.05) * sc
        tube(f"{prefix}_st_{k}", [(x, y, z0 + ph * 0.84), ((x + ex) / 2, (y + ey) / 2, ez + 0.02), (ex, ey, ez)], 0.0018, stem_mat, res=4, bev=4)
        pothos_leaf(f"{prefix}_lf_{k}", 0.072 * sc, 0.054 * sc, (ex, ey, ez), (-0.4 - tier * 0.5, 0.08 * math.sin(k), ang - math.pi / 2), leaf_b if k % 3 == 0 else leaf_d)

add_plant("winplant", LEFT_X + 0.06, 0.36, WZ0 + 0.01, pr=0.054, ph=0.092, n=12, sc=0.95)

# ---------------------------------------------------------------- floating oak wall shelf + collectibles
SH_Z = 1.56
box("shelf", (1.28, 0.22, 0.032), (0.06, WALL_Y - 0.11, SH_Z), oak_mat, bevel=0.004)
for sx in (-0.46, 0.56):
    box("shelf_brkt", (0.018, 0.16, 0.09), (sx, WALL_Y - 0.09, SH_Z - 0.06), metal_brass, bevel=0.002)

SZ = SH_Z + 0.016
# 5 books with readable spines
for i, (bx, bw, bh, tilt) in enumerate([(-0.46, 0.034, 0.22, 0), (-0.422, 0.036, 0.24, 0), (-0.384, 0.032, 0.23, 0), (-0.348, 0.036, 0.215, 0), (-0.304, 0.032, 0.21, -0.09)]):
    box(f"book_{i}", (bw, 0.155, bh), (bx, WALL_Y - 0.11, SZ + bh / 2), paper_mat, bevel=0.002, rot=(0, tilt, 0))
    plane(f"book_sp_{i}", bw, bh, (bx, WALL_Y - 0.189, SZ + bh / 2), (math.pi / 2, tilt, 0), book_mats[i])

# Vintage film camera (@pixel_boon nod!)
CAM_X, CAM_Y = -0.02, WALL_Y - 0.12
box("vcam_body", (0.125, 0.056, 0.072), (CAM_X, CAM_Y, SZ + 0.036), cam_body, bevel=0.006)
box("vcam_top", (0.125, 0.056, 0.022), (CAM_X, CAM_Y, SZ + 0.078), metal_chrome, bevel=0.004)
cyl("vcam_lens", 0.028, 0.044, (CAM_X, CAM_Y - 0.044, SZ + 0.038), cam_body, rot=(math.pi / 2, 0, 0), verts=28, bevel=0.002)
cyl("vcam_ring", 0.026, 0.008, (CAM_X, CAM_Y - 0.064, SZ + 0.038), metal_chrome, rot=(math.pi / 2, 0, 0), verts=28)

add_plant("shelfplant", 0.50, WALL_Y - 0.11, SZ, pr=0.056, ph=0.095, n=14, sc=1.05)

# ---------------------------------------------------------------- 4 cozy framed wall posters
def add_frame(key, x, z, w=0.28, h=0.37):
    fw = 0.016
    box(f"fr_{key}_t", (w + fw * 2, 0.022, fw), (x, WALL_Y - 0.011, z + h / 2 + fw / 2), frame_oak, bevel=0.002)
    box(f"fr_{key}_b", (w + fw * 2, 0.022, fw), (x, WALL_Y - 0.011, z - h / 2 - fw / 2), frame_oak, bevel=0.002)
    box(f"fr_{key}_l", (fw, 0.022, h), (x - w / 2 - fw / 2, WALL_Y - 0.011, z), frame_oak, bevel=0.002)
    box(f"fr_{key}_r", (fw, 0.022, h), (x + w / 2 + fw / 2, WALL_Y - 0.011, z), frame_oak, bevel=0.002)
    plane(f"art_{key}", w, h, (x, WALL_Y - 0.008, z), (math.pi / 2, 0, 0), art_mats[key])

add_frame("mountains", 0.94, 1.56, 0.30, 0.40)
add_frame("camera", 1.32, 1.56, 0.30, 0.40)
add_frame("startsmall", 0.94, 1.06, 0.30, 0.40)
add_frame("sky", 1.32, 1.06, 0.30, 0.40)

# ---------------------------------------------------------------- twinkling fairy-light string garlands
BULBS = []
garland_pts = []
for i in range(17):
    t = i / 16.0
    gx = -0.88 + t * 2.40
    # Two gentle catenary swags visibly framed across upper wall
    sag = math.sin((t * 2.0 % 1.0) * math.pi) * 0.12
    gz = 1.88 - sag
    gy = WALL_Y - 0.032
    garland_pts.append((gx, gy, gz))
    if 0 < i < 16:
        sphere(f"bulb_{i}", 0.011, (gx, gy - 0.008, gz - 0.016), fairy_bulb, segs=10, rings=8)
        BULBS.append([gx, gy - 0.008, gz - 0.016])
tube("fairy_wire", garland_pts, 0.002, wire_dark, res=4, bev=4)

# ---------------------------------------------------------------- wooden study chair framing foreground right
CH_X, CH_Y = 0.56, -0.64
box("chair_back", (0.44, 0.034, 0.46), (CH_X, CH_Y, 0.86), oak_mat, bevel=0.014, rot=(0.14, 0, 0.42))

# ---------------------------------------------------------------- dusk bedroom lighting rig
world = bpy.data.worlds.new("DuskBedroom")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.14, 0.18, 0.34, 1.0)
bg.inputs["Strength"].default_value = 0.035

def add_area(name, loc, target, col, energy, sx, sy, cam_vis=False):
    bpy.ops.object.light_add(type="AREA", location=loc)
    l = bpy.context.active_object
    l.name = name
    l.data.shape = "RECTANGLE"
    l.data.size = sx
    l.data.size_y = sy
    l.data.energy = energy
    l.data.color = col
    l.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    l.visible_camera = cam_vis
    return l

def add_point(name, loc, col, energy, r=0.05):
    bpy.ops.object.light_add(type="POINT", location=loc)
    l = bpy.context.active_object
    l.name = name
    l.data.energy = energy
    l.data.color = col
    l.data.shadow_soft_size = r
    return l

# 1. Warm dusk sunset beam pouring through the left window onto the oak desk
add_area("DuskSun", (LEFT_X - 0.16, 0.10, 1.54), (0.04, 0.28, DZ + 0.05), (1.0, 0.54, 0.24), 32.0, 0.85, 1.15)
# 2. Cool twilight blue sky fill from window (rich warm-vs-cool contrast!)
add_area("TwilightFill", (LEFT_X + 0.08, 0.08, 1.60), (0.60, 0.35, 1.10), (0.36, 0.50, 0.96), 9.0, 0.85, 1.10)
# 3. Cozy hero warm desk lamp pool! (toggleable in projA_off)
l_lamp = add_point("DeskLamp", BULB_POS, (1.0, 0.60, 0.22), 68.0, r=0.042)
# 4. Warm fairy-light wall wash
l_fairy = add_area("FairyWash", (0.20, WALL_Y - 0.24, 1.82), (0.20, WALL_Y - 0.04, 1.40), (1.0, 0.66, 0.30), 18.0, 2.2, 0.14)
# 5. Subtle gentle front fill so shadows stay moody & creamy
add_area("RoomBounce", (0.30, -1.10, 1.48), (0.0, 0.45, 1.04), (0.50, 0.58, 0.92), 2.8, 1.5, 1.0).visible_glossy = False

# ---------------------------------------------------------------- cameras
def add_cam(name, loc, target, fov_deg):
    bpy.ops.object.camera_add(location=loc)
    c = bpy.context.active_object
    c.name = name
    c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    c.data.sensor_fit = "HORIZONTAL"
    c.data.sensor_width = 36
    c.data.lens = 18 / math.tan(math.radians(fov_deg) / 2)
    c.data.clip_start = 0.02
    return c

SC = Vector((CRT_X, CRT_Y - 0.003, CRT_Z + 0.005))
A_POS = Vector((0.12, -1.32, 1.38))
A_TGT = Vector((0.06, 0.44, 1.14))
B_POS = SC + Vector((0.0, -0.38, 0.0))
FOV_A, FOV_B = 80.0, 94.0

camA = add_cam("CamA", A_POS, A_TGT, FOV_A)
camB = add_cam("CamB", B_POS, SC, FOV_B)
camP = add_cam("CamPreview", A_POS, A_TGT, 74.0)

scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Punchy"
except Exception:
    pass
scene.view_settings.exposure = float(os.environ.get("EXPO", "-0.45"))
scene.render.image_settings.file_format = "PNG"

def render(cam, w, h, samples, path):
    scene.camera = cam
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.cycles.samples = samples
    scene.render.filepath = path
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    print("RENDERED", os.path.basename(path), round(time.time() - t1, 1), "s")

print("T_BUILD_DONE", round(time.time() - T0, 1))

if MODE == "preview":
    spp = int(os.environ.get("SPP", "48"))
    render(camP, 1280, 720, spp, os.path.join(OUT, "preview.png"))
    if os.environ.get("CLOSE"):
        render(camB, 960, 720, spp, os.path.join(OUT, "preview-close.png"))
    sys.exit(0)

if MODE == "path":
    N = int(os.environ.get("FRAMES", "48"))
    R = int(os.environ.get("RES", "1024"))
    PSPP = int(os.environ.get("SPP", "28"))
    PDIR = os.path.join(OUT, "path")
    os.makedirs(PDIR, exist_ok=True)
    scene.render.use_persistent_data = True
    ease = lambda x: 4 * x * x * x if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2
    upA = camA.matrix_world.to_3x3() @ Vector((0, 1, 0))
    fwdA = (A_TGT - A_POS).normalized()
    lookA = A_POS + fwdA * (SC - A_POS).length
    T0p, T1p = math.tan(math.radians(FOV_A / 2)), math.tan(math.radians(FOV_B / 2))
    camM = add_cam("CamPath", A_POS, A_TGT, FOV_A)
    for i in range(N):
        fp = os.path.join(PDIR, f"f{i:03d}.png")
        if os.path.exists(fp):
            continue
        e = ease(i / (N - 1))
        pos = A_POS.lerp(B_POS, e)
        look = lookA.lerp(SC, e)
        up = upA.lerp(Vector((0, 0, 1)), e).normalized()
        z = (pos - look).normalized()
        x = up.cross(z).normalized()
        y = z.cross(x)
        camM.matrix_world = Matrix(((x.x, y.x, z.x, pos.x), (x.y, y.y, z.y, pos.y), (x.z, y.z, z.z, pos.z), (0, 0, 0, 1)))
        camM.data.lens = 18 / (T0p + (T1p - T0p) * e)
        bpy.context.view_layer.update()
        render(camM, R, R, PSPP, fp)
    json.dump({"frames": N, "fps": 24, "res": R, "fov0": FOV_A, "fov1": FOV_B}, open(os.path.join(PDIR, "path.json"), "w"))
    sys.exit(0)

# Final renders
RA = int(os.environ.get("RES_A", "2400"))
RB = int(os.environ.get("RES_B", "1800"))
SPP = int(os.environ.get("SPP", "96"))
render(camA, RA, RA, SPP, os.path.join(OUT, "projA.png"))
render(camB, RB, RB, SPP, os.path.join(OUT, "projB.png"))

# Lamp-off moody twilight variant
el = l_lamp.data.energy
l_lamp.data.energy = 0.0
lb = lamp_bulb.node_tree.nodes["Principled BSDF"]
lb.inputs["Emission Strength"].default_value = 0.2
render(camA, RA // 2, RA // 2, max(48, SPP // 2), os.path.join(OUT, "projA_off.png"))
l_lamp.data.energy = el
lb.inputs["Emission Strength"].default_value = 38.0

render(camP, 1280, 720, 64, os.path.join(OUT, "poster.png"))

def cam_json(c, fov):
    mw = c.matrix_world
    R3 = mw.to_3x3()
    return {"pos": list(mw.translation), "fwd": list(R3 @ Vector((0, 0, -1))), "up": list(R3 @ Vector((0, 1, 0))), "fov": fov}

def bbox(prefixes):
    pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == "MESH" and any(o.name.startswith(p) for p in prefixes) for c in o.bound_box]
    return [[min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]] if pts else None

HOT = {
    "computer": ["crt_", "Screen"],
    "pc": ["pc_"],
    "keyboard": ["kb_"],
    "mouse": ["mouse_"],
    "lamp": ["lamp_"],
    "boombox": ["boombox_"],
    "teddy": ["tb_"],
    "mug": ["mug_"],
    "notebook": ["notebook", "nb_"],
    "camera": ["vcam_"],
    "books": ["book_"],
    "plants": ["winplant", "shelfplant"],
    "fairy": ["bulb_", "fairy_"],
    "art_mountains": ["art_mountains", "fr_mountains"],
    "art_camera": ["art_camera", "fr_camera"],
    "art_startsmall": ["art_startsmall", "fr_startsmall"],
    "art_sky": ["art_sky", "fr_sky"],
    "note0": ["sticky0"],
    "note1": ["sticky1"],
    "note2": ["sticky2"],
}

meta = {
    "camA": cam_json(camA, FOV_A),
    "camB": cam_json(camB, FOV_B),
    "screen": {"center": list(SC), "w": SW, "h": SH},
    "window": {"x": LEFT_X, "y0": WY0, "y1": WY1, "z0": WZ0, "z1": WZ1},
    "sunDir": list((Vector((0.04, 0.28, DZ + 0.05)) - Vector((LEFT_X - 0.16, 0.10, 1.54))).normalized()),
    "lamp": list(BULB_POS),
    "bulbs": BULBS,
    "hot": {k: b for k, b in ((k, bbox(v)) for k, v in HOT.items()) if b},
    "notes": [],
}
for o, txt in NOTE_OBJS:
    vs = [o.matrix_world @ v.co for v in o.data.vertices]
    meta["notes"].append({
        "text": txt,
        "corners": [
            list(max(vs, key=lambda p: p.z - p.x)),
            list(max(vs, key=lambda p: p.z + p.x)),
            list(max(vs, key=lambda p: p.x - p.z)),
            list(max(vs, key=lambda p: -p.x - p.z)),
        ],
    })
json.dump(meta, open(os.path.join(SITE_ROOM, "room.json"), "w"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "room.blend"))

static = [o for o in static if o.name in bpy.data.objects and o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in static:
    o.select_set(True)
bpy.context.view_layer.objects.active = static[0]
bpy.ops.object.join()
room_obj = bpy.context.active_object
room_obj.name = "Room"
room_obj.data.materials.clear()

bpy.ops.object.select_all(action="DESELECT")
room_obj.select_set(True)
scr_obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(SITE_ROOM, "room.glb"),
    use_selection=True,
    export_format="GLB",
    export_texcoords=True,
    export_normals=False,
    export_materials="NONE",
    export_cameras=False,
    export_apply=True,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
print("EXPORTED_ALL tris", sum(len(p.vertices) - 2 for p in room_obj.data.polygons))
