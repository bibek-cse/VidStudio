"""Learning loop: a Thompson-sampling bandit over style choices (a simple, data-efficient form of RL).

Each Short samples one option per knob from Beta posteriors in data/learning.json.
After real people watch it on YouTube, tools/learn.py turns retention + likes into a reward in [0, 1]
and updates the chosen options. Options viewers finish more often get picked more often.
"""
import json, os, random

KNOBS = {
    "pace":     [2.6, 3.0, 3.6],                 # seconds per caption line (cut rhythm)
    "captions": ["word", "line"],                # word-by-word pop vs whole line
    "footage":  ["stock", "drawn"],              # real stock video vs drawn scenes
    "music":    [0.06, 0.12, 0.2],               # music level (under voice) / plain level
    "voice":    ["on", "off"],                   # ElevenLabs voice-over
    "highlight":["box", "text"],                 # yellow highlighter box vs yellow text
}
STATE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "learning.json")

def load():
    try: st = json.load(open(STATE, encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError): st = {}
    st.setdefault("arms", {}); st.setdefault("history", [])
    for k, opts in KNOBS.items():
        for o in opts: st["arms"].setdefault(f"{k}={o}", {"a": 1.0, "b": 1.0, "n": 0})
    return st

def save(st):
    json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

def sample(st, allowed=None, explore=0.1, rng=random):
    """Pick one option per knob. allowed: {knob: [options available today]}."""
    cfg = {}
    for k, opts in KNOBS.items():
        opts = [o for o in opts if not allowed or k not in allowed or o in allowed[k]] or opts[:1]
        if rng.random() < explore: cfg[k] = rng.choice(opts); continue
        draws = {o: rng.betavariate(st["arms"][f"{k}={o}"]["a"], st["arms"][f"{k}={o}"]["b"]) for o in opts}
        cfg[k] = max(draws, key=draws.get)
    return cfg

def update(st, cfg, reward):
    reward = max(0.0, min(1.0, reward))
    for k, o in cfg.items():
        arm = st["arms"].get(f"{k}={o}")
        if arm: arm["a"] += reward; arm["b"] += 1 - reward; arm["n"] += 1

def best(st):
    out = {}
    for k, opts in KNOBS.items():
        means = {o: st["arms"][f"{k}={o}"]["a"] / (st["arms"][f"{k}={o}"]["a"] + st["arms"][f"{k}={o}"]["b"]) for o in opts}
        out[k] = max(means, key=means.get)
    return out
