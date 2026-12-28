"""OMEGA-4 deck theme: palette, typography, and a dual-backend canvas.

One geometry, two renderers:
  * PillowCanvas  -> high-res PNG proof (what you see and iterate on)
  * PptxCanvas    -> native PowerPoint shapes/text (the deliverable)

All coordinates are inches on a 13.333 x 7.5 in slide.
"""
from __future__ import annotations

import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

# ----------------------------------------------------------------- geometry
SLIDE_W = 13.3333
SLIDE_H = 7.5
PPI = 156  # proof resolution

# ----------------------------------------------------------------- palette
OBSIDIAN = "#051016"
DEEP = "#03140d"
VOID = "#010604"
NEON = "#00ff88"
MINT = "#00ffcc"
CYAN = "#00d4ff"
LIME = "#a3ff12"
AMBER = "#ffb300"
ROSE = "#ff2a55"
WHITE = "#ffffff"
INK = "#eafff6"
DIM = "#7fd4b4"
DIM2 = "#4f9c83"

def rgba(hexstr: str, a: float) -> tuple[int, int, int, int]:
    h = hexstr.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), max(0, min(255, int(round(a * 255)))))

# ----------------------------------------------------------------- type
FONT_FILES = {
    ("sans", False): "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ("sans", True): "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ("mono", False): "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    ("mono", True): "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
}
PPT_FONTS = {
    ("sans", False): "Arial",
    ("sans", True): "Arial",
    ("mono", False): "Consolas",
    ("mono", True): "Consolas",
}

_font_cache: dict = {}

def _pil_font(family: str, size_px: int, bold: bool) -> ImageFont.FreeTypeFont:
    key = (family, size_px, bold)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(FONT_FILES[(family, bold)], size_px)
    return _font_cache[key]


def measure(text: str, family="mono", size_pt=10.0, bold=False, tracking_pt=0.0, ppi=PPI) -> float:
    """Width in inches of a single line."""
    px = max(1, int(round(size_pt * ppi / 72.0)))
    f = _pil_font(family, px, bold)
    w = f.getlength(text)
    if tracking_pt:
        w += tracking_pt * max(0, len(text) - 1) * ppi / 72.0
    return w / ppi


def wrap(text: str, family, size_pt, bold, width_in, tracking_pt=0.0, ppi=PPI) -> list[str]:
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if measure(trial, family, size_pt, bold, tracking_pt, ppi) <= width_in or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


# ----------------------------------------------------------------- base canvas
class Canvas:
    """Shared interface. Coordinates in inches."""

    def bg(self, image_path): ...
    def rect(self, x, y, w, h, fill=None, line=None, lw=1.0, radius=0.0):
        ...
    def line(self, x1, y1, x2, y2, color, lw=1.0, dash=None): ...
    def text(self, x, y, s, size=10, family="mono", bold=False, color=INK,
             tracking=0.0, align="l", width=None, alpha=1.0): ...
    def image(self, path, x, y, w=None, h=None, radius=0.0): ...
    def polygon(self, pts, fill=None, line=None, lw=1.0): ...


class PillowCanvas(Canvas):
    """Alpha-correct proof renderer (RGB canvas + PIL RGBA blending mode)."""

    def __init__(self, ppi=PPI, supersample=2, bg_color=OBSIDIAN):
        self.ppi = ppi
        self.ss = supersample
        self.W = int(round(SLIDE_W * ppi * supersample))
        self.H = int(round(SLIDE_H * ppi * supersample))
        c = bg_color if isinstance(bg_color, tuple) else rgba(bg_color, 1)
        self.img = Image.new("RGB", (self.W, self.H), c[:3])
        self.d = ImageDraw.Draw(self.img, "RGBA")

    # -- helpers -----------------------------------------------------------
    def _p(self, v):
        return v * self.ppi * self.ss

    def _pts(self, pts):
        return [(p[0] * self.ppi * self.ss, p[1] * self.ppi * self.ss) for p in pts]

    def bg(self, image_path):
        base = Image.open(image_path).convert("RGB").resize((self.W, self.H), Image.LANCZOS)
        self.img.paste(base, (0, 0))
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def rect(self, x, y, w, h, fill=None, line=None, lw=1.0, radius=0.0):
        box = [self._p(x), self._p(y), self._p(x + w), self._p(y + h)]
        r = self._p(radius)
        if fill:
            self.d.rounded_rectangle(box, radius=r, fill=fill)
        if line:
            self.d.rounded_rectangle(box, radius=r, outline=line, width=max(1, int(round(lw * self.ss))))

    def line(self, x1, y1, x2, y2, color, lw=1.0, dash=None):
        p1 = (self._p(x1), self._p(y1))
        p2 = (self._p(x2), self._p(y2))
        wpx = max(1, int(round(lw * self.ss)))
        if not dash:
            self.d.line([p1, p2], fill=color, width=wpx)
            return
        import math
        dx, dy = p2[0] - p1[0], p2[1] - p1[1]
        dist = math.hypot(dx, dy) or 1
        n = max(1, int(dist / (dash * self.ss * 2)))
        for i in range(n):
            t0 = i * 2 * dash * self.ss / dist
            t1 = t0 + dash * self.ss / dist
            self.d.line([(p1[0] + dx * t0, p1[1] + dy * t0), (p1[0] + dx * min(t1, 1), p1[1] + dy * min(t1, 1))],
                        fill=color, width=wpx)

    def polygon(self, pts, fill=None, line=None, lw=1.0):
        P = self._pts(pts)
        if fill:
            self.d.polygon(P, fill=fill)
        if line:
            self.d.line(P + [P[0]], fill=line, width=max(1, int(round(lw * self.ss))), joint="curve")

    def text(self, x, y, s, size=10, family="mono", bold=False, color=INK,
             tracking=0.0, align="l", width=None, alpha=1.0):
        if not s:
            return
        px = max(1, int(round(size * self.ppi * self.ss / 72.0)))
        f = _pil_font(family, px, bold)
        col = color if len(color) == 4 else rgba(color, alpha)
        if alpha < 1.0 and len(color) == 4:
            col = (color[0], color[1], color[2], int(round(color[3] * alpha)))
        if not tracking:
            wpx = f.getlength(s)
            tx = self._p(x)
            if align == "c" and width:
                tx += (self._p(width) - wpx) / 2
            elif align == "r" and width:
                tx += self._p(width) - wpx
            self.d.text((tx, self._p(y)), s, font=f, fill=col, anchor="lt")
            return
        gaps = tracking * self.ppi * self.ss / 72.0
        total = f.getlength(s) + gaps * max(0, len(s) - 1)
        tx = self._p(x)
        if align == "c" and width:
            tx += (self._p(width) - total) / 2
        elif align == "r" and width:
            tx += self._p(width) - total
        for ch in s:
            self.d.text((tx, self._p(y)), ch, font=f, fill=col, anchor="lt")
            tx += f.getlength(ch) + gaps

    def image(self, path, x, y, w=None, h=None, radius=0.0):
        im = Image.open(path).convert("RGBA")
        tw = int(self._p(w)) if w else None
        th = int(self._p(h)) if h else None
        if tw and th:
            im = im.resize((tw, th), Image.LANCZOS)
        if radius:
            mask = Image.new("L", im.size, 0)
            ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1],
                                                   radius=int(self._p(radius)), fill=255)
            im.putalpha(mask)
        base = self.img.convert("RGBA")
        base.alpha_composite(im, (int(self._p(x)), int(self._p(y))))
        self.img = base.convert("RGB")
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def save(self, path, size=None):
        out = self.img
        if size:
            out = out.resize(size, Image.LANCZOS)
        else:
            out = out.resize((int(SLIDE_W * self.ppi), int(SLIDE_H * self.ppi)), Image.LANCZOS)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        out.save(path, quality=95)


class PptxCanvas(Canvas):
    """Native shapes + text. Fonts fall back to Arial / Consolas."""

    def __init__(self, slide, prs, img_dir):
        self.slide = slide
        self.prs = prs
        self.img_dir = img_dir
        self._n = 0
        from pptx.util import Inches
        self.Inches = Inches

    def bg(self, image_path):
        self.image(image_path, 0, 0, SLIDE_W, SLIDE_H)

    def rect(self, x, y, w, h, fill=None, line=None, lw=1.0, radius=0.0):
        from pptx.enum.shapes import MSO_SHAPE
        from pptx.util import Inches, Pt
        shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius > 0 else MSO_SHAPE.RECTANGLE
        sh = self.slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
        if radius > 0:
            try:
                sh.adjustments[0] = min(0.5, radius / min(w, h))
            except Exception:
                pass
        sh.shadow.inherit = False
        if fill is None:
            sh.fill.background()
        else:
            sh.fill.solid()
            sh.fill.fore_color.rgb = _rgb(fill)
            if len(fill) == 4:
                _set_alpha(sh.fill.fore_color, fill[3] / 255)
        if line is None:
            sh.line.fill.background()
        else:
            sh.line.color.rgb = _rgb(line)
            sh.line.width = Pt(lw)
            if len(line) == 4:
                _set_alpha(sh.line.color, line[3] / 255)
        sh.text_frame.word_wrap = False
        return sh

    def line(self, x1, y1, x2, y2, color, lw=1.0, dash=None):
        from pptx.util import Inches, Pt
        from pptx.enum.shapes import MSO_CONNECTOR
        from pptx.enum.dml import MSO_LINE_DASH_STYLE
        cn = self.slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
        cn.line.color.rgb = _rgb(color)
        cn.line.width = Pt(lw)
        if len(color) == 4:
            _set_alpha(cn.line.color, color[3] / 255)
        if dash:
            cn.line.dash_style = MSO_LINE_DASH_STYLE.DASH
        return cn

    def polygon(self, pts, fill=None, line=None, lw=1.0):
        from pptx.util import Inches, Pt
        fb = self.slide.shapes.build_freeform(Inches(pts[0][0]), Inches(pts[0][1]))
        fb.add_line_segments([(Inches(px), Inches(py)) for px, py in pts[1:]], close=True)
        sh = fb.convert_to_shape()
        sh.shadow.inherit = False
        if fill is None:
            sh.fill.background()
        else:
            sh.fill.solid()
            sh.fill.fore_color.rgb = _rgb(fill)
            if len(fill) == 4:
                _set_alpha(sh.fill.fore_color, fill[3] / 255)
        if line is None:
            sh.line.fill.background()
        else:
            sh.line.color.rgb = _rgb(line)
            sh.line.width = Pt(lw)
        return sh

    def text(self, x, y, s, size=10, family="mono", bold=False, color=INK,
             tracking=0.0, align="l", width=None, alpha=1.0):
        if not s:
            return None
        from pptx.util import Inches, Pt
        from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
        box_w = width if width else SLIDE_W - x
        tb = self.slide.shapes.add_textbox(Inches(x), Inches(y - 0.012), Inches(box_w), Inches(size / 72.0 * 1.45))
        tf = tb.text_frame
        # left-aligned runs may overflow to the right; centred/right-aligned runs must
        # respect the box width, so keep real wrapping enabled for them.
        tf.word_wrap = align != "l"
        tf.margin_left = 0
        tf.margin_right = 0
        tf.margin_top = 0
        tf.margin_bottom = 0
        tf.vertical_anchor = MSO_ANCHOR.TOP
        p = tf.paragraphs[0]
        p.alignment = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}[align]
        p.line_spacing = 1.0
        r = p.add_run()
        r.text = s
        f = r.font
        f.name = PPT_FONTS[(family, bold)]
        f.size = Pt(size)
        f.bold = bold
        f.color.rgb = _rgb(color)
        if alpha < 1.0 or (len(color) == 4):
            a = alpha if alpha < 1.0 else color[3] / 255
            _set_alpha(f.color, a)
        if tracking:
            r.font._rPr.set("spc", str(int(round(tracking * 100))))
        return tb

    def image(self, path, x, y, w=None, h=None, radius=0.0):
        from pptx.util import Inches
        kw = {}
        if w:
            kw["width"] = Inches(w)
        if h:
            kw["height"] = Inches(h)
        return self.slide.shapes.add_picture(path, Inches(x), Inches(y), **kw)


# ----------------------------------------------------------------- pptx color utils
def _rgb(c):
    from pptx.dml.color import RGBColor
    if isinstance(c, tuple):
        return RGBColor(int(c[0]), int(c[1]), int(c[2]))
    h = str(c).lstrip("#")
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _set_alpha(color, alpha):
    """Add <a:alpha> to a solid sRGB fill (python-pptx has no alpha API)."""
    from lxml import etree
    from pptx.oxml.ns import qn
    try:
        xfill = color._xFill
    except Exception:
        return
    if xfill is None:
        return
    srgb = xfill.find(qn("a:srgbClr"))
    if srgb is None:
        return
    for el in srgb.findall(qn("a:alpha")):
        srgb.remove(el)
    el = etree.SubElement(srgb, qn("a:alpha"))
    el.set("val", str(int(round(max(0.0, min(1.0, alpha)) * 100000))))
