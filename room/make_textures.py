"""Generate ultra-detailed PBR textures & original Windows-XP-inspired wallpaper
for Utkarsh Tiwari's photorealistic 3D desk setup.
Run: python room/make_textures.py
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, "tex")
ART = os.path.join(HERE, "..", "site", "room", "art")
os.makedirs(TEX, exist_ok=True)
os.makedirs(ART, exist_ok=True)


def get_font(candidates, size):
    for c in candidates:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


FONT_COND = [
    os.path.join(TEX, "chinese-rocks.ttf"),
    r"C:\Windows\Fonts\impact.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
]
FONT_BOLD = [
    r"C:\Windows\Fonts\tahomabd.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\bahnschrift.ttf",
]
FONT_UI = [
    r"C:\Windows\Fonts\tahoma.ttf",
    r"C:\Windows\Fonts\segoeui.ttf",
    r"C:\Windows\Fonts\arial.ttf",
]
FONT_SERIF_ITAL = [
    r"C:\Windows\Fonts\segoesc.ttf",
    r"C:\Windows\Fonts\georgiai.ttf",
    r"C:\Windows\Fonts\timesi.ttf",
]
FONT_MONO = [
    r"C:\Windows\Fonts\consolab.ttf",
    r"C:\Windows\Fonts\consola.ttf",
]


def fbm_field(h, w, seed=42, octaves=None, tile_x=False):
    rng = np.random.default_rng(seed)
    field = np.zeros((h, w), dtype=np.float32)
    if octaves is None:
        octaves = [(3, 0.44), (6, 0.28), (13, 0.16), (27, 0.08), (54, 0.04)]
    for scale, weight in octaves:
        gh = max(3, int(scale * h / max(w, h) + 2))
        gw = max(3, int(scale * w / max(w, h) + 2))
        grid = rng.random((gh, gw), dtype=np.float32)
        if tile_x:
            grid[:, -1] = grid[:, 0]
        im = Image.fromarray((grid * 255).astype(np.uint8), mode="L")
        up = np.asarray(im.resize((w, h), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0
        field += up * weight
    field = (field - field.min()) / (field.max() - field.min() + 1e-6)
    return field


def make_xp_meadow(w=1920, h=1080):
    """Original sunny rolling hills meadow wallpaper inspired by classic early-2000s XP aesthetics."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = xx / w
    ny = yy / h

    # Crisp azure zenith -> pale cerulean horizon sky gradient
    sky_t = np.clip(ny / 0.62, 0.0, 1.0) ** 0.85
    zenith = np.array([22, 92, 206], dtype=np.float32)
    mid_sky = np.array([72, 152, 238], dtype=np.float32)
    horizon = np.array([186, 224, 250], dtype=np.float32)
    sky = np.where(
        sky_t[..., None] < 0.55,
        zenith + (mid_sky - zenith) * (sky_t[..., None] / 0.55),
        mid_sky + (horizon - mid_sky) * ((sky_t[..., None] - 0.55) / 0.45),
    )

    # Soft sunlit cumulus clouds using multi-octave fbm
    c_noise = fbm_field(h, w, seed=108, octaves=[(4, 0.50), (9, 0.28), (18, 0.14), (36, 0.08)])
    c_detail = fbm_field(h, w, seed=212, octaves=[(12, 0.5), (26, 0.3), (52, 0.2)])
    cloud_band = np.exp(-((ny - 0.28) / 0.20) ** 2) * (0.45 + 0.55 * np.sin(nx * math.pi * 0.92 + 0.35))
    cloud_density = np.clip((c_noise * 0.78 + c_detail * 0.22 - 0.40) * 3.1 * cloud_band, 0.0, 1.0)
    cloud_shade = np.clip(0.84 + 0.22 * (1.0 - ny * 1.4) + (c_detail - 0.5) * 0.25, 0.72, 1.05)
    # Cloud underside soft cool blue-grey
    c_top = np.array([255, 255, 252], dtype=np.float32)
    c_bot = np.array([204, 220, 240], dtype=np.float32)
    grad_y = np.clip((ny - 0.10) / 0.38, 0.0, 1.0)[..., None]
    cloud_col = (c_top * (1.0 - grad_y * 0.55) + c_bot * (grad_y * 0.55)) * cloud_shade[..., None]
    sky = sky * (1.0 - cloud_density[..., None] * 0.90) + np.clip(cloud_col, 0, 255) * (cloud_density[..., None] * 0.90)

    # Subtle distant sun glow upper-right
    sun_d = np.sqrt(((nx - 0.80) * 1.4) ** 2 + (ny - 0.14) ** 2)
    sun_glow = np.exp(-sun_d * sun_d * 10.0)[..., None] * np.array([58, 52, 32], dtype=np.float32)
    sky = np.clip(sky + sun_glow, 0, 255)

    # Subtle distant wispy ridge line
    far_ridge = 0.56 + 0.055 * np.sin(nx * math.pi * 1.6 + 0.8) + 0.025 * np.cos(nx * math.pi * 3.4 - 0.3)
    far_mask = (ny > far_ridge).astype(np.float32)
    far_t = np.clip((ny - far_ridge) / 0.22, 0.0, 1.0)
    far_col = np.array([86, 152, 74], dtype=np.float32) * (1.0 - far_t[..., None] * 0.25) + np.array([150, 198, 222], dtype=np.float32) * 0.22
    img = sky * (1.0 - far_mask[..., None]) + far_col * far_mask[..., None]

    # Mid sunlit rolling green hill
    mid_ridge = 0.59 + 0.075 * np.sin(nx * math.pi * 1.25 - 0.55) + 0.022 * np.cos(nx * math.pi * 2.7 + 0.6)
    mid_mask = np.clip((ny - mid_ridge) * h / 2.0, 0.0, 1.0)
    grass_tex = fbm_field(h, w, seed=77, octaves=[(16, 0.35), (42, 0.35), (96, 0.30)])
    rng = np.random.default_rng(55)
    blades = (rng.normal(0.0, 0.045, (h, w))).astype(np.float32)
    slope_light = np.clip(0.85 + 0.32 * np.cos((nx - 0.68) * 3.2) - 0.24 * np.clip((ny - mid_ridge) * 2.0, 0, 1), 0.55, 1.18)
    mid_dark = np.array([34, 108, 22], dtype=np.float32)
    mid_bright = np.array([118, 192, 42], dtype=np.float32)
    gt = np.clip(grass_tex * 0.72 + blades + (slope_light - 0.72) * 0.75, 0.0, 1.0)[..., None]
    mid_col = mid_dark + (mid_bright - mid_dark) * gt
    img = img * (1.0 - mid_mask[..., None]) + mid_col * mid_mask[..., None]

    # Foreground iconic sweeping hill slope (right-high to left-low diagonal curve)
    fg_ridge = 0.74 - 0.14 * np.sin(np.clip(nx, 0, 1) * math.pi * 0.92 - 0.35) + 0.02 * np.cos(nx * math.pi * 3.2)
    fg_mask = np.clip((ny - fg_ridge) * h / 2.5, 0.0, 1.0)
    fg_t = np.clip((ny - fg_ridge) / 0.38, 0.0, 1.0)
    fg_sun = np.clip(1.05 - 0.52 * fg_t + 0.18 * (nx - 0.35), 0.52, 1.22)
    fg_detail = np.clip(grass_tex * 0.65 + blades * 1.45 + 0.15, 0.0, 1.0)[..., None]
    fg_shadow = np.array([26, 92, 16], dtype=np.float32)
    fg_sun_col = np.array([138, 208, 48], dtype=np.float32)
    fg_col = (fg_shadow + (fg_sun_col - fg_shadow) * fg_detail) * fg_sun[..., None]
    img = img * (1.0 - fg_mask[..., None]) + fg_col * fg_mask[..., None]

    # Soft atmospheric horizon sheen
    mist = np.exp(-((ny - 0.57) / 0.055) ** 2)[..., None] * 0.16
    img = img * (1.0 - mist) + np.array([218, 238, 255], dtype=np.float32) * mist

    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), mode="RGB")
    out.save(os.path.join(TEX, "wallpaper-xp.png"))
    out.save(os.path.join(HERE, "..", "site", "room", "desktop.jpg"), quality=92)
    return out


def make_xp_monitor_preview(base_wall):
    """Add authentic classic XP Luna Blue taskbar + Start button + subtle icons for Blender monitor glow."""
    im = base_wall.copy().convert("RGBA")
    W, H = im.size
    d = ImageDraw.Draw(im)

    # Desktop icon column (left side, authentic XP layout)
    f_lbl = get_font(FONT_UI, 20)
    icons = [
        ("My Computer", (92, 168, 248)),
        ("Projects", (245, 200, 68)),
        ("About & Wins", (236, 152, 62)),
        ("Resume", (244, 244, 248)),
        ("Terminal", (42, 48, 56)),
        ("Games", (162, 114, 240)),
    ]
    y = 48
    for label, col in icons:
        # Icon body
        d.rounded_rectangle([54, y, 108, y + 48], radius=7, fill=(*col, 245), outline=(255, 255, 255, 210), width=2)
        d.rounded_rectangle([62, y + 8, 100, y + 32], radius=4, fill=(255, 255, 255, 85))
        # Shadowed label
        tb = d.textbbox((0, 0), label, font=f_lbl)
        tw = tb[2] - tb[0]
        tx = 81 - tw // 2
        d.text((tx + 1, y + 55), label, font=f_lbl, fill=(0, 0, 0, 210))
        d.text((tx, y + 54), label, font=f_lbl, fill=(255, 255, 255, 255))
        y += 116

    # Classic XP Luna Blue taskbar along bottom
    th = 52
    for row in range(th):
        t = row / th
        if t < 0.14:
            c = (int(66 + 40 * (1 - t / 0.14)), int(146 + 48 * (1 - t / 0.14)), 255, 255)
        elif t < 0.85:
            c = (int(32 + 12 * (1 - t)), int(96 + 26 * (1 - t)), int(222 - 12 * t), 255)
        else:
            c = (22, 68, 178, 255)
        d.line([(0, H - th + row), (W, H - th + row)], fill=c)

    # Glossy green Start button
    sw = 166
    for row in range(th):
        t = row / th
        if t < 0.18:
            c = (118, 206, 98, 255)
        elif t < 0.82:
            c = (int(60 + 28 * (1 - t)), int(162 + 30 * (1 - t)), int(52 + 16 * (1 - t)), 255)
        else:
            c = (38, 118, 34, 255)
        d.line([(0, H - th + row), (sw, H - th + row)], fill=c)
    d.pieslice([sw - 26, H - th - 4, sw + 26, H + 4], 270, 90, fill=(46, 146, 42, 255))
    f_start = get_font(FONT_BOLD, 28)
    d.text((54, H - th + 10), "start", font=f_start, fill=(255, 255, 255, 255))
    # Original 4-tile stylized emblem
    ex, ey = 20, H - th + 14
    d.rectangle([ex, ey, ex + 11, ey + 11], fill=(242, 92, 54, 255))
    d.rectangle([ex + 13, ey, ex + 24, ey + 11], fill=(122, 206, 62, 255))
    d.rectangle([ex, ey + 13, ex + 11, ey + 24], fill=(64, 158, 252, 255))
    d.rectangle([ex + 13, ey + 13, ex + 24, ey + 24], fill=(250, 198, 42, 255))

    # System tray (right)
    d.rectangle([W - 148, H - th + 1, W, H], fill=(16, 134, 232, 255))
    d.line([(W - 148, H - th + 1), (W - 148, H)], fill=(12, 82, 168, 255), width=2)
    f_clk = get_font(FONT_UI, 21)
    d.text((W - 102, H - th + 14), "11:42 PM", font=f_clk, fill=(255, 255, 255, 255))

    # Open miniature classic XP window (Welcome / Explorer hint)
    wx, wy, ww, wh = 610, 185, 680, 440
    d.rounded_rectangle([wx + 6, wy + 8, wx + ww + 6, wy + wh + 8], radius=10, fill=(0, 0, 0, 90))
    d.rounded_rectangle([wx, wy, wx + ww, wy + wh], radius=10, fill=(236, 233, 216, 255), outline=(0, 62, 184, 255), width=4)
    # Title bar
    for row in range(38):
        t = row / 38
        c = (int(0 + 48 * (1 - t)), int(88 + 74 * (1 - t)), 234, 255)
        d.line([(wx + 4, wy + 4 + row), (wx + ww - 4, wy + 4 + row)], fill=c)
    f_wt = get_font(FONT_BOLD, 20)
    d.text((wx + 18, wy + 10), "Welcome to Utkarsh XP — Portfolio", font=f_wt, fill=(255, 255, 255, 255))
    # Red close button
    d.rounded_rectangle([wx + ww - 36, wy + 8, wx + ww - 10, wy + 34], radius=5, fill=(224, 72, 52, 255), outline=(255, 220, 210, 240), width=2)
    # Window interior
    d.rectangle([wx + 18, wy + 60, wx + ww - 18, wy + wh - 24], fill=(255, 255, 255, 255), outline=(140, 152, 178, 255), width=2)
    f_h = get_font(FONT_BOLD, 30)
    f_p = get_font(FONT_UI, 21)
    d.text((wx + 48, wy + 115), "codebyutkarsh.in", font=f_h, fill=(14, 76, 178, 255))
    d.text((wx + 48, wy + 165), "Utkarsh Tiwari · Developer & Photographer", font=f_p, fill=(54, 64, 82, 255))
    d.text((wx + 48, wy + 225), "Projects · Terminal · Resume · Games · Radio", font=f_p, fill=(88, 102, 126, 255))
    # Classic green button
    d.rounded_rectangle([wx + 48, wy + 295, wx + 290, wy + 348], radius=8, fill=(58, 158, 52, 255), outline=(255, 255, 255, 220), width=2)
    d.text((wx + 76, wy + 309), "Click to Explore »", font=f_wt, fill=(255, 255, 255, 255))

    im.convert("RGB").save(os.path.join(TEX, "wallpaper-xp-screen.png"))


def make_laptop_code_screen():
    """Realistic dark VS-Code style editor screen for the secondary gaming laptop."""
    W, H = 1280, 800
    im = Image.new("RGB", (W, H), (18, 20, 28))
    d = ImageDraw.Draw(im)
    # Activity bar + sidebar
    d.rectangle([0, 0, 54, H], fill=(14, 15, 22))
    d.rectangle([54, 0, 260, H], fill=(22, 24, 34))
    d.rectangle([260, 0, W, 40], fill=(24, 26, 38))
    d.rectangle([260, 0, 460, 40], fill=(18, 20, 28))
    d.line([(260, 0), (460, 0)], fill=(34, 211, 238), width=3)

    f_sm = get_font(FONT_MONO, 17)
    f_cd = get_font(FONT_MONO, 21)
    d.text((280, 11), "FitForgeEngine.kt", font=f_sm, fill=(230, 234, 248))
    d.text((488, 11), "build_room.py", font=f_sm, fill=(130, 138, 162))

    # Explorer file list
    files = ["src/", "  FitForgeEngine.kt", "  RecoveryScore.kt", "  ArogyaLens.kt", "  TaskNexus.sql", "web/", "  index.html", "  desktop.html", "  os.css"]
    fy = 56
    for idx, fn in enumerate(files):
        col = (34, 211, 238) if idx == 1 else (168, 174, 198)
        d.text((70, fy), fn, font=f_sm, fill=col)
        fy += 32

    code = [
        ("package ", (192, 132, 252), "in.codebyutkarsh.fitforge", (226, 232, 248)),
        ("", (0, 0, 0), "", (0, 0, 0)),
        ("// Predictive 1RM telemetry via Epley + linear trend", (102, 116, 138), "", (0, 0, 0)),
        ("data class ", (192, 132, 252), "LiftSample(val weight: Float, val reps: Int)", (125, 211, 252)),
        ("", (0, 0, 0), "", (0, 0, 0)),
        ("fun ", (192, 132, 252), "estimateOneRepMax(s: LiftSample): Float {", (236, 240, 248)),
        ("    return ", (192, 132, 252), "s.weight * (1f + s.reps / 30f)", (248, 200, 102)),
        ("}", (236, 240, 248), "", (0, 0, 0)),
        ("", (0, 0, 0), "", (0, 0, 0)),
        ("fun ", (192, 132, 252), "recoveryMultiplier(sleep: Float, fatigue: Float) =", (236, 240, 248)),
        ("    when ", (192, 132, 252), "((sleep * 0.65f - fatigue * 0.35f)) {", (226, 232, 248)),
        ("        in 0.8f..1.0f -> ", (125, 211, 252), "1.08f  // peak", (74, 222, 128)),
        ("        in 0.5f..0.8f -> ", (125, 211, 252), "1.00f  // maintain", (250, 204, 21)),
        ("        else          -> ", (125, 211, 252), "0.82f  // deload", (251, 146, 60)),
        ("    }", (236, 240, 248), "", (0, 0, 0)),
    ]
    cy = 74
    for i, (k, kc, v, vc) in enumerate(code, 1):
        d.text((280, cy), f"{i:2d}", font=f_cd, fill=(78, 86, 108))
        d.text((322, cy), k, font=f_cd, fill=kc)
        kw = d.textbbox((0, 0), k, font=f_cd)[2] if k else 0
        d.text((322 + kw, cy), v, font=f_cd, fill=vc)
        cy += 33

    # Bottom terminal panel
    d.rectangle([260, 580, W, H], fill=(13, 14, 20))
    d.line([(260, 580), (W, 580)], fill=(56, 62, 82), width=2)
    d.text((285, 604), "TERMINAL   PROBLEMS   OUTPUT", font=f_sm, fill=(148, 163, 184))
    d.text((285, 646), "utkarsh@juit:~$ blender --cycles --optix RTX-4060", font=f_cd, fill=(34, 211, 238))
    d.text((285, 682), "✓ AgX grade OK · 1920x1080 · Denoising OPTIX", font=f_cd, fill=(74, 222, 128))
    d.text((285, 718), "✓ Deploying codebyutkarsh.in (Windows XP edition)", font=f_cd, fill=(245, 198, 92))
    im.save(os.path.join(TEX, "wallpaper-laptop-code.png"))


def make_walnut_wood():
    """High-res seamless-ish dark American walnut wood PBR set."""
    W, H = 2048, 1024
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    n1 = fbm_field(H, W, seed=17, octaves=[(3, 0.50), (7, 0.30), (16, 0.14), (36, 0.06)])
    n2 = fbm_field(H, W, seed=39, octaves=[(10, 0.45), (28, 0.35), (68, 0.20)])
    # Finer, calmer realistic oiled American walnut grain (no zebra stripes)
    rings = np.sin((yy / H * 18.0 + n1 * 3.6 + n2 * 0.5) * math.pi) * 0.5 + 0.5
    # Fine open wood pores running along X
    rng = np.random.default_rng(123)
    pore_noise = rng.random((H, W // 8), dtype=np.float32)
    pores = np.asarray(Image.fromarray((pore_noise * 255).astype(np.uint8)).resize((W, H), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0
    pore_mask = np.clip((0.30 - pores) * 3.2, 0.0, 1.0)
    # Subtle plank variation (4 horizontal walnut boards)
    plank_id = (yy // (H // 4)).astype(np.int32)
    plank_bias = np.array([-0.03, 0.03, -0.01, 0.02], dtype=np.float32)[np.clip(plank_id, 0, 3)]
    seam = np.isin(yy.astype(np.int32) % (H // 4), [0]).astype(np.float32)

    t = np.clip(0.42 + (rings - 0.5) * 0.36 + (n2 - 0.5) * 0.24 + plank_bias - pore_mask * 0.16 - seam * 0.28, 0.0, 1.0)[..., None]
    dark = np.array([38, 25, 18], dtype=np.float32)
    mid = np.array([64, 42, 29], dtype=np.float32)
    light = np.array([86, 58, 40], dtype=np.float32)
    col = np.where(t < 0.55, dark + (mid - dark) * (t / 0.55), mid + (light - mid) * ((t - 0.55) / 0.45))
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "wood-walnut.png"))

    rough = np.clip(0.30 + (1.0 - t[..., 0]) * 0.22 + pore_mask * 0.26, 0.22, 0.80) * 255.0
    Image.fromarray(rough.astype(np.uint8), mode="L").save(os.path.join(TEX, "wood-walnut-rough.png"))

    bump = np.clip(0.55 + (rings - 0.5) * 0.25 - pore_mask * 0.45 - seam * 0.60, 0.0, 1.0) * 255.0
    Image.fromarray(bump.astype(np.uint8), mode="L").save(os.path.join(TEX, "wood-walnut-bump.png"))


def make_plaster_wall():
    """Subtle architectural matte plaster wall texture & bump."""
    W, H = 1024, 1024
    f1 = fbm_field(H, W, seed=88, octaves=[(4, 0.42), (10, 0.30), (24, 0.18), (56, 0.10)], tile_x=True)
    rng = np.random.default_rng(89)
    grit = rng.normal(0.0, 0.04, (H, W)).astype(np.float32)
    val = np.clip(0.5 + (f1 - 0.5) * 0.55 + grit, 0.0, 1.0)
    Image.fromarray((val * 255).astype(np.uint8), mode="L").save(os.path.join(TEX, "wall-plaster-bump.png"))
    base = np.stack([
        (24 + val * 16),
        (19 + val * 13),
        (26 + val * 16),
    ], axis=-1)
    Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "wall-plaster.png"))


def make_speaker_fabric():
    W, H = 512, 512
    yy, xx = np.mgrid[0:H, 0:W]
    weave = ((np.sin(xx * 0.9) * np.sin(yy * 0.9)) * 0.5 + 0.5).astype(np.float32)
    diag = (((xx + yy) % 6) < 3).astype(np.float32) * 0.35 + (((xx - yy) % 6) < 3).astype(np.float32) * 0.35
    h = np.clip(weave * 0.55 + diag * 0.45, 0.0, 1.0)
    rgb = np.stack([22 + h * 26, 21 + h * 25, 26 + h * 28], axis=-1)
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "speaker-fabric.png"))
    Image.fromarray((h * 255).astype(np.uint8), mode="L").save(os.path.join(TEX, "speaker-fabric-bump.png"))


def make_topo_deskmat():
    W, H = 2400, 1120
    field = fbm_field(H, W, seed=7, octaves=[(3, 0.42), (6, 0.28), (12, 0.16), (24, 0.10), (48, 0.04)])
    phase = field * 11.0
    dist = np.abs(phase - np.round(phase))
    gy, gx = np.gradient(phase)
    gmag = np.sqrt(gx * gx + gy * gy) + 1e-4
    px_dist = dist / gmag
    line_mask = np.clip(1.0 - (px_dist - 0.85) / 1.15, 0.0, 1.0)
    major = (np.abs(np.round(phase) % 4) < 0.1).astype(np.float32)
    major_mask = np.clip(1.0 - (px_dist - 1.35) / 1.3, 0.0, 1.0) * major

    # Fine neoprene cloth weave texture
    yy, xx = np.mgrid[0:H, 0:W]
    weave = (((xx % 4) < 2) ^ ((yy % 4) < 2)).astype(np.float32) * 0.035

    img = np.zeros((H, W, 3), dtype=np.float32)
    img[:] = np.array([15, 14, 18], dtype=np.float32) + weave[..., None] * 120.0
    ln = np.array([178, 138, 92], dtype=np.float32)
    ac = np.array([228, 186, 128], dtype=np.float32)
    w_line = np.clip(line_mask * 0.82, 0.0, 1.0)[..., None]
    w_maj = np.clip(major_mask, 0.0, 1.0)[..., None]
    img = img * (1.0 - w_line) + ln * w_line
    img = img * (1.0 - w_maj) + ac * w_maj

    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), mode="RGB")
    d = ImageDraw.Draw(out)
    # Realistic stitched border
    d.rounded_rectangle([12, 12, W - 12, H - 12], radius=34, outline=(42, 36, 32), width=14)
    d.rounded_rectangle([24, 24, W - 24, H - 24], radius=26, outline=(120, 96, 72), width=3)
    f_b = get_font(FONT_MONO, 36)
    d.ellipse([96, H - 118, 142, H - 72], outline=(218, 72, 54), width=5)
    d.text((160, H - 118), "CODEBYUTKARSH", font=f_b, fill=(214, 88, 62))
    out.save(os.path.join(TEX, "deskmat-topo.png"))


def make_poster_discipline():
    W, H = 1200, 1600
    im = Image.new("RGB", (W, H), (16, 15, 18))
    rng = np.random.default_rng(7)
    paper = fbm_field(H, W, seed=71, octaves=[(12, 0.4), (36, 0.35), (84, 0.25)])
    noise = rng.normal(0, 4.5, (H, W, 1)).astype(np.float32) + (paper[..., None] - 0.5) * 14.0
    im = Image.fromarray(np.clip(np.asarray(im, np.float32) + noise, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)

    font = get_font(FONT_COND, 224)
    words = ["DISCIPLINE", "CREATES", "FREEDOM"]
    y = 355
    for idx, w in enumerate(words):
        bbox = d.textbbox((0, 0), w, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        color = (234, 226, 214) if idx != 1 else (238, 118, 62)
        d.text(((W - tw) // 2, y), w, font=font, fill=color)
        y += th + 72

    for _ in range(2400):
        px = int(rng.integers(0, W))
        py = int(rng.integers(0, H))
        if rng.random() < 0.72:
            d.point((px, py), fill=(18, 16, 20))
    d.rectangle([38, 38, W - 38, H - 38], outline=(58, 52, 54), width=4)
    im.save(os.path.join(TEX, "poster-discipline.png"))
    im.convert("RGB").save(os.path.join(ART, "poster-discipline.jpg"), quality=92)


def make_poster_revolution():
    W, H = 1200, 1600
    im = Image.new("RGB", (W, H), (16, 15, 18))
    rng = np.random.default_rng(9)
    paper = fbm_field(H, W, seed=72, octaves=[(12, 0.4), (36, 0.35), (84, 0.25)])
    noise = rng.normal(0, 4.0, (H, W, 1)).astype(np.float32) + (paper[..., None] - 0.5) * 14.0
    im = Image.fromarray(np.clip(np.asarray(im, np.float32) + noise, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)

    f_big = get_font(FONT_COND, 156)
    f_sig = get_font(FONT_SERIF_ITAL, 78)
    lines = [
        ("“A", (234, 226, 214)),
        ("REVOLUTION", (234, 226, 214)),
        ("IN THOUGHT", (234, 226, 214)),
        ("PRECEDES", (234, 226, 214)),
        ("A REVOLUTION", (234, 226, 214)),
    ]
    x, y = 112, 195
    for txt, col in lines:
        d.text((x, y), txt, font=f_big, fill=col)
        y += 170
    d.text((x, y), "IN ", font=f_big, fill=(234, 226, 214))
    in_w = d.textbbox((0, 0), "IN ", font=f_big)[2]
    d.text((x + in_w, y), "ACTION.", font=f_big, fill=(228, 48, 42))
    y += 235
    d.text((x + 8, y), "— Che Guevara", font=f_sig, fill=(216, 208, 198))
    d.rectangle([38, 38, W - 38, H - 38], outline=(58, 52, 54), width=4)
    im.save(os.path.join(TEX, "poster-revolution.png"))
    im.convert("RGB").save(os.path.join(ART, "poster-revolution.jpg"), quality=92)


def make_redbull():
    W, H = 1024, 512
    im = Image.new("RGB", (W, H), (16, 40, 120))
    d = ImageDraw.Draw(im)
    # Fix center of cylinder UV so TURBO logo faces front (-Y)
    d.rectangle([0, 0, W, H], fill=(12, 38, 124))
    for q in range(4):
        qx0 = q * (W // 4)
        qx1 = (q + 1) * (W // 4)
        if q % 2 == 1:
            d.rectangle([qx0, 0, qx1, H // 2], fill=(218, 224, 232))
            d.rectangle([qx0, H // 2, qx1, H], fill=(12, 38, 124))
        else:
            d.rectangle([qx0, 0, qx1, H // 2], fill=(12, 38, 124))
            d.rectangle([qx0, H // 2, qx1, H], fill=(218, 224, 232))
    # Front-facing logo centered at x = W/2
    d.rounded_rectangle([W // 2 - 205, 42, W // 2 + 205, H - 42], radius=24, fill=(14, 38, 118))
    d.ellipse([W // 2 - 92, 166, W // 2 + 92, 346], fill=(246, 198, 32))
    d.ellipse([W // 2 - 178, 222, W // 2 - 20, 294], fill=(216, 26, 36))
    d.ellipse([W // 2 + 20, 222, W // 2 + 178, 294], fill=(216, 26, 36))
    f_lg = get_font(FONT_BOLD, 74)
    f_sm = get_font(FONT_BOLD, 28)
    d.text((W // 2 - 134, 72), "TURBO", font=f_lg, fill=(242, 62, 54))
    d.text((W // 2 - 122, 362), "ENERGY DRINK", font=f_sm, fill=(235, 240, 248))
    d.text((W // 2 - 110, 404), "250 mL · 3x CAFFEINE", font=get_font(FONT_MONO, 19), fill=(192, 206, 228))
    # Brushed aluminum rim bands
    d.rectangle([0, 0, W, 24], fill=(200, 206, 214))
    d.rectangle([0, H - 24, W, H], fill=(200, 206, 214))

    # Vertical anodized sheen
    arr = np.asarray(im, np.float32)
    xs = np.linspace(0, 2 * math.pi, W)[None, :, None]
    sheen = 1.0 + 0.14 * np.cos(xs * 2.0)
    Image.fromarray(np.clip(arr * sheen, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "redbull-label.png"))

    # Subtle condensation droplets roughness map
    rng = np.random.default_rng(303)
    rough = np.full((H, W), 0.24, dtype=np.float32)
    for _ in range(180):
        cx = int(rng.integers(0, W))
        cy = int(rng.integers(32, H - 32))
        r = int(rng.integers(2, 6))
        yy, xx = np.ogrid[max(0, cy - r):min(H, cy + r + 1), max(0, cx - r):min(W, cx + r + 1)]
        mask = (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r
        rough[max(0, cy - r):min(H, cy + r + 1), max(0, cx - r):min(W, cx + r + 1)][mask] = 0.05
    Image.fromarray((rough * 255).astype(np.uint8), mode="L").save(os.path.join(TEX, "redbull-rough.png"))


def make_moon():
    W, H = 1024, 512
    maria = fbm_field(H, W, seed=33, octaves=[(3, 0.5), (6, 0.3), (14, 0.2)], tile_x=True)
    fine = fbm_field(H, W, seed=44, octaves=[(18, 0.45), (42, 0.35), (96, 0.20)], tile_x=True)
    rng = np.random.default_rng(101)
    crater = np.zeros((H, W), dtype=np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    for i in range(140):
        cx = rng.uniform(0, W)
        cy = rng.uniform(0.06 * H, 0.94 * H)
        r = rng.uniform(5, 42) if i < 28 else rng.uniform(3, 14)
        # Tile horizontally across seam
        dx = np.minimum(np.abs(xx - cx), W - np.abs(xx - cx))
        d = np.sqrt(dx ** 2 + (yy - cy) ** 2)
        inside = np.exp(-(d / (r * 0.72)) ** 2)
        rim = np.exp(-((d - r) / (r * 0.22 + 1.0)) ** 2) * 0.42
        crater += rim - inside * 0.58

    height = np.clip(0.55 + (fine - 0.5) * 0.35 + crater * 0.36, 0.0, 1.0)
    Image.fromarray((height * 255).astype(np.uint8), mode="L").save(os.path.join(TEX, "moon-bump.png"))

    albedo = np.clip(0.42 + maria * 0.46 + fine * 0.14 + crater * 0.24, 0.12, 1.0)
    rgb = np.stack([
        albedo * 255.0,
        albedo * 212.0,
        albedo * 142.0,
    ], axis=-1)
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "moon-map.png"))


def make_book_spines():
    specs = [
        ("CLEAN CODE", "R. MARTIN", (28, 32, 42), (228, 224, 214)),
        ("SYSTEMS DESIGN", "M. KLEPPMANN", (142, 34, 34), (246, 232, 206)),
        ("VISUAL CRAFT", "PIXEL BOON", (226, 220, 208), (34, 32, 38)),
        ("ALGORITHMS", "CORMEN", (32, 62, 102), (236, 228, 212)),
        ("THREE.JS LAB", "UTKARSH T.", (38, 36, 44), (168, 226, 248)),
    ]
    for i, (title, author, bg, fg) in enumerate(specs):
        W, H = 256, 1024
        im = Image.new("RGB", (W, H), bg)
        d = ImageDraw.Draw(im)
        # Linen spine texture
        rng = np.random.default_rng(200 + i)
        noise = rng.normal(0, 4.5, (H, W, 1)).astype(np.float32)
        im = Image.fromarray(np.clip(np.asarray(im, np.float32) + noise, 0, 255).astype(np.uint8))
        d = ImageDraw.Draw(im)
        d.rectangle([0, 72, W, 86], fill=fg)
        d.rectangle([0, H - 108, W, H - 98], fill=fg)
        # Rotate vertical title text onto spine
        txt_im = Image.new("RGBA", (H - 280, W), (0, 0, 0, 0))
        td = ImageDraw.Draw(txt_im)
        ft = get_font(FONT_BOLD, 56)
        fa = get_font(FONT_MONO, 26)
        td.text((28, 72), title, font=ft, fill=(*fg, 255))
        td.text((28, 152), author, font=fa, fill=(*fg, 210))
        im.paste(txt_im.rotate(90, expand=True), (0, 140), txt_im.rotate(90, expand=True))
        im.save(os.path.join(TEX, f"book-spine-{i}.png"))


def make_keyboard():
    W, H = 1536, 576
    im = Image.new("RGB", (W, H), (14, 16, 22))
    d = ImageDraw.Draw(im)
    rows = [
        [("ESC", 1), ("1", 1), ("2", 1), ("3", 1), ("4", 1), ("5", 1), ("6", 1), ("7", 1), ("8", 1), ("9", 1), ("0", 1), ("-", 1), ("=", 1), ("BKSP", 1.8)],
        [("TAB", 1.4), ("Q", 1), ("W", 1), ("E", 1), ("R", 1), ("T", 1), ("Y", 1), ("U", 1), ("I", 1), ("O", 1), ("P", 1), ("[", 1), ("]", 1), ("\\", 1.4)],
        [("CAPS", 1.7), ("A", 1), ("S", 1), ("D", 1), ("F", 1), ("G", 1), ("H", 1), ("J", 1), ("K", 1), ("L", 1), (";", 1), ("'", 1), ("ENTER", 2.1)],
        [("SHIFT", 2.2), ("Z", 1), ("X", 1), ("C", 1), ("V", 1), ("B", 1), ("N", 1), ("M", 1), (",", 1), (".", 1), ("/", 1), ("SHIFT", 2.6)],
        [("CTRL", 1.3), ("WIN", 1.2), ("ALT", 1.3), ("", 5.8), ("ALT", 1.2), ("FN", 1.2), ("←", 1.1), ("↕", 1.1), ("→", 1.1)],
    ]
    f_k = get_font(FONT_MONO, 22)
    y, rh = 34, 88
    for r in rows:
        total = sum(w for _, w in r)
        unit = (W - 92) / total
        x = 46
        for lbl, kw in r:
            ww = kw * unit - 12
            # Subtle cyan switch underglow
            d.rounded_rectangle([x - 3, y - 3, x + ww + 3, y + rh + 3], radius=9, fill=(28, 196, 236))
            d.rounded_rectangle([x + 3, y + 3, x + ww - 3, y + rh - 3], radius=7, fill=(20, 22, 30))
            if lbl:
                d.text((x + 12, y + 12), lbl, font=f_k, fill=(182, 246, 255))
            x += kw * unit
        y += rh + 16
    im.save(os.path.join(TEX, "laptop-keys.png"))


def main():
    wall = make_xp_meadow(1920, 1080)
    make_xp_monitor_preview(wall)
    make_laptop_code_screen()
    make_walnut_wood()
    make_plaster_wall()
    make_speaker_fabric()
    make_topo_deskmat()
    make_poster_discipline()
    make_poster_revolution()
    make_redbull()
    make_moon()
    make_book_spines()
    make_keyboard()
    print("ALL_TEXTURES_DONE")


if __name__ == "__main__":
    main()