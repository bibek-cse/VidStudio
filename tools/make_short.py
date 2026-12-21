"""Radhe Vani — modern Jaspal-style Short maker.

Design: blurred colour backdrop of the current shot, rounded glowing 4:3 footage card,
headline with a yellow highlighter on the key phrase, word-by-word Hinglish captions
on the lower-middle of the footage, progress bar, topic chip and a follow end card.
Cuts every ~2.4 s; Radhe Vani's own instrumental underneath.

  python tools/make_short.py --script phone_bachpan          # one script from data/scripts.json
  python tools/make_short.py --all                          # every script
  python tools/make_short.py --script phone_bachpan --still 1,8,23
  python tools/make_short.py --clip clip.mp4 --head "Phone ya\\n*bachpan?" --srt cap.srt [--start S --dur D --credit @x]

--clip is only for footage you have the right to use (your own recording or written permission).
In captions, |*word starts a yellow line and |~word an italic line; *word in a headline starts the highlight.
"""
import json, math, os, random, subprocess, sys
import numpy as np
import cairocffi as cairo
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = 720, 1280, 30
PW, PH = 720, 540                     # scene drawing size (4:3)
CX, CY, CW, CH = 36, 400, 648, 486    # footage card on the canvas
RAD = 34
YELLOW = (255, 212, 0)
TOOLS = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(TOOLS)
MUSIC = os.path.join(REPO, "evening.mp3")
FONTS = os.path.join(TOOLS, "fonts")
SHOT, CUE, END = 2.4, 3.0, 2.2        # cut length, caption length, end card length

def font(name, size, var=None):
    f = ImageFont.truetype(os.path.join(FONTS, name), size)
    if var: f.set_variation_by_name(var)
    return f
HEAD = lambda s: font("Montserrat.ttf", s, "ExtraBold")
CAP_BOLD = lambda s: font("Inter-ExtraBold.otf", s)
CAP_ITAL = lambda s: font("Lora-Italic.ttf", s, "Bold Italic")
SEMI = lambda s: font("Montserrat.ttf", s, "Bold")
TOPIC_LABEL = {"naam": "NAAM JAP", "bhakti": "BHAKTI", "mind": "MANN", "parents": "PARIVAR", "love": "PREM",
               "youth": "YOUTH", "anger": "GUSSA", "karma": "KARMA", "life": "LIFE"}

# ---------------------------------------------------------------- scenes (cairo, panel space)
def grad(ctx, stops, y0=0, y1=PH):
    g = cairo.LinearGradient(0, y0, 0, y1)
    for o, c in stops: g.add_color_stop_rgb(o, *[x / 255 for x in c])
    ctx.set_source(g); ctx.paint()

def glow(ctx, x, y, r, col, a=1):
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, *[c / 255 for c in col], a); g.add_color_stop_rgba(1, *[c / 255 for c in col], 0)
    ctx.set_source(g); ctx.arc(x, y, r, 0, 2 * math.pi); ctx.fill()

def hills(ctx, base, amp, col, seed, shift=0):
    rnd = random.Random(seed); ph = [rnd.uniform(0, 6) for _ in range(3)]
    ctx.move_to(0, PH)
    for x in range(0, PW + 9, 8):
        y = base + amp * (0.6 * math.sin((x + shift) / 140 + ph[0]) + 0.3 * math.sin((x + shift) / 61 + ph[1]) + 0.1 * math.sin((x + shift) / 23 + ph[2]))
        ctx.line_to(x, y)
    ctx.line_to(PW, PH); ctx.close_path(); ctx.set_source_rgb(*[c / 255 for c in col]); ctx.fill()

def sc_sunrise(ctx, t, s):
    k = min(1, t / 2.4)
    grad(ctx, [(0, (40, 30, 70)), (0.55, (240, 120, 70)), (1, (255, 200, 120))])
    glow(ctx, 360, 360 - 70 * k, 260, (255, 210, 120), .6); glow(ctx, 360, 360 - 70 * k, 60, (255, 245, 210), 1)
    hills(ctx, 360, 30, (60, 40, 60), s, t * 10); hills(ctx, 420, 26, (35, 25, 40), s + 1, t * 22); hills(ctx, 480, 20, (15, 10, 20), s + 2, t * 40)

def sc_sunset_birds(ctx, t, s):
    grad(ctx, [(0, (255, 140, 60)), (0.6, (200, 70, 90)), (1, (60, 30, 70))])
    glow(ctx, 520, 330, 200, (255, 220, 140), .7)
    hills(ctx, 430, 22, (40, 20, 40), s, 0)
    rnd = random.Random(s); ctx.set_source_rgb(.08, .05, .08); ctx.set_line_width(3)
    for i in range(7):
        x = (rnd.uniform(-200, 400) + t * 90 * rnd.uniform(.8, 1.2)) % 900 - 100; y = rnd.uniform(90, 260)
        f = math.sin(t * 9 + i) * 9; sz = rnd.uniform(10, 18)
        ctx.move_to(x - sz, y - f); ctx.curve_to(x - sz / 2, y - 6, x - 3, y, x, y + 2); ctx.curve_to(x + 3, y, x + sz / 2, y - 6, x + sz, y - f); ctx.stroke()

def sc_diya(ctx, t, s):
    grad(ctx, [(0, (12, 6, 4)), (1, (30, 14, 6))])
    fl = 1 + .06 * math.sin(t * 13) + .04 * math.sin(t * 29 + 1)
    glow(ctx, 360, 300, 300 * fl, (255, 140, 40), .45)
    ctx.set_source_rgb(.55, .27, .12); ctx.move_to(250, 360); ctx.curve_to(270, 440, 450, 440, 470, 360); ctx.close_path(); ctx.fill()
    ctx.set_source_rgb(.75, .4, .18); ctx.save(); ctx.translate(360, 360); ctx.scale(110, 18); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.save(); ctx.translate(360, 345); ctx.scale(fl, fl)
    for col, w_, h_ in [((255, 160, 40), 26, 90), ((255, 230, 140), 16, 64), ((255, 255, 240), 7, 34)]:
        ctx.set_source_rgb(*[c / 255 for c in col]); ctx.move_to(0, -h_); ctx.curve_to(w_, -h_ / 2, w_, 0, 0, 0); ctx.curve_to(-w_, 0, -w_, -h_ / 2, 0, -h_); ctx.fill()
    ctx.restore()

def sc_lotus(ctx, t, s):
    grad(ctx, [(0, (20, 50, 70)), (1, (8, 25, 40))])
    for i in range(4):
        r = ((t * 70 + i * 110) % 440); ctx.set_source_rgba(1, 1, 1, max(0, .25 - r / 1800)); ctx.set_line_width(2)
        ctx.save(); ctx.translate(360, 380); ctx.scale(1, .28); ctx.arc(0, 0, r, 0, 2 * math.pi); ctx.restore(); ctx.stroke()
    ctx.save(); ctx.translate(360, 370 + 4 * math.sin(t * 1.5))
    for layer, (n, L, col) in enumerate([(8, 120, (240, 150, 190)), (6, 95, (250, 185, 210)), (5, 65, (255, 220, 235))]):
        for i in range(n):
            a = math.pi + (i + .5) * math.pi / n
            ctx.save(); ctx.rotate(a + math.pi / 2); ctx.set_source_rgb(*[c / 255 for c in col])
            ctx.move_to(0, 0); ctx.curve_to(L * .35, -L * .4, L * .2, -L * .9, 0, -L); ctx.curve_to(-L * .2, -L * .9, -L * .35, -L * .4, 0, 0); ctx.fill(); ctx.restore()
    glow(ctx, 0, -20, 40, (255, 230, 120), .9); ctx.restore()

def sc_stars(ctx, t, s):
    grad(ctx, [(0, (5, 8, 25)), (1, (25, 20, 60))])
    rnd = random.Random(s)
    for i in range(160):
        x, y = rnd.uniform(0, PW), rnd.uniform(0, PH * .8); tw = .5 + .5 * math.sin(t * rnd.uniform(1, 4) + i)
        ctx.set_source_rgba(1, 1, 1, .3 + .7 * tw); ctx.arc(x, y, rnd.uniform(.6, 2), 0, 2 * math.pi); ctx.fill()
    glow(ctx, 560 - t * 8, 120, 90, (220, 230, 255), .35); ctx.set_source_rgb(.95, .95, .88); ctx.arc(560 - t * 8, 120, 34, 0, 2 * math.pi); ctx.fill()
    hills(ctx, 470, 25, (5, 5, 15), s, 0)

def sc_window_rain(ctx, t, s):
    grad(ctx, [(0, (40, 55, 75)), (1, (20, 28, 40))])
    for x, y, c in [(160, 300, (255, 200, 120)), (520, 250, (120, 180, 255)), (380, 420, (255, 150, 100))]: glow(ctx, x, y, 140, c, .25)
    rnd = random.Random(s); ctx.set_line_width(1.6)
    for i in range(140):
        x = rnd.uniform(0, PW); sp = rnd.uniform(500, 900); y = (rnd.uniform(0, PH) + t * sp) % (PH + 40) - 20
        ctx.set_source_rgba(.8, .9, 1, .35); ctx.move_to(x, y); ctx.line_to(x - 4, y + 22); ctx.stroke()
    ctx.set_source_rgba(0, 0, 0, .5); ctx.set_line_width(14)
    for x in (PW / 2,): ctx.move_to(x, 0); ctx.line_to(x, PH); ctx.stroke()
    ctx.move_to(0, PH / 2); ctx.line_to(PW, PH / 2); ctx.stroke()

def sc_kite(ctx, t, s):
    grad(ctx, [(0, (70, 160, 235)), (1, (190, 230, 255))])
    for cx, cy in [(150, 120), (520, 90)]:
        for dx, r in [(0, 40), (40, 52), (85, 38)]:
            ctx.set_source_rgba(1, 1, 1, .9); ctx.arc(cx + dx + t * 12, cy, r, 0, 2 * math.pi); ctx.fill()
    kx, ky = 430 + 40 * math.sin(t * 1.2), 200 + 25 * math.sin(t * 1.7)
    ctx.set_source_rgba(1, 1, 1, .8); ctx.set_line_width(1.5); ctx.move_to(kx, ky + 40); ctx.curve_to(kx - 80, ky + 200, 200, 420, 180, PH); ctx.stroke()
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(.2 * math.sin(t * 2))
    ctx.set_source_rgb(.95, .25, .35); ctx.move_to(0, -45); ctx.line_to(35, 0); ctx.line_to(0, 45); ctx.line_to(-35, 0); ctx.close_path(); ctx.fill()
    ctx.set_source_rgb(1, .85, .1); ctx.move_to(0, -45); ctx.line_to(35, 0); ctx.line_to(0, 0); ctx.close_path(); ctx.fill(); ctx.restore()
    hills(ctx, 470, 15, (80, 150, 70), s, 0)

def sc_storm(ctx, t, s):
    grad(ctx, [(0, (30, 32, 40)), (1, (60, 60, 70))])
    flash = max(0, 1 - abs(((t * 1.3) % 2.2) - .3) * 6)
    if flash > 0: ctx.set_source_rgba(1, 1, 1, .35 * flash); ctx.paint()
    rnd = random.Random(s)
    for i in range(9):
        ctx.set_source_rgba(.15, .15, .2, .8); ctx.arc(rnd.uniform(0, PW) + t * 25, rnd.uniform(0, 180), rnd.uniform(60, 120), 0, 2 * math.pi); ctx.fill()
    ctx.set_line_width(1.4)
    for i in range(120):
        x = rnd.uniform(0, PW); y = (rnd.uniform(0, PH) + t * 800) % PH
        ctx.set_source_rgba(.8, .85, 1, .3); ctx.move_to(x, y); ctx.line_to(x - 8, y + 26); ctx.stroke()
    hills(ctx, 480, 18, (15, 15, 20), s, 0)

def sc_waves(ctx, t, s):
    grad(ctx, [(0, (120, 170, 210)), (.5, (230, 200, 170)), (1, (30, 80, 120))])
    glow(ctx, 360, 250, 120, (255, 240, 200), .8)
    for i, (base, col) in enumerate([(290, (60, 120, 160)), (340, (40, 95, 140)), (400, (25, 70, 115)), (460, (15, 50, 90))]):
        ctx.move_to(0, PH)
        for x in range(0, PW + 9, 8): ctx.line_to(x, base + 10 * math.sin(x / 50 + t * (1.2 + i * .3) + i))
        ctx.line_to(PW, PH); ctx.close_path(); ctx.set_source_rgb(*[c / 255 for c in col]); ctx.fill()

def sc_mountain(ctx, t, s):
    grad(ctx, [(0, (160, 190, 230)), (1, (250, 220, 200))])
    glow(ctx, 180, 140, 90, (255, 250, 220), .9)
    hills(ctx, 250, 90, (110, 120, 160), s, t * 6); hills(ctx, 330, 60, (80, 90, 130), s + 3, t * 14); hills(ctx, 410, 40, (50, 60, 90), s + 4, t * 26)
    ctx.set_source_rgba(.95, .9, .8, .9); ctx.set_line_width(10); ctx.move_to(360, PH); ctx.curve_to(330, 470, 420, 440, 380, 400); ctx.stroke()
    x, y = 372 + t * 3, 440 - t * 6; ctx.set_source_rgb(.1, .1, .15); ctx.arc(x, y - 26, 6, 0, 2 * math.pi); ctx.fill(); ctx.rectangle(x - 5, y - 20, 10, 22); ctx.fill()

def sc_sprout(ctx, t, s):
    grad(ctx, [(0, (255, 235, 190)), (1, (240, 200, 150))])
    glow(ctx, 560, 110, 160, (255, 250, 220), .8)
    ctx.set_source_rgb(.36, .23, .13); ctx.rectangle(0, 420, PW, PH - 420); ctx.fill()
    g = min(1, t / 2.2); ctx.set_source_rgb(.2, .55, .2); ctx.set_line_width(7)
    ctx.move_to(360, 420); ctx.curve_to(355, 420 - 80 * g, 370, 420 - 120 * g, 360, 420 - 170 * g); ctx.stroke()
    for side in (-1, 1):
        L = 60 * g; ctx.save(); ctx.translate(360, 420 - 150 * g); ctx.rotate(side * .9); ctx.set_source_rgb(.3, .7, .25)
        ctx.move_to(0, 0); ctx.curve_to(L * .5, -L * .4, L, -L * .1, L * 1.1, 0); ctx.curve_to(L, L * .1, L * .5, L * .4, 0, 0); ctx.fill(); ctx.restore()

SCENES = {k[3:]: v for k, v in globals().items() if k.startswith("sc_")}

def scene_image(name, t, seed):
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, PW, PH); ctx = cairo.Context(surf)
    z = 1 + .06 * t / SHOT
    ctx.translate(PW / 2, PH / 2); ctx.scale(z, z); ctx.translate(-PW / 2, -PH / 2)
    SCENES[name](ctx, t, seed)
    return np.frombuffer(surf.get_data(), np.uint8).reshape(PH, surf.get_stride() // 4, 4)[:, :PW, [2, 1, 0]]

# ---------------------------------------------------------------- static layers
def rounded_mask(w, h, r):
    m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=255); return m
CARD_MASK = rounded_mask(CW, CH, RAD)

def card_shadow():
    s = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(s)
    d.rounded_rectangle((CX - 6, CY + 10, CX + CW + 6, CY + CH + 22), RAD + 6, fill=(0, 0, 0, 200))
    s = s.filter(ImageFilter.GaussianBlur(22))
    b = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(b).rounded_rectangle((CX - 1, CY - 1, CX + CW, CY + CH), RAD + 1, outline=(255, 255, 255, 40), width=2)
    return s, b
SHADOW, BORDER = card_shadow()

def card_shade():
    """Dark gradient on the lower half of the card so captions read on bright footage."""
    g = np.zeros((CH, CW, 4), np.uint8); g[CH // 2:, :, 3] = np.linspace(0, 150, CH - CH // 2)[:, None].astype(np.uint8)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sh = Image.fromarray(g, "RGBA")
    layer.paste(sh, (CX, CY), Image.composite(sh, Image.new("RGBA", sh.size), CARD_MASK))
    return layer
SHADE = card_shade()

def text_w(f, s): return ImageDraw.Draw(Image.new("RGB", (1, 1))).textlength(s, font=f)

def headline_layer(head, k, style="box"):
    """Headline lines centred above the card; key phrase gets a yellow highlighter that wipes in (k: 0..1)."""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img); f = HEAD(50)
    lines = head.split("\n"); lh = 66; y0 = CY - 44 - lh * len(lines)
    hl = False
    for i, ln in enumerate(lines):
        words = ln.split(" "); segs = []
        for w_ in words:
            if w_.startswith("*"): hl = True; w_ = w_[1:]
            segs.append((w_, hl))
        full = " ".join(w for w, _ in segs); x = W / 2 - text_w(f, full) / 2; y = y0 + i * lh
        # highlighter box behind highlighted run
        run = [j for j, (_, h_) in enumerate(segs) if h_]
        if run:
            pre = " ".join(w for w, _ in segs[:run[0]]); pre = pre + " " if pre else ""
            hx0 = x + text_w(f, pre) - 12; hx1 = x + text_w(f, " ".join(w for w, _ in segs[:run[-1] + 1])) + 12
            hx1 = hx0 + (hx1 - hx0) * k
            if k > 0 and style == "box": d.rounded_rectangle((hx0, y - 4, hx1, y + 60), 12, fill=YELLOW)
        for w_, h_ in segs:
            col = ((0, 0, 0) if style == "box" else YELLOW) if (h_ and k >= 1) else (255, 255, 255)
            d.text((x, y), w_, font=f, fill=col, stroke_width=0 if col == (0, 0, 0) else 2, stroke_fill=(0, 0, 0))
            x += text_w(f, w_ + " ")
    return img

def chip_layer(topic):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img); f = SEMI(20)
    label = TOPIC_LABEL.get(topic, "RADHE VANI"); tw = text_w(f, label) + 22
    x0 = W / 2 - tw / 2 - 18; d.rounded_rectangle((x0, 96, x0 + tw + 36, 136), 20, fill=(255, 255, 255, 38), outline=(255, 255, 255, 70))
    d.ellipse((x0 + 18, 110, x0 + 30, 122), fill=YELLOW)
    d.text((x0 + 40, 104), label, font=f, fill=(255, 255, 255))
    return img

def footer_layer(credit=None):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    d.text((W / 2, CY + CH + 70), "Radhe Vani  ·  @12bibekdas", font=SEMI(22), fill=(255, 255, 255, 150), anchor="ma")
    if credit:
        d.text((CX + CW - 18, CY + 16), "Credit: " + credit, font=SEMI(18), fill=(255, 255, 255), anchor="ra", stroke_width=2, stroke_fill=(0, 0, 0))
    return img

# ---------------------------------------------------------------- captions (word by word)
def caption_lines(txt):
    """'a b|*c d|~e' -> [('w', ['a','b']), ('y', ['c','d']), ('i', ['e'])]"""
    out = []
    for part in txt.split("|"):
        st = "y" if part.startswith("*") else "i" if part.startswith("~") else "w"
        out.append((st, part.lstrip("*~").split()))
    return out

def draw_caption(fr, txt, ct, dur, y_center, mode="word"):
    lines = caption_lines(txt); words = sum(len(w) for _, w in lines)
    reveal = min(1.6, dur * .55) if mode == "word" else 0.25; per = reveal / max(1, words)
    fade = min(1, (dur - ct) / .18)
    rows, idx = [], 0
    for st, ws in lines:
        f = CAP_ITAL(52) if st == "i" else CAP_BOLD(50)
        rows.append((st, ws, f, idx)); idx += len(ws)
    lh = 62; y = y_center - lh * len(rows) / 2
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(layer)
    for st, ws, f, i0 in rows:
        x = W / 2 - text_w(f, " ".join(ws)) / 2
        for j, w_ in enumerate(ws):
            k = (ct - (i0 + j) * per) / .16
            if k > 0:
                active = mode == "word" and (i0 + j) == min(words - 1, int(ct / per)) and ct < reveal + .3
                col = YELLOW if (st == "y" or active) else (255, 255, 255)
                a = int(255 * min(1, k) * fade)
                dy = int(10 * (1 - min(1, k)))
                d.text((x, y + dy), w_, font=f, fill=col + (a,), stroke_width=4, stroke_fill=(0, 0, 0, a))
            x += text_w(f, w_ + " ")
        y += lh
    sh = layer.split()[3].filter(ImageFilter.GaussianBlur(8)).point(lambda v: int(v * .5))
    fr.paste((0, 0, 0, 255), (0, 4), sh)
    fr.alpha_composite(layer)

# ---------------------------------------------------------------- frame assembly
def compose(panel_rgb, t, dur, head_cache, chip, footer, caption):
    small = Image.fromarray(panel_rgb).resize((36, 27), Image.BILINEAR)
    bg = small.resize((W * 2 // 3, H * 2 // 3), Image.BILINEAR).filter(ImageFilter.GaussianBlur(10)).resize((W, H), Image.BILINEAR)
    bg = Image.blend(bg, Image.new("RGB", (W, H)), .5).convert("RGBA")
    bg.alpha_composite(SHADOW)
    card = Image.fromarray(panel_rgb).resize((CW, CH), Image.BILINEAR)
    bg.paste(card, (CX, CY), CARD_MASK); bg.alpha_composite(SHADE); bg.alpha_composite(BORDER)
    k = min(1, t / .6); bg.alpha_composite(head_cache[min(10, int(k * 10))])
    bg.alpha_composite(chip); bg.alpha_composite(footer)
    if caption: draw_caption(bg, *caption[:3], y_center=CY + CH * .76, mode=caption[3] if len(caption) > 3 else "word")
    d = ImageDraw.Draw(bg)
    d.rectangle((0, 0, W, 5), fill=(255, 255, 255, 40)); d.rectangle((0, 0, int(W * t / dur), 5), fill=YELLOW)
    te = t - (dur - END)
    if te > 0:                                    # follow end card
        a = min(1, te / .35)
        ov = Image.new("RGBA", (W, H), (0, 0, 0, int(170 * a))); od = ImageDraw.Draw(ov)
        y = H / 2 - 60 + 20 * (1 - a)
        od.text((W / 2, y), "Roz ek nayi seekh", font=HEAD(44), fill=(255, 255, 255, int(255 * a)), anchor="ma")
        tw = text_w(SEMI(30), "Follow  @12bibekdas") + 60
        od.rounded_rectangle((W / 2 - tw / 2, y + 84, W / 2 + tw / 2, y + 150), 33, fill=(255, 0, 51, int(255 * a)))
        od.text((W / 2, y + 100), "Follow  @12bibekdas", font=SEMI(30), fill=(255, 255, 255, int(255 * a)), anchor="ma")
        bg.alpha_composite(ov)
    return bg.convert("RGB")

def encoder(out, dur, audio_args, afilter):
    return subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        *audio_args, "-filter_complex", afilter, "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-t", f"{dur:.2f}", "-movflags", "+faststart", out], stdin=subprocess.PIPE)

def finish(p, tmp, out):
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out); print("ok", out); return True
    return False

# ---------------------------------------------------------------- original Shorts from data/scripts.json
def load_scripts():
    with open(os.path.join(REPO, "data", "scripts.json"), encoding="utf-8") as f: return json.load(f)

def render_script(sc, out_dir, still=None):
    cues = sc["cues"]; dur = len(cues) * CUE + END
    heads = [headline_layer(sc["head"], i / 10) for i in range(11)]
    chip, footer = chip_layer(sc.get("topic")), footer_layer()
    def frame(t):
        si = int(t // SHOT); panel = scene_image(sc["shots"][si % len(sc["shots"])], t - si * SHOT, 11 + si)
        if t - si * SHOT < .1: panel = (panel * .55).astype(np.uint8)
        ci = int(t // CUE); cap = (cues[ci], t - ci * CUE, CUE) if ci < len(cues) else None
        return compose(panel, t, dur, heads, chip, footer, cap)
    if still:
        for s in still: frame(s).save(os.path.join(out_dir, f"still_{sc['id']}_{s:g}.jpg"), quality=90)
        return None
    out = os.path.join(out_dir, sc["id"] + ".mp4"); tmp = out[:-4] + ".tmp.mp4"
    p = encoder(tmp, dur, ["-stream_loop", "-1", "-i", MUSIC],
                f"[1:a]atrim=0:{dur},afade=t=in:d=0.6,afade=t=out:st={dur - 1.5}:d=1.5,volume=0.9[a]")
    for i in range(int(dur * FPS)): p.stdin.write(frame(i / FPS).tobytes())
    return out if finish(p, tmp, out) else None

# ---------------------------------------------------------------- real clip mode (footage you have the right to use)
def parse_srt(path, start, dur):
    def ts(x):
        h, m, r = x.strip().split(":"); s_, ms = r.replace(".", ",").split(","); return int(h) * 3600 + int(m) * 60 + int(s_) + int(ms) / 1000
    cues = []
    for block in open(path, encoding="utf-8-sig").read().strip().split("\n\n"):
        ls = [l for l in block.strip().splitlines() if l.strip()]
        tl = next((l for l in ls if "-->" in l), None)
        if not tl: continue
        a, b = [ts(x) - start for x in tl.split("-->")]
        txt = " ".join(ls[ls.index(tl) + 1:])
        if "|" not in txt and ("*" in txt or "~" in txt):
            parts = []
            for w_ in txt.split():
                if w_[0] in "*~" or not parts: parts.append(w_)
                else: parts[-1] += " " + w_
            txt = "|".join(parts)
        if b > 0 and a < dur: cues.append((max(0, a), min(dur, b), txt))
    return cues

def render_clip(clip, head, srt, start, dur, credit, name, out_dir, topic=None):
    pr = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", clip], capture_output=True, text=True)
    dur = min(dur or 60, float(pr.stdout) - start, 60)
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", str(start), "-t", str(dur), "-i", clip,
        "-vf", f"scale={PW}:{PH}:force_original_aspect_ratio=increase,crop={PW}:{PH},fps={FPS}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE)
    cues = parse_srt(srt, start, dur) if srt else []
    heads = [headline_layer(head, i / 10) for i in range(11)]
    chip, footer = chip_layer(topic), footer_layer(credit)
    total = dur + END; out = os.path.join(out_dir, name + ".mp4"); tmp = out[:-4] + ".tmp.mp4"
    p = encoder(tmp, total, ["-ss", str(start), "-t", str(dur), "-i", clip, "-stream_loop", "-1", "-i", MUSIC],
        f"[2:a]atrim=0:{total},volume=0.12,afade=t=in:d=1,afade=t=out:st={total - 1.5}:d=1.5[m];[1:a]apad[v];[v][m]amix=inputs=2:duration=longest:normalize=0,atrim=0:{total}[a]")
    n, last = 0, np.zeros((PH, PW, 3), np.uint8)
    while n < int(total * FPS):
        raw = dec.stdout.read(PW * PH * 3) if n < int(dur * FPS) else b""
        if len(raw) == PW * PH * 3: last = np.frombuffer(raw, np.uint8).reshape(PH, PW, 3)
        t = n / FPS; n += 1
        cap = next(((c, t - a, b - a) for a, b, c in cues if a <= t < b), None)
        p.stdin.write(compose(last, t, total, heads, chip, footer, cap).tobytes())
    dec.wait(); return out if finish(p, tmp, out) else None

if __name__ == "__main__":
    a = sys.argv[1:]; opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    out_dir = opt("--out", os.path.join(TOOLS, "out")); os.makedirs(out_dir, exist_ok=True)
    if "--clip" in a:
        render_clip(opt("--clip"), opt("--head", "Radhe *Radhe").replace("\\n", "\n"), opt("--srt"), float(opt("--start", 0)),
                    float(opt("--dur")) if opt("--dur") else None, opt("--credit"), opt("--name", "clip_short"), out_dir, opt("--topic"))
        sys.exit()
    scripts = {s["id"]: s for s in load_scripts()}
    ids = list(scripts) if "--all" in a else [opt("--script", next(iter(scripts)))]
    still = [float(x) for x in opt("--still").split(",")] if "--still" in a else None
    for i in ids: render_script(scripts[i], out_dir, still)
