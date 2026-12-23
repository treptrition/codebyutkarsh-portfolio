"""Generate crisp procedural textures for Utkarsh Tiwari's 3D desk setup.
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
    r"C:\Windows\Fonts\bahnschrift.ttf",
    r"C:\Windows\Fonts\impact.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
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


def fbm_field(h, w, seed=42):
    """Smooth multi-octave height field using upsampled random grids."""
    rng = np.random.default_rng(seed)
    field = np.zeros((h, w), dtype=np.float32)
    for scale, weight in [(4, 0.45), (8, 0.28), (15, 0.16), (28, 0.08), (48, 0.03)]:
        gh = max(3, int(scale * h / max(w, h) + 2))
        gw = max(3, int(scale * w / max(w, h) + 2))
        grid = rng.random((gh, gw), dtype=np.float32)
        im = Image.fromarray((grid * 255).astype(np.uint8), mode="L")
        up = np.asarray(im.resize((w, h), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0
        field += up * weight
    field = (field - field.min()) / (field.max() - field.min() + 1e-6)
    return field


def make_topo(w, h, levels, bg_rgb, line_rgb, accent_rgb=None, seed=11, glow=False):
    field = fbm_field(h, w, seed=seed)
    # Periodic cosine contour bands for crisp anti-aliased lines
    phase = field * levels
    dist = np.abs(phase - np.round(phase))
    # Anti-aliased line width calibrated using gradient magnitude
    gy, gx = np.gradient(phase)
    gmag = np.sqrt(gx * gx + gy * gy) + 1e-4
    px_dist = dist / gmag
    line_mask = np.clip(1.0 - (px_dist - 0.65) / 0.95, 0.0, 1.0)
    # Make every 4th contour slightly brighter/thicker
    major = (np.abs(np.round(phase) % 4) < 0.1).astype(np.float32)
    major_mask = np.clip(1.0 - (px_dist - 1.15) / 1.1, 0.0, 1.0) * major

    img = np.zeros((h, w, 3), dtype=np.float32)
    bg = np.array(bg_rgb, dtype=np.float32)
    ln = np.array(line_rgb, dtype=np.float32)
    ac = np.array(accent_rgb if accent_rgb else line_rgb, dtype=np.float32)

    img[:] = bg
    w_line = np.clip(line_mask * 0.85, 0.0, 1.0)[..., None]
    w_maj = np.clip(major_mask, 0.0, 1.0)[..., None]
    img = img * (1.0 - w_line) + ln * w_line
    img = img * (1.0 - w_maj) + ac * w_maj

    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), mode="RGB")
    if glow:
        bloom = out.filter(ImageFilter.GaussianBlur(radius=4))
        arr = np.clip(np.asarray(out, np.float32) + np.asarray(bloom, np.float32) * 0.28, 0, 255)
        out = Image.fromarray(arr.astype(np.uint8), mode="RGB")
    return out


def make_poster_discipline():
    W, H = 900, 1200
    im = Image.new("RGB", (W, H), (14, 13, 16))
    d = ImageDraw.Draw(im)
    # Subtle grunge border / vignette
    rng = np.random.default_rng(7)
    noise = (rng.normal(0, 5, (H, W, 1))).astype(np.float32)
    arr = np.clip(np.asarray(im, np.float32) + noise, 0, 255).astype(np.uint8)
    im = Image.fromarray(arr)
    d = ImageDraw.Draw(im)

    font = get_font(FONT_COND, 168)
    words = ["DISCIPLINE", "CREATES", "FREEDOM"]
    y = 265
    for idx, w in enumerate(words):
        bbox = d.textbbox((0, 0), w, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        color = (232, 224, 212) if idx != 1 else (238, 122, 68)
        d.text(((W - tw) // 2, y), w, font=font, fill=color)
        y += th + 54

    # Slight distressed print specks
    for _ in range(1600):
        px = int(rng.integers(0, W))
        py = int(rng.integers(0, H))
        if rng.random() < 0.72:
            d.point((px, py), fill=(18, 16, 20))
    d.rectangle([28, 28, W - 28, H - 28], outline=(48, 44, 48), width=3)
    im.save(os.path.join(TEX, "poster-discipline.png"))
    im.convert("RGB").save(os.path.join(ART, "poster-discipline.jpg"), quality=90)


def make_poster_revolution():
    W, H = 900, 1200
    im = Image.new("RGB", (W, H), (14, 13, 16))
    rng = np.random.default_rng(9)
    noise = (rng.normal(0, 4.5, (H, W, 1))).astype(np.float32)
    im = Image.fromarray(np.clip(np.asarray(im, np.float32) + noise, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)

    f_big = get_font(FONT_COND, 118)
    f_sig = get_font(FONT_SERIF_ITAL, 60)
    lines = [
        ("“A", (232, 224, 212)),
        ("REVOLUTION", (232, 224, 212)),
        ("IN THOUGHT", (232, 224, 212)),
        ("PRECEDES", (232, 224, 212)),
        ("A REVOLUTION", (232, 224, 212)),
    ]
    x = 86
    y = 148
    for txt, col in lines:
        d.text((x, y), txt, font=f_big, fill=col)
        y += 128

    d.text((x, y), "IN ", font=f_big, fill=(232, 224, 212))
    in_w = d.textbbox((0, 0), "IN ", font=f_big)[2]
    d.text((x + in_w, y), "ACTION.", font=f_big, fill=(224, 48, 42))
    y += 178
    d.text((x + 6, y), "— Che Guevara", font=f_sig, fill=(214, 206, 196))
    d.rectangle([28, 28, W - 28, H - 28], outline=(48, 44, 48), width=3)
    im.save(os.path.join(TEX, "poster-revolution.png"))
    im.convert("RGB").save(os.path.join(ART, "poster-revolution.jpg"), quality=90)


def make_redbull():
    W, H = 512, 512
    im = Image.new("RGB", (W, H), (18, 42, 112))
    d = ImageDraw.Draw(im)
    # Iconic silver / blue diagonal quadrants
    d.polygon([(0, 0), (W // 2, 0), (W // 2, H), (0, H)], fill=(214, 220, 228))
    d.polygon([(0, 0), (W // 2, 0), (W // 2, H // 2), (0, H // 2)], fill=(14, 38, 118))
    d.polygon([(W // 2, H // 2), (W, H // 2), (W, H), (W // 2, H)], fill=(214, 220, 228))
    # Sun + energy accent bands
    d.ellipse([W // 2 - 78, 175, W // 2 + 78, 331], fill=(244, 196, 36))
    d.rectangle([0, 0, W, 38], fill=(190, 198, 210))
    d.rectangle([0, H - 38, W, H], fill=(190, 198, 210))
    # Red bars
    d.ellipse([W // 2 - 140, 232, W // 2 - 18, 290], fill=(208, 28, 38))
    d.ellipse([W // 2 + 18, 232, W // 2 + 140, 290], fill=(208, 28, 38))
    f = get_font(FONT_BOLD, 48)
    f2 = get_font(FONT_BOLD, 22)
    d.text((W // 2 - 96, 98), "TURBO", font=f, fill=(214, 30, 42))
    d.text((W // 2 - 92, 355), "ENERGY DRINK", font=f2, fill=(14, 36, 110))
    # Subtle metallic vertical sheen
    arr = np.asarray(im, np.float32)
    xs = np.linspace(0, 2 * math.pi, W)[None, :, None]
    sheen = 1.0 + 0.14 * np.cos(xs * 2.0)
    im = Image.fromarray(np.clip(arr * sheen, 0, 255).astype(np.uint8))
    im.save(os.path.join(TEX, "redbull-label.png"))


def make_moon():
    W, H = 512, 256
    base = fbm_field(H, W, seed=33)
    rng = np.random.default_rng(101)
    crater = np.zeros((H, W), dtype=np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    for _ in range(55):
        cx = rng.uniform(0, W)
        cy = rng.uniform(0.08 * H, 0.92 * H)
        r = rng.uniform(6, 28)
        d2 = (xx - cx) ** 2 + (yy - cy) ** 2
        inside = np.exp(-d2 / (r * r * 0.65))
        rim = np.exp(-((np.sqrt(d2) - r) ** 2) / (r * 0.45 + 1.0)) * 0.35
        crater += rim - inside * 0.45
    val = np.clip(0.55 + base * 0.55 + crater * 0.32, 0.12, 1.0)
    rgb = np.stack([
        val * 255.0,
        val * 198.0,
        val * 116.0,
    ], axis=-1)
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "moon-map.png"))


def make_keyboard():
    W, H = 1024, 384
    im = Image.new("RGB", (W, H), (14, 15, 20))
    d = ImageDraw.Draw(im)
    # Cyan backlit keycaps grid
    rows = [
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.8],
        [1.4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.4],
        [1.7, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.1],
        [2.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.6],
        [1.3, 1.2, 1.3, 5.8, 1.2, 1.2, 1.4, 1.4],
    ]
    y = 26
    rh = 58
    for r in rows:
        total = sum(r)
        unit = (W - 60) / total
        x = 30
        for kw in r:
            ww = kw * unit - 8
            # Cyan underglow bleed
            d.rounded_rectangle([x - 2, y - 2, x + ww + 2, y + rh + 2], radius=6, fill=(24, 188, 224))
            d.rounded_rectangle([x + 2, y + 2, x + ww - 2, y + rh - 2], radius=5, fill=(22, 24, 32))
            # Subtle key legend glow
            cx = x + ww * 0.5
            cy = y + rh * 0.45
            d.rectangle([cx - min(8, ww * 0.16), cy - 3, cx + min(8, ww * 0.16), cy + 3], fill=(175, 242, 255))
            x += kw * unit
        y += rh + 12
    im.save(os.path.join(TEX, "laptop-keys.png"))


def main():
    # Monitor & laptop topographic wallpapers (cream-white crisp contours on jet black)
    topo_mon = make_topo(1600, 900, levels=13, bg_rgb=(6, 7, 10), line_rgb=(225, 222, 214), accent_rgb=(255, 248, 232), seed=19, glow=True)
    topo_mon.save(os.path.join(TEX, "wallpaper-topo.png"))
    topo_mon.convert("RGB").save(os.path.join(HERE, "..", "site", "room", "desktop.jpg"), quality=90)

    # Laptop slightly offset contour field
    topo_lap = make_topo(1280, 768, levels=12, bg_rgb=(6, 7, 10), line_rgb=(220, 218, 210), accent_rgb=(252, 242, 220), seed=41, glow=True)
    topo_lap.save(os.path.join(TEX, "wallpaper-topo-laptop.png"))

    # Desk mat: dark obsidian with warm gold/copper topographic lines
    mat_img = make_topo(1800, 900, levels=10, bg_rgb=(12, 11, 14), line_rgb=(196, 154, 102), accent_rgb=(226, 184, 128), seed=7, glow=False)
    d = ImageDraw.Draw(mat_img)
    d.rounded_rectangle([14, 14, 1786, 886], radius=24, outline=(52, 42, 34), width=8)
    # Subtle brand mark bottom-left corner
    f_b = get_font(FONT_MONO, 30)
    d.ellipse([86, 796, 122, 832], outline=(220, 56, 48), width=4)
    d.text((134, 796), "CODEBYUTKARSH", font=f_b, fill=(214, 78, 56))
    mat_img.save(os.path.join(TEX, "deskmat-topo.png"))

    # Posters
    make_poster_discipline()
    make_poster_revolution()

    # Props
    make_redbull()
    make_moon()
    make_keyboard()
    print("TEXTURES_DONE")


if __name__ == "__main__":
    main()
