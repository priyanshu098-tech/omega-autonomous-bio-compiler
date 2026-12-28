"""Generative background / art assets for the OMEGA-4 deck (Pillow)."""
from __future__ import annotations

import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")


def _lerp(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))


def slide_background(w=2560, h=1440, seed=7, variant="base"):
    """Obsidian base + emerald/cyan blooms + fine grid + scanlines + vignette."""
    import numpy as np

    yy = np.linspace(0, 1, h)[:, None]
    top = np.array([7, 27, 24], dtype=float)
    bottom = np.array([3, 10, 14], dtype=float)
    t = np.clip(yy, 0, 1) ** 0.85
    grad = top[None, None, :] * (1 - t[:, :, None]) + bottom[None, None, :] * t[:, :, None]
    img = np.repeat(grad, w, axis=1)

    blooms = [
        (0.90, 0.04, 0.30, (0, 255, 160), 0.40),
        (0.04, 0.97, 0.34, (0, 190, 255), 0.26),
        (0.40, 0.50, 0.55, (0, 105, 80), 0.16),
        (0.74, 0.94, 0.28, (0, 255, 200), 0.16),
    ]
    if variant == "halt":
        blooms = [
            (0.90, 0.05, 0.30, (255, 42, 85), 0.34),
            (0.08, 0.95, 0.36, (0, 200, 190), 0.22),
            (0.45, 0.50, 0.55, (90, 0, 30), 0.25),
        ]
    X, Y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
    add = np.zeros_like(img)
    for cx, cy, rad, col, amp in blooms:
        d = np.sqrt(((X - cx) * 1.0) ** 2 + ((Y - cy) * (h / w)) ** 2)
        fall = np.clip(1 - d / rad, 0, 1) ** 3.0 * amp
        add += fall[:, :, None] * np.array(col, dtype=float)[None, None, :]
    img = 1 - (1 - img / 255.0) * (1 - np.clip(add / 255.0, 0, 1))  # screen blend
    img = np.clip(img * 255, 0, 255)
    out = Image.fromarray(img.astype(np.uint8), "RGB")

    d = ImageDraw.Draw(out, "RGBA")
    step = int(h / 26)
    for gx in range(0, w + step, step):
        strong = (gx // step) % 4 == 0
        d.line([(gx, 0), (gx, h)], fill=(0, 255, 170, 30 if strong else 13), width=1)
    for gy in range(0, h + step, step):
        strong = (gy // step) % 4 == 0
        d.line([(0, gy), (w, gy)], fill=(0, 255, 170, 30 if strong else 13), width=1)

    rnd = random.Random(seed)
    for _ in range(260):
        x, y = rnd.randrange(w), rnd.randrange(h)
        a = rnd.randint(14, 80)
        if rnd.random() > 0.8:
            d.line([(x, y), (x + rnd.randint(4, 18), y)], fill=(120, 255, 210, a), width=1)
        else:
            d.point((x, y), fill=(120, 255, 210, a))

    for y in range(0, h, 3):
        d.line([(0, y), (w, y)], fill=(0, 0, 0, 22), width=1)

    vig = Image.new("L", (w, h), 0)
    ImageDraw.Draw(vig).ellipse([-int(w * 0.28), -int(h * 0.38), int(w * 1.28), int(h * 1.38)], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(240))
    dark = Image.new("RGB", (w, h), (1, 7, 9))
    return Image.composite(out, dark, vig)


def corner_brackets(draw, box, color, inset=0.0, size=14, width=2):
    x0, y0, x1, y1 = box
    for (ax, ay, dx, dy) in [(x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)]:
        draw.line([(ax, ay), (ax + dx * size, ay)], fill=color, width=width)
        draw.line([(ax, ay), (ax, ay + dy * size)], fill=color, width=width)


def globe(w=1200, h=1200, color=(0, 212, 255), node_color=(0, 255, 140)):
    """Clean cyan wireframe bio-sphere with a glowing molecular network inside."""
    S = 3
    W, H = w * S, h * S
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = W / 2, H / 2
    R = W * 0.36

    # latitude rings (flattened ellipses) – foreshortened look
    for i in range(1, 8):
        frac = i / 8.0
        ry = R * abs(math.cos(math.pi * frac))
        yoff = -R * math.cos(math.pi * frac) * 0.0
        alpha = int(90 + 60 * math.sin(math.pi * frac))
        d.ellipse([cx - R, cy - ry, cx + R, cy + ry], outline=color + (alpha,), width=S)
        # horizon-gap: erase nothing, keep simple
    # longitude ellipse arcs
    for i in range(0, 10):
        theta = math.pi * i / 10
        rx = abs(R * math.cos(theta))
        alpha = 230 if i in (0, 5) else int(70 + 90 * abs(math.cos(theta)))
        d.ellipse([cx - rx, cy - R, cx + rx, cy + R], outline=color + (alpha,), width=S)
    # rim
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=(190, 255, 245, 235), width=2 * S)

    # molecular network inside the sphere
    nodes = []
    rnd = random.Random(5)
    anchors = [(-0.55, -0.28), (0.10, -0.52), (0.52, -0.10), (0.34, 0.42), (-0.28, 0.44), (-0.62, 0.10), (0.0, 0.02)]
    for (ax, ay) in anchors:
        nodes.append((cx + ax * R, cy + ay * R))
    edges = [(0, 6), (6, 1), (1, 2), (2, 6), (6, 3), (3, 4), (4, 6), (6, 5), (5, 0), (2, 3), (4, 5)]
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for a, b in edges:
        gd.line([nodes[a], nodes[b]], fill=node_color + (200,), width=4 * S)
    for (x, y) in nodes:
        gd.ellipse([x - 13 * S, y - 13 * S, x + 13 * S, y + 13 * S], fill=node_color + (170,))
    glow = glow.filter(ImageFilter.GaussianBlur(9 * S))
    img.alpha_composite(glow)

    for a, b in edges:
        d.line([nodes[a], nodes[b]], fill=(90, 255, 190, 255), width=max(2, int(2.0 * S)))
    for i, (x, y) in enumerate(nodes):
        r = 7.5 * S if i == 6 else 5.5 * S
        d.ellipse([x - r, y - r, x + r, y + r], fill=(190, 255, 225, 255), outline=(0, 90, 60, 255), width=S)

    # outer faint orbit rings
    for rr, a0, a1, col in [(1.16, 205, 335, color), (1.24, 15, 130, node_color)]:
        d.arc([cx - R * rr, cy - R * rr * 0.30, cx + R * rr, cy + R * rr * 0.30], a0, a1,
              fill=col + (110,), width=2 * S)

    return img.resize((w, h), Image.LANCZOS)


def qr_png(data: str, path: str, box=10, border=2):
    import qrcode
    q = qrcode.QRCode(box_size=box, border=border, error_correction=qrcode.constants.ERROR_CORRECT_M)
    q.add_data(data)
    q.make(fit=True)
    img = q.make_image(fill_color="#00ff88", back_color="#04140f").convert("RGBA")
    img.save(path)
    return path


if __name__ == "__main__":
    os.makedirs(ASSETS, exist_ok=True)
    slide_background().save(os.path.join(ASSETS, "bg_base.png"))
    slide_background(variant="halt", seed=9).save(os.path.join(ASSETS, "bg_halt.png"))
    globe().save(os.path.join(ASSETS, "globe.png"))
    qr_png("https://github.com/priyanshu098-tech/omega-autonomous-bio-compiler",
           os.path.join(ASSETS, "qr_github.png"))
    print("assets written")
