"""Ultra-realistic procedural Blender 5.3 Cycles builder for Utkarsh Tiwari's 3D Desk Room.
Rendered on RTX 4060 OptiX with real PBR textures, sculpted hero props, curved pothos
vines, coiled aviator keyboard cable, real glass Edison filament bulb, crater-displaced
moon lamp, detailed astronaut, framed glass posters, and Windows XP dual-screen setup.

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
from mathutils import Vector, Matrix, Euler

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


def reg(obj, is_static=True):
    if is_static:
        static.append(obj)
    return obj


def set_in(bsdf, name, value):
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = value


def mat_pbr(name, color, roughness=0.5, metallic=0.0, coat=0.0, spec=0.5,
            subsurf=0.0, trans=0.0, ior=1.45, alpha=1.0,
            emission=None, em_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    set_in(b, "Base Color", (*color, 1.0))
    set_in(b, "Roughness", roughness)
    set_in(b, "Metallic", metallic)
    set_in(b, "Coat Weight", coat)
    set_in(b, "Coat Roughness", 0.08)
    set_in(b, "Specular IOR Level", spec)
    if subsurf > 0:
        set_in(b, "Subsurface Weight", subsurf)
        set_in(b, "Subsurface Scale", 0.015)
    if trans > 0:
        set_in(b, "Transmission Weight", trans)
        set_in(b, "IOR", ior)
    if alpha < 1.0:
        set_in(b, "Alpha", alpha)
    if emission is not None and em_strength > 0:
        set_in(b, "Emission Color", (*emission, 1.0))
        set_in(b, "Emission Strength", em_strength)
    return m


def load_img(filename, colorspace="sRGB"):
    path = os.path.join(TEX, filename)
    if not os.path.exists(path):
        return None
    img = bpy.data.images.load(path)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    return img


def mat_tex_pbr(name, color_file=None, rough_file=None, bump_file=None,
                color=(0.5, 0.5, 0.5), roughness=0.5, metallic=0.0, coat=0.0,
                bump_strength=0.12, bump_dist=0.004, emit_strength=0.0,
                uv_scale=(1.0, 1.0, 1.0), box_proj=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    set_in(b, "Base Color", (*color, 1.0))
    set_in(b, "Roughness", roughness)
    set_in(b, "Metallic", metallic)
    set_in(b, "Coat Weight", coat)
    set_in(b, "Coat Roughness", 0.14)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = uv_scale
    nt.links.new(tc.outputs["Object" if box_proj else "UV"], mp.inputs["Vector"])

    def add_tex(fn, cs):
        img = load_img(fn, cs)
        if not img:
            return None
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = img
        if box_proj:
            tn.projection = "BOX"
            tn.projection_blend = 0.2
        nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
        return tn

    if color_file:
        t = add_tex(color_file, "sRGB")
        if t:
            nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
            if emit_strength > 0:
                nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
                set_in(b, "Emission Strength", emit_strength)
    if rough_file:
        t = add_tex(rough_file, "Non-Color")
        if t:
            nt.links.new(t.outputs["Color"], b.inputs["Roughness"])
    if bump_file:
        t = add_tex(bump_file, "Non-Color")
        if t:
            bn = nt.nodes.new("ShaderNodeBump")
            bn.inputs["Strength"].default_value = bump_strength
            bn.inputs["Distance"].default_value = bump_dist
            nt.links.new(t.outputs["Color"], bn.inputs["Height"])
            nt.links.new(bn.outputs["Normal"], b.inputs["Normal"])
    return m


# ---------------------------------------------------------------- mesh helpers
def box(name, size, loc, m, bevel=0.0, rot=(0, 0, 0), seg=3, is_static=True):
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
    bpy.ops.object.shade_smooth() if bevel > 0 else None
    o.data.materials.append(m)
    return reg(o, is_static)


def cyl(name, radius, depth, loc, m, rot=(0, 0, 0), verts=36, bevel=0.0, is_static=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if bevel > 0:
        md = o.modifiers.new("bev", "BEVEL")
        md.width = bevel
        md.segments = 2
        md.limit_method = "ANGLE"
        bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o, is_static)


def sphere(name, radius, loc, m, scale=(1, 1, 1), segs=36, rings=24, is_static=True):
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


def make_curve_tube(name, points, radius, m, res=10, bev_res=6, is_static=True):
    cd = bpy.data.curves.new(name + "_c", "CURVE")
    cd.dimensions = "3D"
    cd.resolution_u = res
    cd.bevel_depth = radius
    cd.bevel_resolution = bev_res
    cd.use_fill_caps = True
    sp = cd.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for i, p in enumerate(points):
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
    return reg(o, is_static)


def make_lathe(name, profile_rz, loc, m, segs=40, cyl_uv=False, h_min=0.0, h_max=1.0, is_static=True):
    """Revolve [(r, z), ...] profile around Z axis to build realistic cans, pots, lamp sockets."""
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    # Cap top and bottom if radius > 0.0005
    if profile_rz[0][0] > 0.0005:
        bm.faces.new(list(reversed(rings[0])))
    if profile_rz[-1][0] > 0.0005:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    if cyl_uv:
        uv_layer = bm.loops.layers.uv.new("UVMap")
        span = max(h_max - h_min, 1e-5)
        for f in bm.faces:
            for l in f.loops:
                x, y, z = l.vert.co
                ang = math.atan2(y, x)
                # Center front (-Y) at U = 0.5
                u = (ang + math.pi * 1.5) / (2.0 * math.pi)
                u = u % 1.0
                v = max(0.0, min(1.0, (z - h_min) / span))
                l[uv_layer].uv = (u, v)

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
    return reg(o, is_static)


def make_pothos_leaf(name, length, width, loc, rot, m, curl=0.22):
    """Build a realistic curved heart-shaped pothos leaf with slight midrib crease & droop."""
    bm = bmesh.new()
    segs_l, segs_w = 8, 4
    grid = []
    for il in range(segs_l + 1):
        t = il / segs_l  # 0 base -> 1 drip tip
        # Heart silhouette width profile
        if t < 0.25:
            prof = math.sin((t / 0.25) * math.pi * 0.5) * 0.92 + 0.08
        else:
            prof = max(0.0, (1.0 - (t - 0.25) / 0.75) ** 1.15)
        half_w = width * 0.5 * prof
        y = t * length
        # Arch curve along length
        z_arch = math.sin(t * math.pi * 0.85) * length * 0.14 - (t ** 2) * length * curl
        row = []
        for iw in range(-segs_w, segs_w + 1):
            u = iw / segs_w
            x = u * half_w
            # Gentle V-cup across midrib + slight leaf edge ripple
            z = z_arch + abs(u) * width * 0.08 + math.sin(t * 7.0 + abs(u) * 2.0) * 0.0012
            if il == 0 and abs(u) < 0.35:
                y += 0.003  # subtle heart notch
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for il in range(segs_l):
        for iw in range(segs_w * 2):
            v0 = grid[il][iw]
            v1 = grid[il][iw + 1]
            v2 = grid[il + 1][iw + 1]
            v3 = grid[il + 1][iw]
            bm.faces.new((v0, v1, v2, v3))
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
    # Slight thickness for realistic light rim
    sol = o.modifiers.new("sol", "SOLIDIFY")
    sol.thickness = 0.0012
    bpy.ops.object.modifier_apply(modifier=sol.name)
    o.data.materials.append(m)
    return reg(o)


def make_keycap(name, w, d, h, loc, rot, m, taper=0.76):
    """Sculpted OEM-profile tapered keycap with smooth top dish bevel."""
    bm = bmesh.new()
    b0 = bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        if v.co.z > 0:
            v.co.x *= w * taper
            v.co.y = v.co.y * d * taper + d * 0.04
            v.co.z = h * 0.5
        else:
            v.co.x *= w
            v.co.y *= d
            v.co.z = -h * 0.5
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
    md = o.modifiers.new("bev", "BEVEL")
    md.width = 0.0015
    md.segments = 2
    bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return reg(o)


# ---------------------------------------------------------------- materials
wall_mat = mat_tex_pbr(
    "wallPlaster", "wall-plaster.png", bump_file="wall-plaster-bump.png",
    roughness=0.92, bump_strength=0.08, bump_dist=0.003,
    uv_scale=(0.85, 0.85, 0.85), box_proj=True,
)
floor_mat = mat_pbr("floorOak", (0.022, 0.016, 0.020), roughness=0.58, coat=0.15)
desk_mat = mat_tex_pbr(
    "deskWalnut", "wood-walnut.png", "wood-walnut-rough.png", "wood-walnut-bump.png",
    roughness=0.44, coat=0.14, bump_strength=0.05, bump_dist=0.002,
    uv_scale=(1.35, 1.35, 1.35), box_proj=True,
)
shelf_mat = mat_tex_pbr(
    "shelfWalnut", "wood-walnut.png", "wood-walnut-rough.png", "wood-walnut-bump.png",
    roughness=0.46, coat=0.12, bump_strength=0.05, bump_dist=0.002,
    uv_scale=(1.55, 1.55, 1.55), box_proj=True,
)
matte_blk = mat_pbr("matteBlack", (0.016, 0.017, 0.022), roughness=0.46, spec=0.45)
anodized_alu = mat_pbr("anodizedAlu", (0.052, 0.054, 0.064), roughness=0.28, metallic=0.86)
brushed_silver = mat_pbr("brushedSilver", (0.72, 0.74, 0.78), roughness=0.22, metallic=0.94)
brass_mat = mat_pbr("brass", (0.78, 0.56, 0.24), roughness=0.24, metallic=0.95)
frame_blk = mat_pbr("frameBlack", (0.015, 0.014, 0.018), roughness=0.34, coat=0.25)
poster_matboard = mat_pbr("posterMatboard", (0.86, 0.84, 0.80), roughness=0.88)
glass_pane = mat_pbr("posterGlass", (0.95, 0.97, 1.0), roughness=0.02, trans=0.92, ior=1.50, alpha=0.14)
white_suit = mat_pbr("whiteSuit", (0.82, 0.80, 0.78), roughness=0.28, coat=0.35)
suit_gray = mat_pbr("suitGray", (0.18, 0.19, 0.22), roughness=0.52)
visor_gold = mat_pbr("visorGold", (0.92, 0.62, 0.14), roughness=0.04, metallic=0.96, coat=1.0)
cyan_led = mat_pbr("cyanLed", (0.08, 0.82, 1.0), roughness=0.2, emission=(0.08, 0.82, 1.0), em_strength=7.5)
purple_led = mat_pbr("purpleLed", (0.64, 0.06, 1.0), roughness=0.2, emission=(0.66, 0.08, 1.0), em_strength=18.0)
amber_led = mat_pbr("amberLed", (1.0, 0.48, 0.08), roughness=0.2, emission=(1.0, 0.46, 0.07), em_strength=14.0)
red_dot = mat_pbr("redDot", (1.0, 0.12, 0.10), roughness=0.2, emission=(1.0, 0.14, 0.12), em_strength=6.0)
green_dot = mat_pbr("greenDot", (0.16, 0.92, 0.34), roughness=0.2, emission=(0.16, 0.92, 0.34), em_strength=4.0)
edison_filament = mat_pbr("edisonFilament", (1.0, 0.44, 0.05), roughness=0.1, emission=(1.0, 0.42, 0.05), em_strength=20.0)
glass_amber = mat_pbr("glassAmber", (0.94, 0.56, 0.24), roughness=0.04, trans=0.95, ior=1.48, coat=0.9, alpha=0.18)
sticky_yellow = mat_pbr("stickyYellow", (0.92, 0.72, 0.04), roughness=0.88)
leaf_mat = mat_pbr("leafDark", (0.032, 0.145, 0.024), roughness=0.44, coat=0.12, subsurf=0.05)
leaf_bright = mat_pbr("leafBright", (0.062, 0.235, 0.036), roughness=0.42, coat=0.14, subsurf=0.06)
stem_mat = mat_pbr("stem", (0.08, 0.18, 0.045), roughness=0.58)
pot_mat = mat_pbr("potCeramic", (0.16, 0.12, 0.095), roughness=0.56, coat=0.18)
pot_rib_mat = mat_pbr("potCream", (0.28, 0.23, 0.18), roughness=0.62, coat=0.12)
soil_mat = mat_pbr("soil", (0.025, 0.017, 0.012), roughness=0.96)
pebble_mat = mat_pbr("pebble", (0.18, 0.16, 0.14), roughness=0.55)
chair_mesh = mat_pbr("chairMesh", (0.02, 0.02, 0.026), roughness=0.72)
speaker_mat = mat_tex_pbr(
    "speakerFabric", "speaker-fabric.png", bump_file="speaker-fabric-bump.png",
    roughness=0.84, bump_strength=0.18, bump_dist=0.002,
    uv_scale=(6.0, 6.0, 6.0), box_proj=True,
)
phone_glass = mat_pbr("phoneGlass", (0.008, 0.010, 0.015), roughness=0.14, metallic=0.10, coat=0.35)
bust_mat = mat_pbr("bustObsidian", (0.055, 0.052, 0.064), roughness=0.28, metallic=0.38, coat=0.25)
keycap_dark = mat_pbr("keycapDark", (0.024, 0.026, 0.032), roughness=0.42, spec=0.55)
keycap_gray = mat_pbr("keycapGray", (0.075, 0.080, 0.095), roughness=0.42, spec=0.5)
keycap_accent = mat_pbr("keycapAmber", (0.86, 0.34, 0.08), roughness=0.38, coat=0.15)
cable_braid = mat_pbr("cableBraid", (0.09, 0.09, 0.12), roughness=0.68)
pages_mat = mat_pbr("bookPages", (0.82, 0.78, 0.68), roughness=0.88)

# Image-mapped hero materials
# Anti-glare IPS monitors so UI stays razor crisp without harsh diagonal reflections
screen_mat = mat_tex_pbr("screenXP", "wallpaper-xp-screen.png", roughness=0.32, coat=0.0, emit_strength=1.55)
set_in(screen_mat.node_tree.nodes["Principled BSDF"], "Specular IOR Level", 0.15)
laptop_scr_mat = mat_tex_pbr("laptopCode", "wallpaper-laptop-code.png", roughness=0.28, coat=0.0, emit_strength=1.60)
set_in(laptop_scr_mat.node_tree.nodes["Principled BSDF"], "Specular IOR Level", 0.15)
deskmat_mat = mat_tex_pbr("deskmatTopo", "deskmat-topo.png", roughness=0.88)
keys_mat = mat_tex_pbr("laptopKeys", "laptop-keys.png", roughness=0.36, emit_strength=2.1)
moon_mat = mat_tex_pbr("moonOrb", "moon-map.png", bump_file="moon-bump.png", roughness=0.78, bump_strength=0.65, bump_dist=0.008, emit_strength=5.2)
redbull_mat = mat_tex_pbr("redbullCan", "redbull-label.png", rough_file="redbull-rough.png", metallic=0.78, coat=0.35)

book_mats = [mat_tex_pbr(f"bookSpine{i}", f"book-spine-{i}.png", roughness=0.72) for i in range(5)]

poster_mats = {
    "che": mat_tex_pbr("posterChe", "poster-che.jpg", roughness=0.72),
    "bhagat": mat_tex_pbr("posterBhagat", "poster-bhagat.jpg", roughness=0.74),
    "discipline": mat_tex_pbr("posterDisc", "poster-discipline.png", roughness=0.74),
    "revolution": mat_tex_pbr("posterRev", "poster-revolution.png", roughness=0.74),
}

# ---------------------------------------------------------------- room shell & baseboard
WALL_Y = 0.78
DZ = 0.76
box("wall_back", (5.6, 0.06, 3.2), (0.3, WALL_Y + 0.03, 1.6), wall_mat)
box("wall_left", (0.06, 4.6, 3.2), (-2.1, -1.2, 1.6), wall_mat)
box("wall_right", (0.06, 4.6, 3.2), (2.7, -1.2, 1.6), wall_mat)
box("floor", (5.6, 4.6, 0.04), (0.3, -1.2, -0.02), floor_mat)
box("ceiling", (5.6, 4.6, 0.04), (0.3, -1.2, 3.2), wall_mat)
box("baseboard", (5.2, 0.022, 0.11), (0.3, WALL_Y - 0.011, 0.055), frame_blk, bevel=0.003)

# ---------------------------------------------------------------- walnut desk + steel frame + LEDs
DESK_X0, DESK_X1 = -0.92, 0.86
DESK_Y0, DESK_Y1 = -0.06, WALL_Y - 0.02
DESK_W = DESK_X1 - DESK_X0
DESK_D = DESK_Y1 - DESK_Y0
DESK_CX = (DESK_X0 + DESK_X1) / 2
DESK_CY = (DESK_Y0 + DESK_Y1) / 2

# Solid chamfered walnut butcher-block slab
box("desk_top", (DESK_W, DESK_D, 0.044), (DESK_CX, DESK_CY, DZ - 0.022), desk_mat, bevel=0.006, seg=4)
# Steel apron frame + legs
for lx in (DESK_X0 + 0.07, DESK_X1 - 0.07):
    box("desk_leg_f", (0.045, 0.045, DZ - 0.044), (lx, DESK_Y0 + 0.08, (DZ - 0.044) / 2), anodized_alu, bevel=0.004)
    box("desk_leg_b", (0.045, 0.045, DZ - 0.044), (lx, DESK_Y1 - 0.08, (DZ - 0.044) / 2), anodized_alu, bevel=0.004)
    box("desk_leg_foot", (0.05, DESK_D - 0.12, 0.028), (lx, DESK_CY, 0.014), anodized_alu, bevel=0.004)
box("desk_crossbar", (DESK_W - 0.14, 0.036, 0.042), (DESK_CX, DESK_Y1 - 0.14, 0.56), anodized_alu, bevel=0.003)

# Rear & front-lip aluminum LED diffuser channels
box("led_ch_back", (DESK_W - 0.04, 0.018, 0.018), (DESK_CX, WALL_Y - 0.016, DZ - 0.018), anodized_alu)
box("led_back", (DESK_W - 0.06, 0.012, 0.010), (DESK_CX, WALL_Y - 0.014, DZ - 0.014), purple_led)
box("led_under", (DESK_W - 0.08, 0.010, 0.010), (DESK_CX, DESK_Y0 + 0.024, DZ - 0.047), purple_led)

# Thick beveled neoprene topographic desk mat
box("deskmat_base", (0.96, 0.45, 0.0038), (-0.02, 0.25, DZ + 0.0019), matte_blk, bevel=0.0015, seg=2)
uv_plane("deskmat", 0.955, 0.445, (-0.02, 0.25, DZ + 0.0040), (0, 0, 0), deskmat_mat)

# ---------------------------------------------------------------- floating walnut shelf + LED channel
SH_Z = 1.44
SH_X0, SH_X1 = -0.92, 0.72
SH_CX = (SH_X0 + SH_X1) / 2
SH_W = SH_X1 - SH_X0
box("shelf_bottom", (SH_W, 0.245, 0.038), (SH_CX, WALL_Y - 0.1225, SH_Z), shelf_mat, bevel=0.005, seg=3)
box("shelf_back", (SH_W, 0.022, 0.345), (SH_CX, WALL_Y - 0.011, SH_Z + 0.172), shelf_mat, bevel=0.002)
box("shelf_side_l", (0.034, 0.245, 0.345), (SH_X0 + 0.017, WALL_Y - 0.1225, SH_Z + 0.172), shelf_mat, bevel=0.004)
box("shelf_side_r", (0.034, 0.245, 0.345), (SH_X1 - 0.017, WALL_Y - 0.1225, SH_Z + 0.172), shelf_mat, bevel=0.004)
# Aluminum recessed LED strip channel underneath shelf
box("led_shelf_ch", (SH_W - 0.05, 0.022, 0.012), (SH_CX, WALL_Y - 0.036, SH_Z - 0.022), anodized_alu)
box("led_shelf", (SH_W - 0.06, 0.014, 0.008), (SH_CX, WALL_Y - 0.036, SH_Z - 0.025), amber_led)

# ---------------------------------------------------------------- 4 slightly curled sticky notes
NOTE_OBJS = []
for i, (dx, dz, rz, txt) in enumerate([
    (-0.56, 1.33, -0.05, "Hi! Click the monitor"),
    (-0.44, 1.335, 0.04, "FitForge · Kotlin"),
    (-0.32, 1.33, -0.03, "SIH '26 Winner"),
    (-0.20, 1.334, 0.06, "Resume / Contact"),
]):
    o = uv_plane(f"sticky{i}", 0.088, 0.088, (dx, WALL_Y - 0.006, dz), (math.pi / 2, rz, 0), sticky_yellow)
    # Give sticky note subtle paper curl off the wall on bottom vertices
    for v in o.data.vertices:
        if v.co.y < 0:
            v.co.z += 0.0055
    NOTE_OBJS.append((o, txt))

# ---------------------------------------------------------------- primary 27" monitor (exact 16:9 Screen quad!)
MON_CX, MON_CY, MON_CZ = -0.32, 0.48, 1.07
SW, SH = 0.56, 0.315
# Slim 3-side bezel + slightly thicker bottom chin
box("mon_back", (SW + 0.018, 0.018, SH + 0.018), (MON_CX, MON_CY + 0.016, MON_CZ), matte_blk, bevel=0.004, seg=3)
box("mon_bulge", (SW * 0.62, 0.028, SH * 0.62), (MON_CX, MON_CY + 0.030, MON_CZ - 0.01), anodized_alu, bevel=0.010, seg=3)
box("mon_chin", (SW + 0.018, 0.018, 0.018), (MON_CX, MON_CY + 0.009, MON_CZ - SH / 2 - 0.007), anodized_alu, bevel=0.002)
sphere("mon_pwr_led", 0.0022, (MON_CX + SW * 0.44, MON_CY - 0.001, MON_CZ - SH / 2 - 0.008), green_dot, segs=10, rings=8)
# Sculpted column stand + base plate
box("mon_neck", (0.048, 0.032, 0.25), (MON_CX, MON_CY + 0.062, DZ + 0.135), anodized_alu, bevel=0.006, seg=3, rot=(-0.06, 0, 0))
box("mon_arm_joint", (0.062, 0.056, 0.044), (MON_CX, MON_CY + 0.044, MON_CZ - 0.02), anodized_alu, bevel=0.005)
box("mon_base", (0.215, 0.165, 0.010), (MON_CX, MON_CY + 0.042, DZ + 0.005), anodized_alu, bevel=0.004, seg=3)
# Separate flat Screen mesh (swapped by Three.js!)
scr_obj = uv_plane("Screen", SW, SH, (MON_CX, MON_CY + 0.002, MON_CZ), (math.pi / 2, 0, 0), screen_mat, is_static=False)

# Monitor power cable draping cleanly behind stand
make_curve_tube("mon_cable", [
    (MON_CX - 0.04, MON_CY + 0.05, MON_CZ - 0.06),
    (MON_CX - 0.03, MON_CY + 0.08, DZ + 0.14),
    (MON_CX - 0.02, WALL_Y - 0.04, DZ + 0.02),
    (MON_CX - 0.02, WALL_Y - 0.03, DZ - 0.02),
], 0.0032, cable_braid)

# ---------------------------------------------------------------- gaming laptop (center-right)
LAP_CX, LAP_CY = 0.24, 0.49
LAP_YAW = -0.10
# Brushed aluminum angled laptop stand
box("laptop_stand_top", (0.31, 0.23, 0.008), (LAP_CX, LAP_CY + 0.015, DZ + 0.040), anodized_alu, bevel=0.003, rot=(0.24, 0, LAP_YAW))
box("laptop_stand_lip", (0.31, 0.014, 0.016), (LAP_CX - 0.011, LAP_CY - 0.095, DZ + 0.020), anodized_alu, bevel=0.003, rot=(0.24, 0, LAP_YAW))
box("laptop_stand_base", (0.28, 0.18, 0.008), (LAP_CX, LAP_CY + 0.025, DZ + 0.004), anodized_alu, bevel=0.003, rot=(0, 0, LAP_YAW))
box("laptop_stand_stem", (0.16, 0.012, 0.046), (LAP_CX, LAP_CY + 0.085, DZ + 0.028), anodized_alu, bevel=0.003, rot=(-0.22, 0, LAP_YAW))
# Laptop unibody chassis
box("laptop_base", (0.362, 0.248, 0.016), (LAP_CX, LAP_CY - 0.01, DZ + 0.052), anodized_alu, bevel=0.004, seg=3, rot=(0.24, 0, LAP_YAW))
uv_plane("laptop_keys", 0.326, 0.126, (LAP_CX, LAP_CY + 0.016, DZ + 0.068), (0.24, 0, LAP_YAW), keys_mat)
box("laptop_pad", (0.112, 0.070, 0.0018), (LAP_CX - 0.018, LAP_CY - 0.074, DZ + 0.044), phone_glass, bevel=0.0008, rot=(0.24, 0, LAP_YAW))
cyl("laptop_hinge", 0.008, 0.28, (LAP_CX + 0.012, LAP_CY + 0.112, DZ + 0.082), anodized_alu, rot=(0, math.pi / 2, LAP_YAW), verts=20)
# Slim-bezel lid + VS Code Kotlin screen
LID_Z = DZ + 0.200
LID_Y = LAP_CY + 0.128
box("laptop_lid", (0.362, 0.009, 0.236), (LAP_CX, LID_Y + 0.008, LID_Z), anodized_alu, bevel=0.003, rot=(-0.10, 0, LAP_YAW))
uv_plane("laptop_display", 0.342, 0.214, (LAP_CX, LID_Y - 0.001, LID_Z + 0.003), (math.pi / 2 - 0.10, 0, LAP_YAW), laptop_scr_mat)
sphere("laptop_cam", 0.0022, (LAP_CX, LID_Y - 0.011, LID_Z + 0.113), phone_glass, segs=10, rings=8)

# ---------------------------------------------------------------- custom CNC TKL keyboard + coiled aviator cable
KB_CX, KB_CY = -0.02, 0.20
KB_TILT = math.radians(6.5)
KB_YAW = 0.04
# Aluminum chassis frame with angled lip + brass weight accent
box("kb_chassis", (0.356, 0.132, 0.020), (KB_CX, KB_CY, DZ + 0.014), anodized_alu, bevel=0.004, seg=3, rot=(KB_TILT, 0, KB_YAW))
box("kb_plate", (0.336, 0.110, 0.003), (KB_CX, KB_CY, DZ + 0.0245), cyan_led, rot=(KB_TILT, 0, KB_YAW))
box("kb_brass_strip", (0.354, 0.008, 0.005), (KB_CX - 0.002, KB_CY - 0.064, DZ + 0.009), brass_mat, bevel=0.001, rot=(KB_TILT, 0, KB_YAW))

# Sculpted OEM tapered keycaps
for row in range(5):
    cols = 14 if row < 4 else 9
    for col in range(cols):
        ux = (col - (cols - 1) / 2) * 0.0222
        kw = 0.0188
        m_cap = keycap_dark
        if row == 0 and col == 0:
            m_cap = keycap_accent  # ESC warm amber keycap!
        elif row == 2 and col == 13:
            m_cap = keycap_accent  # Enter amber accent!
        elif col in (0, cols - 1):
            m_cap = keycap_gray
        if row == 4:
            if col == 4:
                kw = 0.104
                ux = 0.0
                m_cap = keycap_gray
            elif col > 4:
                ux += 0.042
                kw = 0.0195
            else:
                ux -= 0.042
                kw = 0.0195
        uy = (row - 2) * 0.0212
        kx = KB_CX + ux * math.cos(KB_YAW) - uy * math.sin(KB_YAW)
        ky = KB_CY + ux * math.sin(KB_YAW) + uy * math.cos(KB_YAW)
        kz = DZ + 0.032 + uy * math.tan(KB_TILT)
        make_keycap(f"kb_key_{row}_{col}", kw, 0.0182, 0.011, (kx, ky, kz), (KB_TILT, 0, KB_YAW), m_cap)

# Real coiled aviator USB cable leading from keyboard back
coil_pts = []
cx0, cy0, cz0 = KB_CX - 0.12, KB_CY + 0.088, DZ + 0.014
coil_pts.append((KB_CX - 0.13, KB_CY + 0.064, DZ + 0.018))
for i in range(60):
    t = i / 59.0
    ang = t * 14.0 * math.pi
    coil_pts.append((cx0 + t * 0.16, cy0 + math.cos(ang) * 0.011, cz0 + math.sin(ang) * 0.011))
make_curve_tube("kb_coil", coil_pts, 0.0028, cable_braid, res=4, bev_res=5)
# Silver GX16 aviator connector cylinder
cyl("kb_aviator", 0.0075, 0.048, (cx0 + 0.19, cy0, cz0), brushed_silver, rot=(0, math.pi / 2, 0), verts=20, bevel=0.001)
make_curve_tube("kb_lead", [
    (cx0 + 0.214, cy0, cz0),
    (cx0 + 0.27, cy0 + 0.06, DZ + 0.008),
    (cx0 + 0.26, WALL_Y - 0.04, DZ + 0.008),
], 0.0028, cable_braid)

# ---------------------------------------------------------------- mouse + smartphone + pencil cup + speaker
MX, MY = 0.31, 0.21
sphere("mouse_body", 0.034, (MX, MY, DZ + 0.016), matte_blk, scale=(0.86, 1.62, 0.56), segs=32, rings=20)
box("mouse_split", (0.002, 0.042, 0.008), (MX, MY + 0.028, DZ + 0.032), frame_blk)
cyl("mouse_wheel", 0.0075, 0.008, (MX, MY + 0.032, DZ + 0.030), anodized_alu, rot=(0, math.pi / 2, 0), verts=18)
cyl("mouse_led", 0.007, 0.002, (MX, MY - 0.020, DZ + 0.0345), cyan_led, rot=(0.25, 0, 0), verts=18)

# Beveled titanium smartphone with OLED screen reflection
box("phone_body", (0.075, 0.154, 0.0085), (-0.33, 0.18, DZ + 0.0085), anodized_alu, bevel=0.0035, seg=3, rot=(0, 0, 0.12))
box("phone_screen", (0.069, 0.146, 0.0016), (-0.33, 0.18, DZ + 0.0132), phone_glass, bevel=0.0005, rot=(0, 0, 0.12))
# Subtle glowing lock-screen indicator bar
box("phone_notch", (0.020, 0.005, 0.0012), (-0.338, 0.242, DZ + 0.0144), matte_blk, rot=(0, 0, 0.12))
box("phone_bar", (0.026, 0.0025, 0.0008), (-0.322, 0.116, DZ + 0.0142), cyan_led, rot=(0, 0, 0.12))

# Hollow walnut pencil cup + sharpened pencils & metal pens
PX, PY = -0.74, 0.18
cup_prof = [(0.0, 0.0), (0.038, 0.0), (0.041, 0.008), (0.043, 0.112), (0.041, 0.116), (0.036, 0.116), (0.035, 0.014), (0.0, 0.014)]
make_lathe("cup_body", cup_prof, (PX, PY, DZ), shelf_mat, segs=32)
pen_specs = [
    (-0.015, 0.009, 0.14, -0.09, mat_pbr("penBlue", (0.14, 0.42, 0.88), 0.32, coat=0.4)),
    (0.014, -0.008, -0.15, 0.11, mat_pbr("penRed", (0.82, 0.18, 0.20), 0.32, coat=0.4)),
    (-0.002, 0.016, 0.10, 0.14, brushed_silver),
    (0.015, 0.014, -0.08, -0.16, mat_pbr("penAmb", (0.92, 0.66, 0.14), 0.38)),
]
for i, (dx, dy, rx, ry, pm) in enumerate(pen_specs):
    cyl(f"pen_{i}", 0.0048, 0.165, (PX + dx, PY + dy, DZ + 0.108), pm, rot=(rx, ry, 0), verts=14, bevel=0.0006)
    cyl(f"pen_cap_{i}", 0.0052, 0.022, (PX + dx + math.sin(ry) * 0.075, PY + dy - math.sin(rx) * 0.075, DZ + 0.182), anodized_alu, rot=(rx, ry, 0), verts=14)

# Woven fabric smart speaker with glowing LED ring
spk_prof = [(0.0, 0.0), (0.055, 0.0), (0.059, 0.012), (0.059, 0.108), (0.054, 0.116), (0.0, 0.116)]
make_lathe("speaker_body", spk_prof, (-0.06, 0.50, DZ), speaker_mat, segs=40)
cyl("speaker_top", 0.050, 0.004, (-0.06, 0.50, DZ + 0.116), matte_blk, verts=36)
bpy.ops.mesh.primitive_torus_add(major_radius=0.044, minor_radius=0.0018, location=(-0.06, 0.50, DZ + 0.118))
spk_ring = reg(bpy.context.active_object)
spk_ring.name = "speaker_led"
spk_ring.data.materials.append(cyan_led)

# ---------------------------------------------------------------- Red Bull / Turbo pyramid (lathed cans + cylindrical UVs!)
RB_X, RB_Y = 0.52, 0.57
RB_R, RB_H = 0.0285, 0.132
can_body_prof = [
    (RB_R * 0.80, 0.004), (RB_R * 0.96, 0.010), (RB_R, 0.016),
    (RB_R, RB_H - 0.018), (RB_R * 0.92, RB_H - 0.008), (RB_R * 0.86, RB_H - 0.003),
]
can_rim_prof = [
    (0.0, RB_H - 0.005), (RB_R * 0.78, RB_H - 0.005), (RB_R * 0.84, RB_H),
    (RB_R * 0.89, RB_H), (RB_R * 0.89, RB_H - 0.007),
]
rb_positions = [
    (-0.061, 0.0, 0), (0.0, 0.0, 0), (0.061, 0.0, 0),
    (-0.0305, 0.0, RB_H), (0.0305, 0.0, RB_H),
    (0.0, 0.0, RB_H * 2),
]
for i, (dx, dy, dz) in enumerate(rb_positions):
    loc = (RB_X + dx, RB_Y + dy, DZ + dz)
    make_lathe(f"redbull_body_{i}", can_body_prof, loc, redbull_mat, segs=36, cyl_uv=True, h_min=0.010, h_max=RB_H - 0.008)
    make_lathe(f"redbull_lid_{i}", can_rim_prof, loc, brushed_silver, segs=32)
    cyl(f"redbull_bot_{i}", RB_R * 0.84, 0.006, (loc[0], loc[1], loc[2] + 0.003), brushed_silver, verts=28)
    box(f"redbull_tab_{i}", (0.012, 0.022, 0.002), (loc[0], loc[1] - 0.004, loc[2] + RB_H - 0.003), brushed_silver, bevel=0.0006)

# ---------------------------------------------------------------- Edison tungsten lamp + sculpted bust + ceramic plant on tray
TX, TY = 0.61, 0.34
box("lamp_tray", (0.295, 0.195, 0.018), (TX + 0.04, TY, DZ + 0.009), shelf_mat, bevel=0.005, seg=3)
LX, LY = 0.56, 0.35
cyl("lamp_base", 0.056, 0.030, (LX, LY, DZ + 0.033), anodized_alu, bevel=0.005, verts=40)
# Brass dimmer knob on front of lamp base
cyl("lamp_knob", 0.009, 0.014, (LX, LY - 0.054, DZ + 0.032), brass_mat, rot=(math.pi / 2, 0, 0), verts=24, bevel=0.001)
cyl("lamp_socket", 0.024, 0.022, (LX, LY, DZ + 0.058), brass_mat, verts=32, bevel=0.002)
# Real glowing spiral tungsten filament inside thin amber glass cylinder!
fil_pts = []
for i in range(48):
    t = i / 47.0
    ang = t * 10.0 * math.pi
    r_f = 0.0095 * (0.65 + 0.35 * math.sin(t * math.pi))
    fil_pts.append((LX + math.cos(ang) * r_f, LY + math.sin(ang) * r_f, DZ + 0.072 + t * 0.128))
make_curve_tube("lamp_filament", fil_pts, 0.0019, edison_filament, res=4, bev_res=5)
# Support stem inside bulb
cyl("lamp_stem", 0.0018, 0.135, (LX, LY, DZ + 0.136), brass_mat, verts=10)
# Thin glass cylinder envelope
glass_prof = [(0.044, DZ + 0.052), (0.047, DZ + 0.060), (0.047, DZ + 0.214), (0.044, DZ + 0.224)]
make_lathe("lamp_glass", glass_prof, (LX, LY, 0.0), glass_amber, segs=40)
cyl("lamp_cap", 0.049, 0.015, (LX, LY, DZ + 0.228), anodized_alu, verts=40, bevel=0.002)
cyl("lamp_cap_ring", 0.050, 0.003, (LX, LY, DZ + 0.220), brass_mat, verts=40)

# Refined faceted bust ornament on tiered plinth
BX, BY = 0.665, 0.33
box("bust_plinth0", (0.054, 0.054, 0.014), (BX, BY, DZ + 0.025), anodized_alu, bevel=0.002)
box("bust_plinth1", (0.042, 0.042, 0.024), (BX, BY, DZ + 0.044), bust_mat, bevel=0.003)
sphere("bust_shoulders", 0.032, (BX, BY, DZ + 0.072), bust_mat, scale=(1.15, 0.62, 0.72), segs=24, rings=16)
cyl("bust_neck", 0.011, 0.022, (BX, BY, DZ + 0.098), bust_mat, verts=18)
sphere("bust_head", 0.021, (BX, BY - 0.002, DZ + 0.122), bust_mat, scale=(0.82, 0.96, 1.18), segs=28, rings=20)
# Subtle sculpted nose bridge & jaw suggestion
box("bust_nose", (0.006, 0.010, 0.014), (BX, BY - 0.021, DZ + 0.120), bust_mat, bevel=0.002, rot=(-0.22, 0, 0))

# Realistic potted plant builder (lathed ceramic pot + pebbles + curved heart-shaped leaves!)
def add_organic_plant(prefix, x, y, z0, pot_r=0.054, pot_h=0.092, n_leaves=16, scale_l=1.0, p_mat=pot_mat):
    pot_prof = [
        (0.0, 0.0), (pot_r * 0.72, 0.0), (pot_r * 0.88, pot_h * 0.35),
        (pot_r, pot_h * 0.88), (pot_r * 1.04, pot_h * 0.96), (pot_r * 0.98, pot_h),
        (pot_r * 0.88, pot_h), (pot_r * 0.85, pot_h * 0.82), (0.0, pot_h * 0.82),
    ]
    make_lathe(f"{prefix}_pot", pot_prof, (x, y, z0), p_mat, segs=32)
    cyl(f"{prefix}_soil", pot_r * 0.85, 0.008, (x, y, z0 + pot_h * 0.84), soil_mat, verts=24)
    # Tiny decorative pebbles on soil
    for pk in range(7):
        pa = pk * 0.92
        pr = pot_r * (0.28 + (pk % 3) * 0.22)
        sphere(f"{prefix}_peb_{pk}", 0.0065, (x + math.cos(pa) * pr, y + math.sin(pa) * pr, z0 + pot_h * 0.87), pebble_mat, scale=(1.2, 0.9, 0.55), segs=10, rings=8)
    # Alternating curved stems & heart-shaped pothos leaves
    for k in range(n_leaves):
        ang = k * (2.39996) + (k % 3) * 0.14  # golden angle!
        tier = k / max(1, n_leaves - 1)
        r_out = pot_r * (0.25 + 0.65 * tier)
        sx, sy = x + math.cos(ang) * (pot_r * 0.22), y + math.sin(ang) * (pot_r * 0.22)
        ex, ey = x + math.cos(ang) * (r_out + 0.025 * scale_l), y + math.sin(ang) * (r_out + 0.025 * scale_l)
        ez = z0 + pot_h + (0.095 - tier * 0.055) * scale_l
        make_curve_tube(f"{prefix}_stem_{k}", [
            (sx, sy, z0 + pot_h * 0.84),
            ((sx + ex) * 0.5, (sy + ey) * 0.5, ez + 0.025 * scale_l),
            (ex, ey, ez),
        ], 0.0018, stem_mat, res=5, bev_res=4)
        pitch = -0.35 - tier * 0.55
        yaw = ang - math.pi / 2
        lm = leaf_bright if k % 3 == 0 else leaf_mat
        make_pothos_leaf(f"{prefix}_leaf_{k}", 0.072 * scale_l, 0.048 * scale_l, (ex, ey, ez), (pitch, 0.08 * math.sin(k), yaw), lm, curl=0.28)

add_organic_plant("deskplant", 0.745, 0.34, DZ + 0.018, pot_r=0.046, pot_h=0.078, n_leaves=12, scale_l=0.86, p_mat=pot_rib_mat)

# ---------------------------------------------------------------- floating shelf collectibles
SZ = SH_Z + 0.019

# Left shelf pothos plant + REAL curved trailing vines with attached heart-shaped leaves!
add_organic_plant("shelfplant_l", -0.78, WALL_Y - 0.14, SZ, pot_r=0.068, pot_h=0.105, n_leaves=15, scale_l=1.08, p_mat=pot_rib_mat)
vine_defs = [
    (-0.82, WALL_Y - 0.23, SZ + 0.08, 0.56, 0.035, 0.0),
    (-0.75, WALL_Y - 0.24, SZ + 0.08, 0.44, 0.028, 1.8),
    (-0.86, WALL_Y - 0.22, SZ + 0.07, 0.36, 0.032, 3.3),
]
for vi, (vx0, vy0, vz0, vlen, amp, phase) in enumerate(vine_defs):
    pts = []
    for s in range(16):
        t = s / 15.0
        px = vx0 + math.sin(t * 5.2 + phase) * amp
        py = vy0 - math.sin(t * 3.0) * 0.032 - t * 0.018
        pz = vz0 - t * vlen
        pts.append((px, py, pz))
    make_curve_tube(f"vine_stem_{vi}", pts, 0.0022, stem_mat, res=6, bev_res=4)
    # Attach real heart-shaped leaves directly to alternating stem nodes!
    for idx in range(2, len(pts), 2):
        px, py, pz = pts[idx]
        side = 1 if (idx + vi) % 4 == 0 else -1
        ls = 0.88 + 0.18 * math.sin(idx * 1.4)
        make_pothos_leaf(
            f"vine_leaf_{vi}_{idx}", 0.074 * ls, 0.056 * ls,
            (px, py, pz),
            (-1.18 + 0.15 * math.sin(idx), side * 0.32, side * 0.42 + math.pi),
            leaf_bright if idx % 4 == 0 else leaf_mat, curl=0.26,
        )

# 5 Hardcover books with embossed spine artwork + recessed cream page blocks!
book_specs = [
    (-0.568, 0.032, 0.228, 0.0),
    (-0.531, 0.038, 0.248, 0.0),
    (-0.491, 0.036, 0.238, 0.0),
    (-0.453, 0.032, 0.232, 0.0),
    (-0.414, 0.030, 0.218, -0.07),
]
for i, (bx, bw, bh, tilt_y) in enumerate(book_specs):
    by = WALL_Y - 0.125
    bz = SZ + bh / 2
    # Main cover block + recessed cream pages
    box(f"book_body_{i}", (bw, 0.165, bh), (bx, by, bz), matte_blk, bevel=0.002, rot=(0, tilt_y, 0))
    box(f"book_pages_{i}", (bw - 0.007, 0.158, bh - 0.008), (bx, by - 0.001, bz + 0.002), pages_mat, rot=(0, tilt_y, 0))
    # Printed front spine strip
    uv_plane(f"book_spine_{i}", bw, bh, (bx, by - 0.0835, bz), (math.pi / 2, tilt_y, 0), book_mats[i])

# Detailed multi-part Astronaut figurine!
AX, AY = -0.28, WALL_Y - 0.125
box("astro_base", (0.112, 0.078, 0.014), (AX, AY, SZ + 0.007), anodized_alu, bevel=0.003)
# Boots + ankles + shin rings + thighs
for sx in (-0.018, 0.018):
    box("astro_boot", (0.024, 0.034, 0.016), (AX + sx, AY - 0.004, SZ + 0.022), suit_gray, bevel=0.005)
    cyl("astro_leg", 0.013, 0.044, (AX + sx, AY, SZ + 0.046), white_suit, verts=18, bevel=0.002)
    cyl("astro_knee", 0.0145, 0.008, (AX + sx, AY - 0.002, SZ + 0.048), suit_gray, verts=18)
# Torso + PLSS chest pack + LED telemetry dots
box("astro_torso", (0.060, 0.042, 0.062), (AX, AY, SZ + 0.095), white_suit, bevel=0.014, seg=3)
box("astro_chest", (0.034, 0.012, 0.028), (AX, AY - 0.024, SZ + 0.099), suit_gray, bevel=0.003)
sphere("astro_dot_r", 0.0026, (AX - 0.008, AY - 0.031, SZ + 0.104), red_dot, segs=10, rings=8)
sphere("astro_dot_c", 0.0026, (AX + 0.008, AY - 0.031, SZ + 0.104), cyan_led, segs=10, rings=8)
# Backpack + twin oxygen tanks + antenna
box("astro_pack", (0.052, 0.030, 0.068), (AX, AY + 0.030, SZ + 0.102), white_suit, bevel=0.007)
cyl("astro_ant", 0.0014, 0.052, (AX + 0.020, AY + 0.034, SZ + 0.155), brushed_silver, verts=8)
# Arms + shoulder pauldrons + gloves
for sx, tilt in ((-0.038, 0.24), (0.038, -0.32)):
    sphere("astro_shld", 0.015, (AX + sx, AY, SZ + 0.114), white_suit, segs=16, rings=12)
    cyl("astro_arm", 0.010, 0.042, (AX + sx * 1.15, AY - 0.006, SZ + 0.092), white_suit, rot=(0.25, tilt, 0), verts=16)
    sphere("astro_glove", 0.010, (AX + sx * 1.24, AY - 0.014, SZ + 0.072), suit_gray, segs=12, rings=10)
# Neck ring + helmet + gold reflective visor!
cyl("astro_neckring", 0.025, 0.010, (AX, AY, SZ + 0.128), brushed_silver, verts=24)
sphere("astro_head", 0.038, (AX, AY, SZ + 0.158), white_suit, segs=32, rings=24)
sphere("astro_visor", 0.031, (AX, AY - 0.021, SZ + 0.160), visor_gold, scale=(1.04, 0.56, 0.84), segs=28, rings=18)

# Crater-displaced Moon Lamp on authentic 3-prong walnut tripod cradle
MOON_X, MOON_Y, MOON_Z = -0.05, WALL_Y - 0.125, SZ + 0.128
for k in range(3):
    ang = k * (2.0 * math.pi / 3.0) + 0.52
    px = MOON_X + math.cos(ang) * 0.048
    py = MOON_Y + math.sin(ang) * 0.048
    box(f"moon_leg_{k}", (0.012, 0.016, 0.088), (px, py, SZ + 0.038), shelf_mat, bevel=0.003,
        rot=(math.sin(ang) * 0.24, -math.cos(ang) * 0.24, ang))
    box(f"moon_arm_{k}", (0.082, 0.012, 0.014), (MOON_X + math.cos(ang) * 0.028, MOON_Y + math.sin(ang) * 0.028, SZ + 0.032), shelf_mat, bevel=0.002, rot=(0, 0, ang))
sphere("moon_orb", 0.092, (MOON_X, MOON_Y, MOON_Z), moon_mat, segs=56, rings=36)

# Detailed sculpted Wireless Game Controller
GC_X, GC_Y, GC_Z = 0.22, WALL_Y - 0.135, SZ + 0.052
box("ctrl_body", (0.148, 0.034, 0.064), (GC_X, GC_Y, GC_Z), matte_blk, bevel=0.014, seg=3, rot=(-0.24, 0, 0))
sphere("ctrl_grip_l", 0.027, (GC_X - 0.060, GC_Y - 0.004, GC_Z - 0.028), matte_blk, scale=(0.86, 0.86, 1.48), segs=22, rings=16)
sphere("ctrl_grip_r", 0.027, (GC_X + 0.060, GC_Y - 0.004, GC_Z - 0.028), matte_blk, scale=(0.86, 0.86, 1.48), segs=22, rings=16)
# Thumbsticks
for sx in (-0.028, 0.028):
    cyl("ctrl_stick", 0.012, 0.014, (GC_X + sx, GC_Y - 0.022, GC_Z - 0.006), anodized_alu, rot=(math.pi / 2 - 0.24, 0, 0), verts=20, bevel=0.002)
# D-pad cross (left)
box("ctrl_dpad_h", (0.022, 0.008, 0.007), (GC_X - 0.044, GC_Y - 0.018, GC_Z + 0.012), suit_gray, bevel=0.001, rot=(-0.24, 0, 0))
box("ctrl_dpad_v", (0.007, 0.008, 0.022), (GC_X - 0.044, GC_Y - 0.018, GC_Z + 0.012), suit_gray, bevel=0.001, rot=(-0.24, 0, 0))
# 4 colored ABXY face buttons (right)
for dx, dz, col in [(0, 0.008, (0.95, 0.78, 0.14)), (0.008, 0, (0.92, 0.24, 0.26)), (0, -0.008, (0.18, 0.76, 0.36)), (-0.008, 0, (0.20, 0.56, 0.96))]:
    sphere("ctrl_btn", 0.0038, (GC_X + 0.044 + dx, GC_Y - 0.020, GC_Z + 0.012 + dz), mat_pbr("btn", col, 0.25, coat=0.6), segs=12, rings=8)
# Lightbar glow
box("ctrl_led", (0.036, 0.005, 0.005), (GC_X, GC_Y - 0.018, GC_Z + 0.030), cyan_led, bevel=0.001, rot=(-0.24, 0, 0))

# Right shelf potted organic plant
add_organic_plant("shelfplant_r", 0.49, WALL_Y - 0.135, SZ, pot_r=0.064, pot_h=0.098, n_leaves=14, scale_l=1.10, p_mat=pot_mat)

# ---------------------------------------------------------------- 4 framed gallery wall posters with glass reflection
def add_poster(key, x, z, w=0.34, h=0.45):
    fw = 0.020
    # Outer profiled black gallery frame rails (4 real beveled sides!)
    box(f"pframe_{key}_t", (w + fw * 2, 0.026, fw), (x, WALL_Y - 0.013, z + h / 2 + fw / 2), frame_blk, bevel=0.003)
    box(f"pframe_{key}_b", (w + fw * 2, 0.026, fw), (x, WALL_Y - 0.013, z - h / 2 - fw / 2), frame_blk, bevel=0.003)
    box(f"pframe_{key}_l", (fw, 0.026, h), (x - w / 2 - fw / 2, WALL_Y - 0.013, z), frame_blk, bevel=0.003)
    box(f"pframe_{key}_r", (fw, 0.026, h), (x + w / 2 + fw / 2, WALL_Y - 0.013, z), frame_blk, bevel=0.003)
    # Recessed artwork backing + slight glass pane catching purple specular sheen
    uv_plane(f"poster_{key}", w + 0.004, h + 0.004, (x, WALL_Y - 0.008, z), (math.pi / 2, 0, 0), poster_mats[key])
    uv_plane(f"pglass_{key}", w + 0.004, h + 0.004, (x, WALL_Y - 0.018, z), (math.pi / 2, 0, 0), glass_pane)

add_poster("che", 1.06, 1.56, 0.34, 0.45)
add_poster("bhagat", 1.46, 1.56, 0.34, 0.45)
add_poster("discipline", 1.06, 1.02, 0.34, 0.45)
add_poster("revolution", 1.46, 1.02, 0.34, 0.45)

# ---------------------------------------------------------------- foreground ergonomic chair
CH_X, CH_Y = 0.64, -0.58
box("chair_back", (0.48, 0.042, 0.54), (CH_X, CH_Y, 0.88), chair_mesh, bevel=0.022, seg=3, rot=(0.14, 0, 0.38))
box("chair_frame", (0.50, 0.032, 0.56), (CH_X, CH_Y + 0.01, 0.88), anodized_alu, bevel=0.014, rot=(0.14, 0, 0.38))
box("chair_arm", (0.08, 0.28, 0.032), (CH_X - 0.26, CH_Y + 0.14, 0.67), anodized_alu, bevel=0.012, rot=(0, 0, 0.38))

# ---------------------------------------------------------------- cinematic Cycles lighting rig
world = bpy.data.worlds.new("NightStudio")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.032, 0.016, 0.062, 1.0)
bg.inputs["Strength"].default_value = 0.025


def add_area(name, loc, target, color, energy, sx, sy, cam_vis=False):
    bpy.ops.object.light_add(type="AREA", location=loc)
    l = bpy.context.active_object
    l.name = name
    l.data.shape = "RECTANGLE"
    l.data.size = sx
    l.data.size_y = sy
    l.data.energy = energy
    l.data.color = color
    l.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    l.visible_camera = cam_vis
    return l


def add_point(name, loc, color, energy, radius=0.06):
    bpy.ops.object.light_add(type="POINT", location=loc)
    l = bpy.context.active_object
    l.name = name
    l.data.energy = energy
    l.data.color = color
    l.data.shadow_soft_size = radius
    return l


# 1. Moody purple/violet LED bias lighting washing plaster wall & glinting off poster glass
l_purp_back = add_area("PurpleBack", (0.02, WALL_Y - 0.04, 0.86), (0.02, WALL_Y - 0.55, 1.32), (0.72, 0.07, 1.0), 42.0, 1.75, 0.10)
l_purp_right = add_area("PurpleRight", (0.94, 0.25, 1.24), (1.35, WALL_Y - 0.05, 1.28), (0.72, 0.08, 1.0), 34.0, 0.45, 0.96)
l_purp_under = add_area("PurpleUnder", (0.0, 0.15, 0.66), (0.0, -0.45, 0.1), (0.72, 0.06, 1.0), 32.0, 1.5, 0.16)

# 2. Focused warm amber under-shelf strip illuminating walnut grain & sticky notes
l_shelf = add_area("ShelfAmber", (-0.12, WALL_Y - 0.15, SH_Z - 0.03), (-0.12, WALL_Y - 0.18, 0.78), (1.0, 0.50, 0.10), 22.0, 1.48, 0.10)

# 3. Practical warm lamps (toggleable in projA_off!)
l_edison = add_point("EdisonLamp", (LX, LY, DZ + 0.14), (1.0, 0.48, 0.09), 20.0, radius=0.05)
l_moon = add_point("MoonLamp", (MOON_X, MOON_Y, MOON_Z), (1.0, 0.62, 0.18), 14.0, radius=0.09)

# 4. Realistic subtle cool sky-blue bounce from the Windows XP monitor onto keyboard & desk mat!
l_scr_bounce = add_area("XPBounce", (MON_CX, MON_CY - 0.035, MON_CZ - 0.02), (0.02, 0.16, DZ + 0.04), (0.48, 0.76, 1.0), 6.5, 0.50, 0.28, cam_vis=False)
l_scr_bounce.visible_glossy = False

# 5. Gentle atmospheric fill & warm shelf interior rim
l_key = add_area("SubtleFill", (-0.70, -1.05, 1.55), (0.20, 0.45, 0.98), (0.70, 0.62, 0.96), 5.5, 1.4, 0.9, cam_vis=False)
l_key.visible_glossy = False
l_sh_rim = add_area("ShelfRim", (-0.05, 0.10, SH_Z + 0.34), (0.10, WALL_Y - 0.12, SH_Z + 0.12), (1.0, 0.74, 0.46), 11.0, 1.38, 0.22)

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
scene.view_settings.exposure = float(os.environ.get("EXPO", "-0.60"))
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
    render(camP, 1280, 720, spp, os.path.join(OUT, "preview.png"))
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

# ---------------------------------------------------------------- final: projA, projB, projA_off, poster, room.json, room.glb
RA = int(os.environ.get("RES_A", "2400"))
RB = int(os.environ.get("RES_B", "1800"))
SPP = int(os.environ.get("SPP", "128"))

render(camA, RA, RA, SPP, os.path.join(OUT, "projA.png"))
render(camB, RB, RB, SPP, os.path.join(OUT, "projB.png"))

# Lamp-off focus variant
e_ed, e_mo, e_sh = l_edison.data.energy, l_moon.data.energy, l_shelf.data.energy
l_edison.data.energy = 0.0
l_moon.data.energy = 0.0
l_shelf.data.energy = 4.0
ed_bsdf = edison_filament.node_tree.nodes["Principled BSDF"]
mo_bsdf = moon_mat.node_tree.nodes["Principled BSDF"]
ed_bsdf.inputs["Emission Strength"].default_value = 0.2
mo_bsdf.inputs["Emission Strength"].default_value = 0.2
render(camA, RA // 2, RA // 2, max(64, SPP // 2), os.path.join(OUT, "projA_off.png"))
l_edison.data.energy, l_moon.data.energy, l_shelf.data.energy = e_ed, e_mo, e_sh
ed_bsdf.inputs["Emission Strength"].default_value = 20.0
mo_bsdf.inputs["Emission Strength"].default_value = 5.2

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
    "poster_che": ["poster_che", "pframe_che", "pglass_che"],
    "poster_bhagat": ["poster_bhagat", "pframe_bhagat", "pglass_bhagat"],
    "poster_discipline": ["poster_discipline", "pframe_discipline", "pglass_discipline"],
    "poster_revolution": ["poster_revolution", "pframe_revolution", "pglass_revolution"],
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