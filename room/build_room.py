"""Procedural Blender Cycles builder for Utkarsh Tiwari's Interactive 3D Desk Room.
Matches the uploaded reference: dark moody purple LED bias lighting, warm amber under-shelf
strip, Edison lamp, glowing moon lamp, dual screens with topographic wallpaper, TKL keyboard,
Red Bull pyramid, 4 yellow sticky notes, astronaut, game controller, and 4 framed wall posters.

Usage:
  blender --background --factory-startup --python build_room.py -- preview [label]
  blender --background --factory-startup --python build_room.py -- final
  blender --background --factory-startup --python build_room.py -- path
"""
import os
import sys
import json
import math
import time
import bpy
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

# Clear scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"

# Enable GPU (OptiX on RTX 4060, fallback CUDA/CPU)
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
    except Exception as e:
        print(f"GPU_TRY_{backend}_ERR", e)
if not gpu_ok:
    scene.cycles.device = "CPU"
    print("CYCLES_CPU_FALLBACK")

scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 4
scene.cycles.transparent_max_bounces = 8
scene.cycles.sample_clamp_indirect = 8.0

# ---------------------------------------------------------------- helpers
static = []


def reg(obj, is_static=True):
    if is_static:
        static.append(obj)
    return obj


def mat_pbr(name, color, roughness=0.5, metallic=0.0, coat=0.0, emission=None, em_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
    if emission is not None and em_strength > 0:
        b.inputs["Emission Color"].default_value = (*emission, 1.0)
        b.inputs["Emission Strength"].default_value = em_strength
    return m


def mat_image(name, filename, roughness=0.5, metallic=0.0, emit_strength=0.0, use_base=True):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Metallic"].default_value = metallic
    path = os.path.join(TEX, filename)
    if os.path.exists(path):
        tex = nt.nodes.new("ShaderNodeTexImage")
        img = bpy.data.images.load(path)
        tex.image = img
        if use_base:
            nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
        if emit_strength > 0:
            nt.links.new(tex.outputs["Color"], b.inputs["Emission Color"])
            b.inputs["Emission Strength"].default_value = emit_strength
    return m


def box(name, size, loc, m, bevel=0.0, rot=(0, 0, 0), seg=2, is_static=True):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        md = o.modifiers.new("bev", "BEVEL")
        md.width = bevel
        md.segments = seg
        bpy.ops.object.modifier_apply(modifier=md.name)
    o.data.materials.append(m)
    return reg(o, is_static)


def cyl(name, radius, depth, loc, m, rot=(0, 0, 0), verts=32, bevel=0.0, is_static=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if bevel > 0:
        md = o.modifiers.new("bev", "BEVEL")
        md.width = bevel
        md.segments = 2
        bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o, is_static)


def sphere(name, radius, loc, m, scale=(1, 1, 1), segs=32, rings=20, is_static=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o, is_static)


def uv_plane(name, w, h, loc, rot, m, is_static=True):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (w, h, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    return reg(o, is_static)


def make_desk_wood_mat():
    m = bpy.data.materials.new("deskWood")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.42
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.6, 5.5, 1.0)
    n1 = nt.nodes.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = 6.5
    n1.inputs["Detail"].default_value = 8.0
    n1.inputs["Roughness"].default_value = 0.65
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.09, 0.068, 0.056, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.24, 0.175, 0.135, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.04
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], n1.inputs["Vector"])
    nt.links.new(n1.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(n1.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


# ---------------------------------------------------------------- materials
wall_mat = mat_pbr("wall", (0.085, 0.068, 0.078), roughness=0.90)
floor_mat = mat_pbr("floor", (0.02, 0.016, 0.024), roughness=0.72)
desk_mat = make_desk_wood_mat()
shelf_mat = mat_pbr("shelfWood", (0.068, 0.036, 0.022), roughness=0.46)
matte_blk = mat_pbr("matteBlack", (0.016, 0.017, 0.022), roughness=0.52)
frame_blk = mat_pbr("frameBlack", (0.012, 0.012, 0.015), roughness=0.38)
metal_dark = mat_pbr("metalDark", (0.06, 0.06, 0.08), roughness=0.34, metallic=0.88)
metal_silver = mat_pbr("metalSilver", (0.72, 0.74, 0.78), roughness=0.22, metallic=0.92)
white_plastic = mat_pbr("whitePlastic", (0.76, 0.74, 0.72), roughness=0.30, coat=0.35)
visor_mat = mat_pbr("visor", (0.04, 0.03, 0.06), roughness=0.05, metallic=0.88, coat=1.0)
cyan_led = mat_pbr("cyanLed", (0.06, 0.72, 1.0), roughness=0.25, emission=(0.06, 0.78, 1.0), em_strength=6.5)
purple_led = mat_pbr("purpleLed", (0.62, 0.05, 1.0), roughness=0.2, emission=(0.66, 0.06, 1.0), em_strength=16.0)
amber_led = mat_pbr("amberLed", (1.0, 0.44, 0.06), roughness=0.2, emission=(1.0, 0.42, 0.05), em_strength=12.0)
edison_core = mat_pbr("edisonCore", (1.0, 0.52, 0.10), roughness=0.1, emission=(1.0, 0.48, 0.08), em_strength=32.0)
glass_amber = mat_pbr("glassAmber", (0.22, 0.10, 0.04), roughness=0.12, coat=0.8)
glass_amber.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.24
sticky_yellow = mat_pbr("stickyYellow", (0.86, 0.56, 0.05), roughness=0.86)
leaf_mat = mat_pbr("leaf", (0.08, 0.22, 0.06), roughness=0.52)
leaf_bright = mat_pbr("leafBright", (0.14, 0.30, 0.08), roughness=0.50)
pot_mat = mat_pbr("pot", (0.14, 0.10, 0.08), roughness=0.72)
soil_mat = mat_pbr("soil", (0.03, 0.02, 0.015), roughness=0.95)
chair_mesh = mat_pbr("chairMesh", (0.022, 0.022, 0.028), roughness=0.78)
speaker_mat = mat_pbr("speaker", (0.10, 0.095, 0.11), roughness=0.70)
phone_glass = mat_pbr("phoneGlass", (0.01, 0.011, 0.016), roughness=0.05, metallic=0.22, coat=1.0)
bust_mat = mat_pbr("bust", (0.06, 0.058, 0.07), roughness=0.36, metallic=0.30)

screen_mat = mat_image("screen", "wallpaper-topo.png", roughness=0.12, emit_strength=1.7, use_base=True)
laptop_scr_mat = mat_image("laptopScreen", "wallpaper-topo-laptop.png", roughness=0.14, emit_strength=1.6, use_base=True)
deskmat_mat = mat_image("deskmat", "deskmat-topo.png", roughness=0.88)
keys_mat = mat_image("laptopKeys", "laptop-keys.png", roughness=0.40, emit_strength=1.9)
moon_mat = mat_image("moonMap", "moon-map.png", roughness=0.75, emit_strength=4.8)
redbull_mat = mat_image("redbull", "redbull-label.png", roughness=0.24, metallic=0.72)

poster_mats = {
    "che": mat_image("posterChe", "poster-che.jpg", roughness=0.68),
    "bhagat": mat_image("posterBhagat", "poster-bhagat.jpg", roughness=0.72),
    "discipline": mat_image("posterDisc", "poster-discipline.png", roughness=0.72),
    "revolution": mat_image("posterRev", "poster-revolution.png", roughness=0.72),
}

# ---------------------------------------------------------------- room shell
WALL_Y = 0.78
DZ = 0.76
# Back wall, left wall, right wall, floor, ceiling (dark matte envelope)
box("wall_back", (5.2, 0.06, 3.2), (0.3, WALL_Y + 0.03, 1.6), wall_mat)
box("wall_left", (0.06, 4.4, 3.2), (-2.1, -1.2, 1.6), wall_mat)
box("wall_right", (0.06, 4.4, 3.2), (2.7, -1.2, 1.6), wall_mat)
box("floor", (5.2, 4.4, 0.04), (0.3, -1.2, -0.02), floor_mat)
box("ceiling", (5.2, 4.4, 0.04), (0.3, -1.2, 3.2), wall_mat)

# Desk tabletop + legs + rear LED strip
DESK_X0, DESK_X1 = -0.92, 0.86
DESK_Y0, DESK_Y1 = -0.06, WALL_Y - 0.015
DESK_W = DESK_X1 - DESK_X0
DESK_D = DESK_Y1 - DESK_Y0
DESK_CX = (DESK_X0 + DESK_X1) / 2
DESK_CY = (DESK_Y0 + DESK_Y1) / 2
box("desk_top", (DESK_W, DESK_D, 0.044), (DESK_CX, DESK_CY, DZ - 0.022), desk_mat, bevel=0.005)
box("desk_leg_l", (0.06, DESK_D - 0.08, DZ - 0.044), (DESK_X0 + 0.05, DESK_CY, (DZ - 0.044) / 2), frame_blk)
box("desk_leg_r", (0.06, DESK_D - 0.08, DZ - 0.044), (DESK_X1 - 0.05, DESK_CY, (DZ - 0.044) / 2), frame_blk)
# Glowing LED strip behind desk and under front lip
box("led_back", (DESK_W - 0.04, 0.012, 0.012), (DESK_CX, WALL_Y - 0.012, DZ - 0.018), purple_led)
box("led_under", (DESK_W - 0.06, 0.012, 0.012), (DESK_CX, DESK_Y0 + 0.025, DZ - 0.048), purple_led)

# Topographic desk mat
uv_plane("deskmat", 0.94, 0.44, (-0.02, 0.25, DZ + 0.0022), (0, 0, 0), deskmat_mat)

# ---------------------------------------------------------------- floating shelf & amber LED strip
SH_Z = 1.44
SH_X0, SH_X1 = -0.92, 0.72
SH_CX = (SH_X0 + SH_X1) / 2
SH_W = SH_X1 - SH_X0
box("shelf_bottom", (SH_W, 0.24, 0.036), (SH_CX, WALL_Y - 0.12, SH_Z), shelf_mat, bevel=0.004)
box("shelf_back", (SH_W, 0.02, 0.34), (SH_CX, WALL_Y - 0.01, SH_Z + 0.17), shelf_mat)
box("shelf_side_l", (0.03, 0.24, 0.34), (SH_X0 + 0.015, WALL_Y - 0.12, SH_Z + 0.17), shelf_mat)
box("shelf_side_r", (0.03, 0.24, 0.34), (SH_X1 - 0.015, WALL_Y - 0.12, SH_Z + 0.17), shelf_mat)
box("led_shelf", (SH_W - 0.06, 0.014, 0.010), (SH_CX, WALL_Y - 0.028, SH_Z - 0.020), amber_led)

# ---------------------------------------------------------------- 4 yellow sticky notes beneath shelf
NOTE_OBJS = []
for i, (dx, dz, rz, txt) in enumerate([
    (-0.56, 1.33, -0.05, "Hi! Click the monitor"),
    (-0.44, 1.335, 0.04, "FitForge · Kotlin"),
    (-0.32, 1.33, -0.03, "SIH '26 Winner"),
    (-0.20, 1.334, 0.06, "Resume / Contact"),
]):
    o = uv_plane(f"sticky{i}", 0.088, 0.088, (dx, WALL_Y - 0.006, dz), (math.pi / 2, rz, 0), sticky_yellow)
    NOTE_OBJS.append((o, txt))

# ---------------------------------------------------------------- primary widescreen monitor (flat parallel to wall for exact live iframe!)
MON_CX, MON_CY, MON_CZ = -0.32, 0.48, 1.07
SW, SH = 0.56, 0.315  # 16:9 widescreen!
box("mon_body", (SW + 0.024, 0.026, SH + 0.028), (MON_CX, MON_CY + 0.016, MON_CZ), matte_blk, bevel=0.005)
box("mon_neck", (0.046, 0.036, 0.22), (MON_CX, MON_CY + 0.052, DZ + 0.12), matte_blk, bevel=0.004)
box("mon_base", (0.21, 0.16, 0.014), (MON_CX, MON_CY + 0.04, DZ + 0.007), matte_blk, bevel=0.004)
# Screen quad — kept separate from static mesh so Three.js swaps in live shader/iframe!
scr_obj = uv_plane("Screen", SW, SH, (MON_CX, MON_CY + 0.002, MON_CZ), (math.pi / 2, 0, 0), screen_mat, is_static=False)

# ---------------------------------------------------------------- gaming laptop (center-right)
LAP_CX, LAP_CY = 0.24, 0.49
LAP_YAW = -0.10
# Stand wedge
box("laptop_stand", (0.32, 0.22, 0.05), (LAP_CX, LAP_CY + 0.02, DZ + 0.022), metal_dark, bevel=0.004, rot=(0.14, 0, LAP_YAW))
# Laptop base
box("laptop_base", (0.36, 0.245, 0.018), (LAP_CX, LAP_CY - 0.01, DZ + 0.052), matte_blk, bevel=0.004, rot=(0.24, 0, LAP_YAW))
uv_plane("laptop_keys", 0.325, 0.125, (LAP_CX, LAP_CY + 0.015, DZ + 0.068), (0.24, 0, LAP_YAW), keys_mat)
# Trackpad
box("laptop_pad", (0.105, 0.066, 0.002), (LAP_CX - 0.02, LAP_CY - 0.072, DZ + 0.042), metal_dark, rot=(0.24, 0, LAP_YAW))
# Laptop lid + topographic display
LID_Z = DZ + 0.198
LID_Y = LAP_CY + 0.128
box("laptop_lid", (0.36, 0.012, 0.235), (LAP_CX, LID_Y + 0.008, LID_Z), matte_blk, bevel=0.004, rot=(-0.10, 0, LAP_YAW))
uv_plane("laptop_display", 0.335, 0.205, (LAP_CX, LID_Y - 0.001, LID_Z + 0.003), (math.pi / 2 - 0.10, 0, LAP_YAW), laptop_scr_mat)

# ---------------------------------------------------------------- TKL mechanical keyboard (cyan glow)
KB_CX, KB_CY = -0.02, 0.20
KB_TILT = math.radians(6.5)
KB_YAW = 0.04
box("kb_chassis", (0.36, 0.135, 0.022), (KB_CX, KB_CY, DZ + 0.014), matte_blk, bevel=0.004, rot=(KB_TILT, 0, KB_YAW))
box("kb_glow", (0.34, 0.115, 0.004), (KB_CX, KB_CY, DZ + 0.024), cyan_led, rot=(KB_TILT, 0, KB_YAW))
# Rows of keycaps
for row in range(5):
    cols = 14 if row < 4 else 9
    for col in range(cols):
        ux = (col - (cols - 1) / 2) * 0.022
        if row == 4 and col == 4:
            kw = 0.095
            ux = 0.0
        elif row == 4 and col > 4:
            ux += 0.036
            kw = 0.019
        elif row == 4 and col < 4:
            ux -= 0.036
            kw = 0.019
        else:
            kw = 0.0185
        uy = (row - 2) * 0.021
        kx = KB_CX + ux * math.cos(KB_YAW) - uy * math.sin(KB_YAW)
        ky = KB_CY + ux * math.sin(KB_YAW) + uy * math.cos(KB_YAW)
        kz = DZ + 0.030 + uy * math.tan(KB_TILT)
        box("kb_key", (kw, 0.0175, 0.010), (kx, ky, kz), matte_blk, bevel=0.002, rot=(KB_TILT, 0, KB_YAW))

# ---------------------------------------------------------------- mouse + smartphone + pencil cup + speaker
# Mouse with glowing cyan emblem
MX, MY = 0.31, 0.21
sphere("mouse_body", 0.034, (MX, MY, DZ + 0.016), matte_blk, scale=(0.88, 1.55, 0.56))
cyl("mouse_led", 0.007, 0.002, (MX, MY - 0.018, DZ + 0.034), cyan_led, rot=(0.25, 0, 0), verts=16)

# Smartphone lying flat on left of desk mat
box("phone_body", (0.074, 0.152, 0.009), (-0.33, 0.18, DZ + 0.008), matte_blk, bevel=0.003, rot=(0, 0, 0.12))
box("phone_screen", (0.068, 0.144, 0.002), (-0.33, 0.18, DZ + 0.013), phone_glass, rot=(0, 0, 0.12))

# Wooden pencil cup (far left)
PX, PY = -0.74, 0.18
box("cup_body", (0.078, 0.078, 0.115), (PX, PY, DZ + 0.058), shelf_mat, bevel=0.005)
pen_cols = [mat_pbr("penBlue", (0.16, 0.42, 0.85), 0.4), mat_pbr("penRed", (0.78, 0.18, 0.22), 0.4), mat_pbr("penAmb", (0.9, 0.65, 0.15), 0.4)]
for i, (dx, dy, rx, ry) in enumerate([(-0.016, 0.01, 0.12, -0.08), (0.015, -0.01, -0.14, 0.10), (0.0, 0.018, 0.08, 0.14), (0.018, 0.015, -0.06, -0.15)]):
    cyl(f"pen_{i}", 0.0055, 0.16, (PX + dx, PY + dy, DZ + 0.115), pen_cols[i % 3], rot=(rx, ry, 0), verts=12)

# Cylindrical speaker (clickable radio!)
cyl("speaker_body", 0.058, 0.115, (-0.06, 0.50, DZ + 0.058), speaker_mat, bevel=0.006, verts=32)
cyl("speaker_top", 0.052, 0.006, (-0.06, 0.50, DZ + 0.116), matte_blk, verts=28)

# ---------------------------------------------------------------- Red Bull pyramid (6 cans: 3 bottom, 2 mid, 1 top)
RB_X, RB_Y = 0.52, 0.57
RB_R, RB_H = 0.029, 0.132
rb_positions = [
    (-0.062, 0.0, 0), (0.0, 0.0, 0), (0.062, 0.0, 0),
    (-0.031, 0.0, RB_H), (0.031, 0.0, RB_H),
    (0.0, 0.0, RB_H * 2),
]
for i, (dx, dy, dz) in enumerate(rb_positions):
    cyl(f"redbull_{i}", RB_R, RB_H, (RB_X + dx, RB_Y + dy, DZ + RB_H / 2 + dz), redbull_mat, bevel=0.003, verts=28)
    cyl(f"redbull_lid_{i}", RB_R - 0.002, 0.006, (RB_X + dx, RB_Y + dy, DZ + RB_H + dz - 0.001), metal_silver, verts=24)

# ---------------------------------------------------------------- Edison lamp + bust + right desk plant on wooden tray
TX, TY = 0.61, 0.34
box("lamp_tray", (0.29, 0.19, 0.018), (TX + 0.04, TY, DZ + 0.009), shelf_mat, bevel=0.004)
LX, LY = 0.56, 0.35
cyl("lamp_base", 0.054, 0.032, (LX, LY, DZ + 0.034), matte_blk, bevel=0.004, verts=28)
cyl("lamp_filament", 0.009, 0.135, (LX, LY, DZ + 0.125), edison_core, verts=16)
cyl("lamp_glass", 0.046, 0.175, (LX, LY, DZ + 0.138), glass_amber, verts=28)
cyl("lamp_cap", 0.048, 0.014, (LX, LY, DZ + 0.228), metal_dark, verts=28)

# Mini bust figurine
BX, BY = 0.66, 0.33
box("bust_plinth", (0.048, 0.048, 0.036), (BX, BY, DZ + 0.036), bust_mat, bevel=0.003)
sphere("bust_torso", 0.030, (BX, BY, DZ + 0.072), bust_mat, scale=(1.05, 0.72, 1.0))
sphere("bust_head", 0.022, (BX, BY, DZ + 0.118), bust_mat, scale=(0.86, 0.95, 1.12))

# Desk potted succulent
def add_plant(prefix, x, y, z0, pot_r=0.052, pot_h=0.088, n_leaves=13, scale_l=1.0, droop=False):
    cyl(f"{prefix}_pot", pot_r, pot_h, (x, y, z0 + pot_h / 2), pot_mat, bevel=0.004, verts=24)
    cyl(f"{prefix}_soil", pot_r * 0.88, 0.008, (x, y, z0 + pot_h - 0.004), soil_mat, verts=20)
    for k in range(n_leaves):
        ang = k * (2 * math.pi / n_leaves) + (k % 3) * 0.22
        tier = (k % 3)
        dist = pot_r * (0.45 + tier * 0.34)
        lx = x + math.cos(ang) * dist
        ly = y + math.sin(ang) * dist
        lz = z0 + pot_h + (0.048 + (2 - tier) * 0.032) * scale_l
        tilt = 0.55 + tier * 0.32 if not droop else 1.05
        o = sphere(f"{prefix}_leaf_{k}", 0.036 * scale_l, (lx, ly, lz), leaf_mat if k % 2 == 0 else leaf_bright,
                   scale=(0.62, 1.55, 0.14), segs=12, rings=8)
        o.rotation_euler = (tilt * math.cos(ang), tilt * math.sin(ang), ang + math.pi / 2)

add_plant("deskplant", 0.74, 0.34, DZ + 0.018, pot_r=0.044, pot_h=0.072, n_leaves=10, scale_l=0.9)

# ---------------------------------------------------------------- floating shelf props
SZ = SH_Z + 0.018
# Trailing vine plant on far left of shelf
add_plant("shelfplant_l", -0.78, WALL_Y - 0.14, SZ, pot_r=0.068, pot_h=0.10, n_leaves=13, scale_l=1.15)
for k in range(9):
    vx = -0.82 + math.sin(k * 0.7) * 0.04 + (k % 3) * 0.035
    vy = WALL_Y - 0.255 - (k % 2) * 0.02
    vz = SZ + 0.04 - k * 0.052
    sphere(f"vine_{k}", 0.036, (vx, vy, vz), leaf_bright if k % 2 else leaf_mat, scale=(0.95, 0.35, 1.25), segs=10, rings=6)

# Upright books on shelf
book_specs = [
    (-0.56, 0.034, 0.23, (0.08, 0.08, 0.10)),
    (-0.52, 0.038, 0.245, (0.62, 0.12, 0.12)),
    (-0.478, 0.036, 0.24, (0.86, 0.84, 0.82)),
    (-0.438, 0.034, 0.235, (0.14, 0.14, 0.17)),
]
for i, (bx, bw, bh, bc) in enumerate(book_specs):
    box(f"book_{i}", (bw, 0.16, bh), (bx, WALL_Y - 0.12, SZ + bh / 2), mat_pbr(f"bk_{i}", bc, 0.65), bevel=0.002)

# Astronaut figurine
AX, AY = -0.28, WALL_Y - 0.12
box("astro_base", (0.11, 0.07, 0.018), (AX, AY, SZ + 0.009), white_plastic, bevel=0.003)
cyl("astro_leg_l", 0.014, 0.042, (AX - 0.017, AY, SZ + 0.038), white_plastic, verts=16)
cyl("astro_leg_r", 0.014, 0.042, (AX + 0.017, AY, SZ + 0.038), white_plastic, verts=16)
box("astro_torso", (0.058, 0.042, 0.062), (AX, AY, SZ + 0.086), white_plastic, bevel=0.012)
sphere("astro_head", 0.039, (AX, AY, SZ + 0.142), white_plastic, segs=24, rings=16)
sphere("astro_visor", 0.030, (AX, AY - 0.022, SZ + 0.145), visor_mat, scale=(1.02, 0.55, 0.82), segs=20, rings=12)

# Glowing Moon Lamp on crossed wood tripod
MOON_X, MOON_Y, MOON_Z = -0.05, WALL_Y - 0.12, SZ + 0.125
for rot_z in (0.4, -0.4):
    box("moon_stand", (0.012, 0.09, 0.052), (MOON_X, MOON_Y, SZ + 0.026), shelf_mat, rot=(0, 0, rot_z))
sphere("moon_orb", 0.092, (MOON_X, MOON_Y, MOON_Z), moon_mat, segs=36, rings=24)

# Wireless Game Controller (clickable -> Games folder!)
GC_X, GC_Y, GC_Z = 0.22, WALL_Y - 0.13, SZ + 0.055
box("ctrl_body", (0.145, 0.036, 0.066), (GC_X, GC_Y, GC_Z), matte_blk, bevel=0.012, rot=(-0.22, 0, 0))
sphere("ctrl_grip_l", 0.028, (GC_X - 0.058, GC_Y - 0.006, GC_Z - 0.028), matte_blk, scale=(0.85, 0.85, 1.45))
sphere("ctrl_grip_r", 0.028, (GC_X + 0.058, GC_Y - 0.006, GC_Z - 0.028), matte_blk, scale=(0.85, 0.85, 1.45))
cyl("ctrl_stick_l", 0.012, 0.012, (GC_X - 0.026, GC_Y - 0.022, GC_Z - 0.006), metal_dark, rot=(math.pi / 2 - 0.22, 0, 0))
cyl("ctrl_stick_r", 0.012, 0.012, (GC_X + 0.026, GC_Y - 0.022, GC_Z - 0.006), metal_dark, rot=(math.pi / 2 - 0.22, 0, 0))
sphere("ctrl_led", 0.005, (GC_X, GC_Y - 0.020, GC_Z + 0.026), cyan_led, segs=12, rings=8)

# Right shelf potted plant
add_plant("shelfplant_r", 0.49, WALL_Y - 0.13, SZ, pot_r=0.064, pot_h=0.095, n_leaves=12, scale_l=1.15)

# ---------------------------------------------------------------- 4 framed wall posters (right side!)
def add_poster(key, x, z, w=0.33, h=0.44):
    fw = 0.020
    box(f"pframe_{key}", (w + fw * 2, 0.022, h + fw * 2), (x, WALL_Y - 0.011, z), frame_blk, bevel=0.003)
    uv_plane(f"poster_{key}", w, h, (x, WALL_Y - 0.0235, z), (math.pi / 2, 0, 0), poster_mats[key])

add_poster("che", 1.06, 1.56, 0.34, 0.45)
add_poster("bhagat", 1.46, 1.56, 0.34, 0.45)
add_poster("discipline", 1.06, 1.02, 0.34, 0.45)
add_poster("revolution", 1.46, 1.02, 0.34, 0.45)

# ---------------------------------------------------------------- foreground ergonomic mesh chair (framing right corner)
CH_X, CH_Y = 0.62, -0.58
box("chair_back", (0.48, 0.045, 0.54), (CH_X, CH_Y, 0.88), chair_mesh, bevel=0.022, rot=(0.14, 0, 0.38))
box("chair_frame", (0.50, 0.032, 0.56), (CH_X, CH_Y + 0.01, 0.88), matte_blk, bevel=0.014, rot=(0.14, 0, 0.38))
box("chair_arm", (0.08, 0.28, 0.032), (CH_X - 0.26, CH_Y + 0.14, 0.67), matte_blk, bevel=0.010, rot=(0, 0, 0.38))

# ---------------------------------------------------------------- lighting rig (moody purple + warm amber!)
world = bpy.data.worlds.new("NightStudio")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.04, 0.018, 0.07, 1.0)
bg.inputs["Strength"].default_value = 0.02

def add_area(name, loc, target, color, energy, sx, sy):
    bpy.ops.object.light_add(type="AREA", location=loc)
    l = bpy.context.active_object
    l.name = name
    l.data.shape = "RECTANGLE"
    l.data.size = sx
    l.data.size_y = sy
    l.data.energy = energy
    l.data.color = color
    l.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return l

def add_point(name, loc, color, energy, radius=0.08):
    bpy.ops.object.light_add(type="POINT", location=loc)
    l = bpy.context.active_object
    l.name = name
    l.data.energy = energy
    l.data.color = color
    l.data.shadow_soft_size = radius
    return l

# 1. Deep vibrant purple/magenta LED wash behind desk & rim-lighting posters
l_purp_back = add_area("PurpleBack", (0.02, WALL_Y - 0.04, 0.86), (0.02, WALL_Y - 0.55, 1.32), (0.72, 0.06, 1.0), 36.0, 1.75, 0.10)
l_purp_right = add_area("PurpleRight", (0.94, 0.28, 1.24), (1.35, WALL_Y - 0.05, 1.28), (0.72, 0.08, 1.0), 28.0, 0.42, 0.92)
l_purp_under = add_area("PurpleUnder", (0.0, 0.15, 0.66), (0.0, -0.45, 0.1), (0.72, 0.06, 1.0), 28.0, 1.5, 0.16)

# 2. Focused warm amber under-shelf strip
l_shelf = add_area("ShelfAmber", (-0.12, WALL_Y - 0.09, SH_Z - 0.03), (-0.12, WALL_Y - 0.14, 0.78), (1.0, 0.44, 0.06), 24.0, 1.48, 0.10)

# 3. Warm Edison table lamp + Moon lamp (toggleable in projA_off!)
l_edison = add_point("EdisonLamp", (LX, LY, DZ + 0.14), (1.0, 0.46, 0.08), 16.0, radius=0.06)
l_moon = add_point("MoonLamp", (MOON_X, MOON_Y, MOON_Z), (1.0, 0.60, 0.16), 12.0, radius=0.09)

# 4. Very gentle cool rim so desk mat & black keyboard silhouettes stay legible in shadows
l_key = add_area("SubtleFill", (-0.65, -0.95, 1.50), (0.20, 0.45, 0.98), (0.68, 0.56, 0.95), 5.0, 1.4, 0.9)
# 5. Soft warm shelf interior accent so the game controller, books & shelf plant pop cleanly
l_sh_rim = add_area("ShelfRim", (-0.05, 0.12, SH_Z + 0.34), (0.10, WALL_Y - 0.12, SH_Z + 0.12), (1.0, 0.72, 0.42), 9.0, 1.35, 0.22)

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

SC = Vector((MON_CX, MON_CY + 0.002, MON_CZ))
A_POS = Vector((-0.08, -1.24, 1.38))
A_TGT = Vector((0.24, 0.56, 1.12))
B_POS = SC + Vector((0.0, -0.46, 0.0))
FOV_A = 74.0
FOV_B = 88.0

camA = add_cam("CamA", A_POS, A_TGT, FOV_A)
camB = add_cam("CamB", B_POS, SC, FOV_B)
camP = add_cam("CamPreview", A_POS, A_TGT, 68.0)

scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Punchy"
except Exception:
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
scene.view_settings.exposure = float(os.environ.get("EXPO", "-0.65"))
scene.render.image_settings.file_format = "PNG"


def render(cam, w, h, samples, path):
    scene.camera = cam
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = 100
    scene.cycles.samples = samples
    scene.render.filepath = path
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    print("RENDERED", os.path.basename(path), round(time.time() - t1, 1), "s")


print("T_BUILD_DONE", round(time.time() - T0, 1))

if MODE == "preview":
    spp = int(os.environ.get("SPP", "64"))
    render(camP, 1280, 800, spp, os.path.join(OUT, "preview.png"))
    if os.environ.get("CLOSE"):
        render(camB, 960, 540, spp, os.path.join(OUT, "preview-close.png"))
    sys.exit(0)

if MODE == "path":
    N = int(os.environ.get("FRAMES", "48"))
    R = int(os.environ.get("RES", "1024"))
    PSPP = int(os.environ.get("SPP", "32"))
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

# ---------------------------------------------------------------- final: projA, projB, projA_off, room.json, room.glb
RA = int(os.environ.get("RES_A", "2400"))
RB = int(os.environ.get("RES_B", "1800"))
SPP = int(os.environ.get("SPP", "128"))

render(camA, RA, RA, SPP, os.path.join(OUT, "projA.png"))
render(camB, RB, RB, SPP, os.path.join(OUT, "projB.png"))

# Lamp-off focus variant (Edison + Moon + Shelf Amber dimmed -> moody cyberpunk purple!)
e_ed, e_mo, e_sh = l_edison.data.energy, l_moon.data.energy, l_shelf.data.energy
l_edison.data.energy = 0.0
l_moon.data.energy = 0.0
l_shelf.data.energy = 4.0
ed_bsdf = edison_core.node_tree.nodes["Principled BSDF"]
mo_bsdf = moon_mat.node_tree.nodes["Principled BSDF"]
ed_bsdf.inputs["Emission Strength"].default_value = 0.2
mo_bsdf.inputs["Emission Strength"].default_value = 0.2
render(camA, RA // 2, RA // 2, max(64, SPP // 2), os.path.join(OUT, "projA_off.png"))
l_edison.data.energy, l_moon.data.energy, l_shelf.data.energy = e_ed, e_mo, e_sh
ed_bsdf.inputs["Emission Strength"].default_value = 34.0
mo_bsdf.inputs["Emission Strength"].default_value = 5.5

# Also save crisp 1280x720 preview poster.jpg
render(camP, 1280, 720, 64, os.path.join(OUT, "poster.png"))

def cam_json(c, fov):
    mw = c.matrix_world
    R3 = mw.to_3x3()
    return {
        "pos": list(mw.translation),
        "fwd": list(R3 @ Vector((0, 0, -1))),
        "up": list(R3 @ Vector((0, 1, 0))),
        "fov": fov,
    }

def bbox(prefixes):
    pts = [
        o.matrix_world @ Vector(c)
        for o in bpy.data.objects
        if o.type == "MESH" and any(o.name.startswith(p) for p in prefixes)
        for c in o.bound_box
    ]
    if not pts:
        return None
    return [[min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]]

HOT = {
    "computer": ["mon_", "Screen"],
    "laptop": ["laptop_"],
    "keyboard": ["kb_"],
    "mouse": ["mouse_"],
    "phone": ["phone_"],
    "cup": ["cup_", "pen_"],
    "speaker": ["speaker_"],
    "redbull": ["redbull_"],
    "lamp": ["lamp_"],
    "bust": ["bust_"],
    "deskplant": ["deskplant_"],
    "shelfplant_l": ["shelfplant_l", "vine_"],
    "shelfplant_r": ["shelfplant_r"],
    "books": ["book_"],
    "astro": ["astro_"],
    "moon": ["moon_"],
    "controller": ["ctrl_"],
    "poster_che": ["poster_che", "pframe_che"],
    "poster_bhagat": ["poster_bhagat", "pframe_bhagat"],
    "poster_discipline": ["poster_discipline", "pframe_discipline"],
    "poster_revolution": ["poster_revolution", "pframe_revolution"],
    "note0": ["sticky0"],
    "note1": ["sticky1"],
    "note2": ["sticky2"],
    "note3": ["sticky3"],
    "chair": ["chair_"],
}

meta = {
    "camA": cam_json(camA, FOV_A),
    "camB": cam_json(camB, FOV_B),
    "screen": {"center": list(SC), "w": SW, "h": SH},
    "edison": [LX, LY, DZ + 0.14],
    "moon": [MOON_X, MOON_Y, MOON_Z],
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

# Save blend file
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "room.blend"))

# Export lightweight Draco-compressed GLB (static room + separate Screen mesh)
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
