"""Generate original cozy dusk bedroom textures, wall art, book spines, wood PBR,
dusk window sky, and CRT preview screen for Utkarsh XP (kayzee-xp aesthetic).
Run: python room/make_art.py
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


def get_font(cands, size):
    for c in cands:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


F_HAND = [r"C:\Windows\Fonts\segoesc.ttf", r"C:\Windows\Fonts\segoepr.ttf", r"C:\Windows\Fonts\georgiai.ttf"]
F_SERIF = [r"C:\Windows\Fonts\georgiab.ttf", r"C:\Windows\Fonts\georgia.ttf", r"C:\Windows\Fonts\times.ttf"]
F_UI = [r"C:\Windows\Fonts\tahomabd.ttf", r"C:\Windows\Fonts\tahoma.ttf", r"C:\Windows\Fonts\arialbd.ttf"]
F_UIR = [r"C:\Windows\Fonts\tahoma.ttf", r"C:\Windows\Fonts\arial.ttf"]
F_MONO = [r"C:\Windows\Fonts\consolab.ttf", r"C:\Windows\Fonts\consola.ttf"]


def fbm(h, w, seed=1, octaves=None, tile_x=False):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), dtype=np.float32)
    if octaves is None:
        octaves = [(4, 0.48), (9, 0.28), (20, 0.16), (44, 0.08)]
    for sc, wt in octaves:
        gh = max(3, int(sc * h / max(w, h) + 2))
        gw = max(3, int(sc * w / max(w, h) + 2))
        g = rng.random((gh, gw), dtype=np.float32)
        if tile_x:
            g[:, -1] = g[:, 0]
        im = Image.fromarray((g * 255).astype(np.uint8), "L").resize((w, h), Image.Resampling.BICUBIC)
        out += (np.asarray(im, np.float32) / 255.0) * wt
    return (out - out.min()) / (out.max() - out.min() + 1e-6)


def make_dusk_sky():
    W, H = 1024, 1024
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ny = yy / H
    nx = xx / W
    # Twilight indigo top -> dusty mauve -> warm amber/peach dusk horizon
    top = np.array([26, 36, 78], np.float32)
    mid = np.array([92, 74, 128], np.float32)
    hor = np.array([240, 146, 86], np.float32)
    t1 = np.clip(ny / 0.56, 0, 1)[..., None]
    t2 = np.clip((ny - 0.56) / 0.44, 0, 1)[..., None]
    sky = np.where(ny[..., None] < 0.56, top + (mid - top) * t1, mid + (hor - mid) * t2)

    # Wispy sunlit dusk clouds
    c = fbm(H, W, seed=40, octaves=[(5, 0.5), (11, 0.3), (24, 0.2)])
    band = np.exp(-((ny - 0.52) / 0.24) ** 2)
    cm = np.clip((c - 0.44) * 3.0 * band, 0, 1)[..., None]
    ccol = np.array([255, 184, 122], np.float32) * (0.65 + 0.35 * (1 - ny[..., None]))
    sky = sky * (1 - cm * 0.72) + ccol * (cm * 0.72)

    # Soft low sun glow on left-horizon
    sd = np.sqrt((nx - 0.32) ** 2 + (ny - 0.80) ** 2)
    sky += np.exp(-sd * sd * 9.0)[..., None] * np.array([110, 74, 38], np.float32)

    # Subtle distant rooftop / tree silhouette along very bottom edge
    sil_h = 0.88 - 0.045 * np.sin(nx * math.pi * 5.0) - 0.03 * (fbm(1, W, seed=9)[0] > 0.55)
    sil_mask = (ny > sil_h).astype(np.float32)[..., None]
    sky = sky * (1 - sil_mask) + np.array([16, 18, 30], np.float32) * sil_mask

    Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "dusk-sky.png"))


def make_oak_wood():
    W, H = 2048, 1024
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    n1 = fbm(H, W, seed=12, octaves=[(3, 0.5), (7, 0.3), (18, 0.2)])
    n2 = fbm(H, W, seed=25, octaves=[(12, 0.45), (30, 0.35), (72, 0.2)])
    rings = np.sin((yy / H * 16.0 + n1 * 3.4 + n2 * 0.4) * math.pi) * 0.5 + 0.5
    rng = np.random.default_rng(14)
    p = rng.random((H, W // 6), dtype=np.float32)
    pores = np.asarray(Image.fromarray((p * 255).astype(np.uint8)).resize((W, H), Image.Resampling.BILINEAR), np.float32) / 255.0
    pm = np.clip((0.30 - pores) * 3.0, 0, 1)
    plank = (yy // (H // 5)).astype(np.int32)
    pb = np.array([-0.03, 0.03, -0.02, 0.02, -0.01], np.float32)[np.clip(plank, 0, 4)]
    seam = np.isin(yy.astype(np.int32) % (H // 5), [0]).astype(np.float32)
    t = np.clip(0.48 + (rings - 0.5) * 0.30 + (n2 - 0.5) * 0.22 + pb - pm * 0.14 - seam * 0.26, 0, 1)[..., None]
    # Warm honey-walnut oak (matches cozy dusk lamp pool!)
    d_c = np.array([72, 44, 24], np.float32)
    m_c = np.array([124, 78, 44], np.float32)
    l_c = np.array([162, 108, 62], np.float32)
    col = np.where(t < 0.55, d_c + (m_c - d_c) * (t / 0.55), m_c + (l_c - m_c) * ((t - 0.55) / 0.45))
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "wood-oak.png"))
    rough = np.clip(0.38 + (1 - t[..., 0]) * 0.20 + pm * 0.22, 0.28, 0.80) * 255
    Image.fromarray(rough.astype(np.uint8), "L").save(os.path.join(TEX, "wood-oak-rough.png"))
    bump = np.clip(0.55 + (rings - 0.5) * 0.20 - pm * 0.38 - seam * 0.55, 0, 1) * 255
    Image.fromarray(bump.astype(np.uint8), "L").save(os.path.join(TEX, "wood-oak-bump.png"))


def make_plaster_wall():
    W, H = 1024, 1024
    f = fbm(H, W, seed=61, octaves=[(4, 0.45), (10, 0.30), (24, 0.15), (56, 0.10)], tile_x=True)
    rng = np.random.default_rng(62)
    v = np.clip(0.5 + (f - 0.5) * 0.45 + rng.normal(0, 0.03, (H, W)).astype(np.float32), 0, 1)
    # Warm muted cream/sage-beige bedroom plaster wall
    rgb = np.stack([168 + v * 26, 152 + v * 22, 134 + v * 20], axis=-1)
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(os.path.join(TEX, "wall-cream.png"))
    Image.fromarray((v * 255).astype(np.uint8), "L").save(os.path.join(TEX, "wall-cream-bump.png"))


def make_poster(filename, bg, border, title_lines, accent, draw_fn, save_art=True):
    W, H = 900, 1200
    im = Image.new("RGB", (W, H), bg)
    rng = np.random.default_rng(hash(filename) % 10000)
    paper = fbm(H, W, seed=abs(hash(filename)) % 999, octaves=[(10, 0.5), (30, 0.35), (72, 0.15)])
    arr = np.asarray(im, np.float32) + rng.normal(0, 4.0, (H, W, 1)).astype(np.float32) + (paper[..., None] - 0.5) * 14.0
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    d.rectangle([42, 42, W - 42, H - 42], outline=border, width=5)
    draw_fn(d, W, H, accent)
    f_t = get_font(F_HAND, 68)
    y = 920
    for ln in title_lines:
        bb = d.textbbox((0, 0), ln, font=f_t)
        d.text(((W - (bb[2] - bb[0])) // 2, y), ln, font=f_t, fill=border)
        y += 82
    im.save(os.path.join(TEX, filename))
    if save_art:
        art_name = os.path.splitext(filename)[0] + ".jpg"
        im.save(os.path.join(ART, art_name), quality=92)


def make_all_wall_art():
    # 1. Warm dusk mountain sun print (Himachal / JUIT nod!)
    def art_mountains(d, W, H, acc):
        d.rectangle([100, 110, W - 100, 860], fill=(242, 206, 168))
        d.ellipse([320, 220, 580, 480], fill=(228, 108, 62))
        d.polygon([(100, 860), (290, 480), (490, 860)], fill=(78, 92, 116))
        d.polygon([(340, 860), (570, 420), (800, 860)], fill=(46, 58, 86))
        d.polygon([(100, 860), (420, 620), (800, 860)], fill=(30, 38, 62))
        d.rectangle([100, 110, W - 100, 860], outline=(42, 34, 28), width=4)

    make_poster("art-mountains.png", (246, 238, 222), (44, 34, 26), ["Solan Dusk", "JUIT Hills"], (228, 108, 62), art_mountains)

    # 2. Vintage camera sketch (@pixel_boon nod!)
    def art_camera(d, W, H, acc):
        d.rectangle([100, 110, W - 100, 860], fill=(236, 240, 234))
        d.rounded_rectangle([190, 320, 710, 660], radius=34, fill=(46, 48, 56), outline=(24, 26, 30), width=6)
        d.rectangle([280, 270, 470, 324], fill=(184, 180, 170), outline=(24, 26, 30), width=5)
        d.rounded_rectangle([540, 285, 650, 322], radius=8, fill=(214, 96, 56))
        d.ellipse([320, 360, 580, 620], fill=(196, 198, 204), outline=(24, 26, 30), width=6)
        d.ellipse([362, 402, 538, 578], fill=(32, 58, 92), outline=(14, 24, 42), width=6)
        d.ellipse([398, 438, 502, 542], fill=(18, 28, 48))
        d.ellipse([416, 456, 448, 488], fill=(192, 226, 255))
        d.ellipse([620, 368, 658, 406], fill=(232, 168, 56))
        d.rectangle([100, 110, W - 100, 860], outline=(42, 38, 34), width=4)

    make_poster("art-camera.png", (244, 238, 224), (36, 36, 40), ["Frame the Light", "@pixel_boon"], (214, 96, 56), art_camera)

    # 3. Cozy "Start Small" typographic postcard
    def art_note(d, W, H, acc):
        d.rectangle([100, 110, W - 100, 860], fill=(248, 234, 192))
        d.ellipse([260, 230, 640, 610], outline=acc, width=10)
        d.ellipse([340, 310, 560, 530], fill=(238, 174, 88))
        f_b = get_font(F_SERIF, 72)
        for i, ln in enumerate(["BUILD", "SHIP", "REPEAT."]):
            bb = d.textbbox((0, 0), ln, font=f_b)
            d.text(((W - (bb[2] - bb[0])) // 2, 620 + i * 74), ln, font=f_b, fill=(48, 36, 24))
        d.rectangle([100, 110, W - 100, 860], outline=(62, 46, 30), width=4)

    make_poster("art-startsmall.png", (248, 242, 228), (58, 44, 30), ["Start Small", "Stay Curious"], (188, 78, 42), art_note)

    # 4. Night sky crescent print
    def art_sky(d, W, H, acc):
        d.rectangle([100, 110, W - 100, 860], fill=(28, 38, 72))
        rng = np.random.default_rng(31)
        for _ in range(95):
            sx, sy = int(rng.integers(120, W - 120)), int(rng.integers(130, 830))
            r = int(rng.integers(2, 6))
            d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(252, 244, 214))
        d.ellipse([330, 260, 570, 500], fill=(252, 226, 152))
        d.ellipse([392, 232, 618, 466], fill=(28, 38, 72))
        d.polygon([(100, 860), (360, 680), (620, 760), (800, 650), (800, 860)], fill=(18, 24, 48))
        d.rectangle([100, 110, W - 100, 860], outline=(238, 226, 198), width=4)

    make_poster("art-sky.png", (242, 234, 218), (34, 40, 62), ["Go Look At", "The Sky"], (252, 226, 152), art_sky)


def make_rug():
    W, H = 1024, 512
    im = Image.new("RGB", (W, H), (146, 68, 50))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(77)
    n = rng.normal(0, 8, (H, W, 1)).astype(np.float32)
    im = Image.fromarray(np.clip(np.asarray(im, np.float32) + n, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    d.rectangle([28, 28, W - 28, H - 28], outline=(228, 206, 168), width=14)
    d.rectangle([58, 58, W - 58, H - 58], outline=(58, 42, 36), width=8)
    for x in range(110, W - 110, 110):
        d.polygon([(x, 256 - 70), (x + 48, 256), (x, 256 + 70), (x - 48, 256)], outline=(238, 216, 178), width=6)
    im.save(os.path.join(TEX, "rug-woven.png"))


def make_book_spines():
    specs = [
        ("CLEAN CODE", "R. MARTIN", (38, 56, 86), (236, 228, 206)),
        ("SYSTEMS", "KLEPPMANN", (148, 48, 38), (248, 236, 214)),
        ("ALGORITHMS", "CORMEN", (46, 78, 54), (238, 232, 216)),
        ("LIGHT & LENS", "PIXEL BOON", (222, 206, 178), (44, 34, 24)),
        ("RETRO OS", "UTKARSH T.", (76, 54, 92), (244, 226, 196)),
    ]
    for i, (t, a, bg, fg) in enumerate(specs):
        W, H = 256, 1024
        im = Image.new("RGB", (W, H), bg)
        d = ImageDraw.Draw(im)
        d.rectangle([0, 74, W, 88], fill=fg)
        d.rectangle([0, H - 104, W, H - 92], fill=fg)
        ti = Image.new("RGBA", (H - 260, W), (0, 0, 0, 0))
        td = ImageDraw.Draw(ti)
        td.text((28, 70), t, font=get_font(F_UI, 56), fill=(*fg, 255))
        td.text((28, 150), a, font=get_font(F_MONO, 26), fill=(*fg, 215))
        rot = ti.rotate(90, expand=True)
        im.paste(rot, (0, 130), rot)
        im.save(os.path.join(TEX, f"book-{i}.png"))


def make_crt_xp_screen():
    """Original sunny green-hill desktop texture for the chunky CRT monitor."""
    W, H = 1024, 768
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx, ny = xx / W, yy / H
    sky = np.where(
        ny[..., None] < 0.56,
        np.array([24, 96, 208], np.float32) + (np.array([154, 212, 250], np.float32) - np.array([24, 96, 208], np.float32)) * np.clip(ny[..., None] / 0.56, 0, 1),
        np.array([60, 148, 42], np.float32),
    )
    cn = fbm(H, W, seed=108, octaves=[(4, 0.5), (9, 0.3), (18, 0.2)])
    cb = np.exp(-((ny - 0.28) / 0.18) ** 2)
    cm = np.clip((cn - 0.42) * 3.0 * cb, 0, 1)[..., None]
    sky = sky * (1 - cm * 0.85) + np.array([252, 252, 248], np.float32) * (cm * 0.85)
    hill1 = 0.58 + 0.06 * np.sin(nx * math.pi * 1.4 - 0.4)
    h1m = np.clip((ny - hill1) * 180, 0, 1)[..., None]
    g1 = np.array([58, 142, 34], np.float32) + (fbm(H, W, seed=77)[..., None] - 0.5) * 44
    img = sky * (1 - h1m) + g1 * h1m
    hill2 = 0.72 - 0.12 * np.sin(nx * math.pi * 0.9 - 0.3)
    h2m = np.clip((ny - hill2) * 180, 0, 1)[..., None]
    g2 = np.array([92, 182, 42], np.float32) + (fbm(H, W, seed=78)[..., None] - 0.5) * 48
    img = img * (1 - h2m) + g2 * h2m

    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert("RGBA")
    d = ImageDraw.Draw(im)
    # Taskbar
    th = 42
    d.rectangle([0, H - th, W, H], fill=(36, 94, 219, 255))
    d.rectangle([0, H - th, 118, H], fill=(58, 158, 52, 255))
    d.text((34, H - th + 8), "start", font=get_font(F_UI, 24), fill=(255, 255, 255, 255))
    d.rectangle([W - 108, H - th, W, H], fill=(16, 134, 232, 255))
    d.text((W - 92, H - th + 12), "18:42", font=get_font(F_UIR, 18), fill=(255, 255, 255, 255))
    # Tiny Luna welcome window
    d.rounded_rectangle([260, 210, 764, 490], radius=8, fill=(236, 233, 216, 255), outline=(0, 84, 227, 255), width=4)
    d.rectangle([264, 214, 760, 248], fill=(0, 84, 227, 255))
    d.text((280, 221), "Utkarsh XP — codebyutkarsh.in", font=get_font(F_UI, 17), fill=(255, 255, 255, 255))
    d.rectangle([284, 268, 740, 466], fill=(255, 255, 255, 255), outline=(140, 154, 178, 255), width=2)
    d.text((322, 312), "Utkarsh Tiwari", font=get_font(F_UI, 34), fill=(0, 56, 168, 255))
    d.text((322, 358), "Click monitor to enter desktop", font=get_font(F_UIR, 20), fill=(72, 82, 98, 255))
    d.rounded_rectangle([322, 402, 520, 440], radius=5, fill=(60, 155, 53, 255))
    d.text((352, 411), "Enter XP »", font=get_font(F_UI, 18), fill=(255, 255, 255, 255))
    im.convert("RGB").save(os.path.join(TEX, "crt-xp.png"))


def make_boombox_face():
    W, H = 1024, 384
    im = Image.new("RGB", (W, H), (44, 44, 48))
    d = ImageDraw.Draw(im)
    # Left & right circular perforated speaker grilles
    for cx in (180, W - 180):
        d.ellipse([cx - 140, 52, cx + 140, 332], fill=(26, 26, 30), outline=(168, 170, 178), width=8)
        for yy in range(72, 312, 16):
            for xx in range(cx - 122, cx + 122, 16):
                if (xx - cx) ** 2 + (yy - 192) ** 2 < 120 ** 2:
                    d.ellipse([xx - 3, yy - 3, xx + 3, yy + 3], fill=(10, 10, 12))
    # Glowing amber FM tuning dial
    d.rounded_rectangle([346, 68, 678, 134], radius=6, fill=(28, 22, 16), outline=(170, 172, 180), width=4)
    d.rectangle([360, 82, 664, 120], fill=(238, 148, 42))
    for i in range(11):
        lx = 374 + i * 28
        d.line([(lx, 88), (lx, 114 if i % 2 == 0 else 104)], fill=(42, 24, 8), width=3)
    d.line([(508, 76), (508, 126)], fill=(214, 34, 28), width=5)
    # Cassette deck window
    d.rounded_rectangle([380, 164, 644, 318], radius=8, fill=(24, 24, 28), outline=(146, 148, 156), width=5)
    d.rectangle([422, 206, 602, 272], fill=(42, 46, 54), outline=(92, 96, 104), width=3)
    for sx in (466, 558):
        d.ellipse([sx - 20, 219, sx + 20, 259], fill=(228, 224, 214))
        d.ellipse([sx - 8, 231, sx + 8, 247], fill=(28, 28, 32))
    im.save(os.path.join(TEX, "boombox.png"))


def make_retro_keys():
    W, H = 1024, 340
    im = Image.new("RGB", (W, H), (212, 204, 182))
    d = ImageDraw.Draw(im)
    rows = [
        [1]*13 + [1.8],
        [1.4] + [1]*12 + [1.4],
        [1.7] + [1]*11 + [2.0],
        [2.2] + [1]*10 + [2.4],
        [1.4, 1.2, 1.4, 5.4, 1.4, 1.4, 1.4],
    ]
    y, rh = 20, 52
    for r in rows:
        u = (W - 40) / sum(r)
        x = 20
        for kw in r:
            ww = kw * u - 6
            col = (182, 174, 154) if kw > 1.3 else (228, 222, 204)
            d.rounded_rectangle([x, y, x + ww, y + rh], radius=6, fill=col, outline=(120, 114, 98), width=2)
            x += kw * u
        y += rh + 10
    im.save(os.path.join(TEX, "retro-keys.png"))


def main():
    make_dusk_sky()
    make_oak_wood()
    make_plaster_wall()
    make_all_wall_art()
    make_rug()
    make_book_spines()
    make_crt_xp_screen()
    make_boombox_face()
    make_retro_keys()
    print("COZY_ART_DONE")


if __name__ == "__main__":
    main()
