"""Radhe Vani Shorts — Jaspal-style template.

Black 9:16 canvas, 4:3 footage panel in the middle, fixed headline above it
(white + yellow keywords), kinetic Hinglish captions over the footage in three
mixed styles, cuts every ~2.4 s, soft instrumental underneath.

Footage: original procedural scenes, or a real clip you have the right to use:

  python render.py --clip satsang.mp4 --head "Phone ya\n*bachpan?" --srt captions.srt \
                   [--start 12.5] [--dur 30] [--credit "@BhajanMarg"] [--name my_short]

Vertical clips fill the screen; landscape clips sit in the middle panel. Captions
are drawn on the lower-middle of the video. Original audio is kept with the
instrumental mixed in quietly underneath.

usage: python render.py [short_id ...] [--still T1,T2]
"""
import math, random, subprocess, sys, os
import numpy as np
import cairocffi as cairo
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 720, 1280, 30
PX, PY, PW, PH = 0, 372, 720, 540          # footage panel (4:3), like Jaspal's ~29–71% band
YELLOW = (255, 212, 0)
ROOT = os.path.dirname(os.path.abspath(__file__))
MUSIC = os.path.join(os.path.dirname(ROOT), "evening.mp3")

GF = "/usr/share/fonts/truetype/google-fonts/"
def font(path, size, var=None):
    f = ImageFont.truetype(path, size)
    if var: f.set_variation_by_name(var)
    return f
HEAD = lambda s: font(GF + "ofl/montserrat/Montserrat[wght].ttf", s, "ExtraBold")
CAP_BOLD = lambda s: font("/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf", s)
CAP_ITAL = lambda s: font(GF + "Lora-Italic-Variable.ttf", s, "Bold Italic")
SMALL = lambda s: font(GF + "ofl/montserrat/Montserrat[wght].ttf", s, "SemiBold")

# ---------------------------------------------------------------- scripts
# Original lines written for Radhe Vani (not quotations).
SHORTS = {
 "01_phone_bachpan": dict(
   head="Phone rakho,\n*bachpan dekho.",
   title="Phone Rakho, Bachpan Dekho! 📱❤️",
   shots=["window_rain", "sunrise", "kite", "diya", "lotus", "sunset_birds", "stars", "sunrise", "kite", "sunset_birds"],
   cues=["bachche bade|*ho jaate hain|~bahut jaldi",
         "aur hum kehte|rahe|*bas ek minute",
         "aaj woh|*phone|~side mein rakho",
         "unki baat|*poori suno|~bina jaldi ke",
         "unhe tumhara|*time chahiye|~gift nahi",
         "ek kahani|*saath padho|~ek game khelo",
         "yahi pal|*wapas nahi|~aate dost",
         "phone rakho|*bachpan|~dekho"]),
 "02_gussa_10_second": dict(
   head="Gussa aaye toh\n*10 second ruko.",
   title="Gussa Aaye Toh 10 Second Ruko! 🔥🙏",
   shots=["storm", "waves", "diya", "lotus", "mountain", "stars", "sunrise", "lotus", "waves", "sunrise"],
   cues=["gussa aata hai|*sab ko|~yeh normal hai",
         "par us waqt|*jo bolte hain|~woh reh jaata hai",
         "reply likh liya?|*abhi mat bhejo",
         "ek lambi|*saans lo|~das tak gino",
         "phir socho|*chot kahan|~lagi thi",
         "'tum hamesha'|ki jagah|*'mujhe bura laga'",
         "rishte|*jeet se|~bade hote hain",
         "das second|*ruko|~sab badal jaata hai"]),
 "03_har_subah_naya_mauka": dict(
   head="Har subah ek\n*naya mauka hai.",
   title="Har Subah Ek Naya Mauka Hai! 🌅✨",
   shots=["stars", "sunrise", "mountain", "sprout", "waves", "sunrise", "sprout", "sunset_birds", "mountain", "sunrise"],
   cues=["kal jo hua|*woh kal tha|~chhod do",
         "aaj ek|*naya page|~hai dost",
         "bada kaam|*nahi|~chhota kadam",
         "das minute|*padhai|~das minute walk",
         "ek baar|*shukriya|~bolna sikho",
         "girte ho|*toh uthna|~bhi tum hi ho",
         "dheere dheere|*aadat|~ban jaati hai",
         "har subah|*naya mauka|~hai dost"]),
}
CUE = 3.0          # seconds per caption cue
SHOT = 2.4         # seconds per visual cut (Jaspal ~2–2.5 s)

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
    z = 1 + .05 * t / SHOT                                   # slow push-in (Ken Burns)
    ctx.translate(PW / 2, PH / 2); ctx.scale(z, z); ctx.translate(-PW / 2, -PH / 2)
    SCENES[name](ctx, t, seed)
    arr = np.frombuffer(surf.get_data(), np.uint8).reshape(PH, surf.get_stride() // 4, 4)[:, :PW, [2, 1, 0]]
    return arr

# ---------------------------------------------------------------- text
def rich_line(draw, xy, text, fnt, base=(255, 255, 255), anchor="ma"):
    """Draw a line where *word is yellow. Returns nothing; centred on x."""
    parts = text.split(" "); widths = [draw.textlength(p.lstrip("*") + " ", font=fnt) for p in parts]
    total = sum(widths) - draw.textlength(" ", font=fnt); x = xy[0] - total / 2
    for p, w in zip(parts, widths):
        draw.text((x, xy[1]), p.lstrip("*"), font=fnt, fill=YELLOW if p.startswith("*") else base)
        x += w

def headline_layer(head):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img); f = HEAD(46)
    lines = head.split("\n"); lh = 58; y0 = PY - 34 - lh * len(lines)
    hl = False
    for i, ln in enumerate(lines):
        # carry highlight across words after a leading * until line end
        words = ln.split(" "); out = []
        for w_ in words:
            if w_.startswith("*"): hl = True; w_ = w_[1:]
            out.append(("*" if hl else "") + w_)
        rich_line(d, (W / 2, y0 + i * lh), " ".join(out), f)
    return img

def caption_line_img(text):
    style = "y" if text.startswith("*") else "i" if text.startswith("~") else "w"
    txt = text.lstrip("*~"); f = CAP_ITAL(50) if style == "i" else CAP_BOLD(48)
    col = YELLOW if style == "y" else (255, 255, 255)
    tmp = ImageDraw.Draw(Image.new("RGBA", (1, 1))); bb = tmp.textbbox((0, 0), txt, font=f)
    img = Image.new("RGBA", (bb[2] + 24, bb[3] + 24), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    d.text((12, 12), txt, font=f, fill=col, stroke_width=3, stroke_fill=(0, 0, 0))
    sh = img.split()[3].filter(ImageFilter.GaussianBlur(6)).point(lambda a: int(a * .6))
    out = Image.new("RGBA", img.size, (0, 0, 0, 0)); out.paste((0, 0, 0, 255), (0, 3), sh); out.alpha_composite(img)
    return out

def ease_back(x):
    x = min(1, max(0, x)); c1 = 1.7; return 1 + (c1 + 1) * (x - 1) ** 3 + c1 * (x - 1) ** 2

# ---------------------------------------------------------------- frame
def make_frame(cfg, t, base, cue_imgs, clip_frame=None):
    frame = base.copy()
    shot_i = int(t // SHOT); st = t - shot_i * SHOT
    if clip_frame is not None: panel = clip_frame
    else: panel = scene_image(cfg["shots"][shot_i % len(cfg["shots"])], st, 7 + shot_i)
    if st < 0.12: panel = (panel * (st / 0.12 * .6 + .4)).astype(np.uint8)          # tiny dip on cut
    vign = cfg.setdefault("_vign", (1 - .35 * (np.hypot(*np.meshgrid(np.linspace(-1, 1, PW), np.linspace(-1, 1, PH))) / 1.42) ** 2)[..., None])
    frame.paste(Image.fromarray((panel * vign).astype(np.uint8)), (PX, PY))
    frame.alpha_composite(cfg["_head"])
    ci = int(t // CUE)
    if ci < len(cue_imgs):
        ct = t - ci * CUE; y = PY + PH - 40
        lines = cue_imgs[ci]; ys = []
        for im in reversed(lines): y -= im.size[1] - 12; ys.append(y)
        ys.reverse()
        for j, (im, yy) in enumerate(zip(lines, ys)):
            k = ease_back((ct - j * .14) / .22)
            if k <= 0: continue
            out_fade = min(1, (CUE - ct) / .15)
            sz = (max(1, int(im.size[0] * (.7 + .3 * k))), max(1, int(im.size[1] * (.7 + .3 * k))))
            im2 = im.resize(sz, Image.BILINEAR)
            if out_fade < 1:
                a = im2.split()[3].point(lambda v: int(v * out_fade)); im2.putalpha(a)
            frame.alpha_composite(im2, (44, int(yy + (im.size[1] - sz[1]) / 2)))
    return frame

def render(sid, still=None, clip=None):
    cfg = SHORTS[sid]; dur = len(cfg["cues"]) * CUE
    base = Image.new("RGBA", (W, H), (0, 0, 0, 255)); d = ImageDraw.Draw(base)
    d.text((W / 2, H - 120), "Radhe Vani  ·  @12bibekdas", font=SMALL(22), fill=(140, 140, 140), anchor="ma")
    cfg["_head"] = headline_layer(cfg["head"])
    cue_imgs = [[caption_line_img(x) for x in c.split("|")] for c in cfg["cues"]]
    if still is not None:
        for s in still:
            make_frame(cfg, s, base, cue_imgs).convert("RGB").save(f"{ROOT}/still_{sid}_{s:.1f}.jpg", quality=90)
        return
    out = f"{ROOT}/out/{sid}.mp4"; tmp = out[:-4] + ".tmp.mp4"; os.makedirs(f"{ROOT}/out", exist_ok=True)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-stream_loop", "-1", "-i", MUSIC,
           "-filter_complex", f"[1:a]atrim=0:{dur},afade=t=in:d=0.6,afade=t=out:st={dur - 1.5}:d=1.5,volume=0.9[a]",
           "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "160k", "-t", str(dur), "-movflags", "+faststart", tmp]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(int(dur * FPS)):
        p.stdin.write(make_frame(cfg, i / FPS, base, cue_imgs).convert("RGB").tobytes())
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out); print("ok", out)

# ---------------------------------------------------------------- real clip mode
def parse_srt(path, start, dur):
    import re as _re
    def ts(x):
        h, m, r = x.split(":"); sec, ms = r.replace(".", ",").split(","); return int(h) * 3600 + int(m) * 60 + int(sec) + int(ms) / 1000
    cues = []
    for block in open(path, encoding="utf-8-sig").read().strip().split("\n\n"):
        ls = [l for l in block.strip().splitlines() if l.strip()]
        tl = next((l for l in ls if "-->" in l), None)
        if not tl: continue
        a, b = [ts(x.strip()) for x in tl.split("-->")]
        txt = " ".join(ls[ls.index(tl) + 1:])
        a, b = a - start, b - start
        if b > 0 and a < dur: cues.append((max(0, a), min(dur, b), txt))
    return cues

def split_lines(txt):
    """'pehle *socho phir ~bolo' -> 2-3 short stacked lines, 2-3 words each."""
    if "|" in txt: return txt.split("|")
    if "*" in txt or "~" in txt:   # a marker starts a new styled line
        out = []
        for w_ in txt.split():
            if w_[0] in "*~" or not out: out.append(w_)
            else: out[-1] += " " + w_
        return out
    w = txt.split(); n = 3 if len(w) > 5 else 2 if len(w) > 2 else 1; k = math.ceil(len(w) / n)
    return [" ".join(w[i:i + k]) for i in range(0, len(w), k)]

def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration",
                          "-of", "default=nw=1", path], capture_output=True, text=True).stdout
    d = dict(l.split("=") for l in out.split())
    return int(d["width"]), int(d["height"]), float(d["duration"])

def render_clip(clip, head, srt=None, start=0.0, dur=None, credit="@BhajanMarg", name="clip_short"):
    cw, ch, cd = probe(clip); dur = min(dur or cd - start, cd - start, 60)
    vertical = ch > cw
    fw, fh, fx, fy = (W, H, 0, 0) if vertical else (PW, PH, PX, PY)
    vf = f"scale={fw}:{fh}:force_original_aspect_ratio=increase,crop={fw}:{fh},fps={FPS}"
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", str(start), "-t", str(dur), "-i", clip, "-vf", vf,
                            "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    cues = parse_srt(srt, start, dur) if srt else []
    cue_imgs = [(a, b, [caption_line_img(x) for x in split_lines(t)]) for a, b, t in cues]
    base = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    top = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(top)
    if vertical:   # dark gradient behind the headline so it reads over footage
        g = np.zeros((420, W, 4), np.uint8); g[..., 3] = np.linspace(190, 0, 420)[:, None]; top.alpha_composite(Image.fromarray(g, "RGBA"), (0, 0))
    hl = headline_layer(head)
    if vertical: hl = hl.transform(hl.size, Image.AFFINE, (1, 0, 0, 0, 1, PY - 34 - 58 * (head.count("\n") + 1) - 110), Image.BILINEAR)
    top.alpha_composite(hl)
    d.text((W - 24, fy + 16 if not vertical else 420), "Credit: " + credit, font=SMALL(22), fill=(255, 255, 255), anchor="ra",
           stroke_width=2, stroke_fill=(0, 0, 0))
    d.text((W / 2, H - 120), "Radhe Vani  ·  @12bibekdas", font=SMALL(22), fill=(200, 200, 200), anchor="ma", stroke_width=2, stroke_fill=(0, 0, 0))
    cap_y = int(fy + fh * (0.66 if vertical else 0.74))      # lower-middle of the video
    out = f"{ROOT}/out/{name}.mp4"; tmp = out[:-4] + ".tmp.mp4"; os.makedirs(f"{ROOT}/out", exist_ok=True)
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-ss", str(start), "-t", str(dur), "-i", clip, "-stream_loop", "-1", "-i", MUSIC,
        "-filter_complex", f"[2:a]atrim=0:{dur},volume=0.12,afade=t=in:d=1,afade=t=out:st={max(0, dur - 1.5)}:d=1.5[m];[1:a][m]amix=inputs=2:duration=first:normalize=0[a]",
        "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-t", str(dur), "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    n = 0
    while True:
        raw = dec.stdout.read(fw * fh * 3)
        if len(raw) < fw * fh * 3: break
        t = n / FPS; n += 1
        fr = base.copy(); fr.paste(Image.frombuffer("RGB", (fw, fh), raw), (fx, fy)); fr.alpha_composite(top)
        for a, b, lines in cue_imgs:
            if not a <= t < b: continue
            ct = t - a; total = sum(im.size[1] - 12 for im in lines); y = cap_y - total / 2
            for j, im in enumerate(lines):
                k = ease_back((ct - j * .12) / .2)
                if k > 0:
                    sz = (max(1, int(im.size[0] * (.7 + .3 * k))), max(1, int(im.size[1] * (.7 + .3 * k))))
                    fr.alpha_composite(im.resize(sz, Image.BILINEAR), (int((W - sz[0]) / 2), int(y + (im.size[1] - sz[1]) / 2)))
                y += im.size[1] - 12
        enc.stdin.write(fr.convert("RGB").tobytes())
    enc.stdin.close(); dec.wait()
    if enc.wait() == 0 and n: os.replace(tmp, out); print("ok", out, f"{n / FPS:.1f}s")

if __name__ == "__main__":
    a = sys.argv[1:]
    if "--clip" in a:
        opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
        render_clip(opt("--clip"), opt("--head", "Radhe *Radhe").replace("\\n", "\n"), opt("--srt"), float(opt("--start", 0)),
                    float(opt("--dur")) if opt("--dur") else None, opt("--credit", "@BhajanMarg"), opt("--name", "clip_short"))
        sys.exit()
    args = sys.argv[1:]; still = None
    if "--still" in args:
        i = args.index("--still"); still = [float(x) for x in args[i + 1].split(",")]; del args[i:i + 2]
    for sid in (args or list(SHORTS)): render(sid, still)
