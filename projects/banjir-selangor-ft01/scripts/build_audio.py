"""Procedural soundtrack + SFX, synced to src/cues.json, ducked under dialogue.

Usage: python scripts/build_audio.py   (needs numpy + scipy)
Writes out/music.wav, out/sfx.wav, out/mix_raw.wav
"""
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
cues = json.load(open(os.path.join(ROOT, "src", "cues.json")))
TOTAL = cues["totalDur"]
N = int(TOTAL * SR)
rng = np.random.default_rng(7)


def db(x):
    return 10 ** (x / 20)


def read_wav(p):
    w = wave.open(p)
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    a = a.reshape(-1, w.getnchannels())
    assert w.getframerate() == SR
    return a


def write_wav(p, a):
    a = np.clip(a, -1, 1)
    w = wave.open(p, "wb")
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((a * 32767).astype(np.int16).tobytes())
    w.close()


def filt(x, kind, fc, order=2):
    return sosfilt(butter(order, fc, kind, fs=SR, output="sos"), x)


def place(buf, sig, t, gain=1.0):
    i = int(t * SR)
    if i >= len(buf) or i + len(sig) <= 0:
        return
    j = min(len(buf), i + len(sig))
    s0 = max(0, -i)
    buf[max(i, 0):j] += sig[s0:j - i] * gain


def env(n, a, d):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
    return e


def note(m):
    return 440 * 2 ** ((m - 69) / 12)


# ---------------- instruments ----------------
def kick(level=1.0):
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 45 + 90 * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * env(n, 0.002, 0.12) * level


def hat(level=1.0):
    n = int(0.05 * SR)
    return filt(rng.standard_normal(n), "highpass", 8000) * env(n, 0.0005, 0.012) * level


def clap(level=1.0):
    n = int(0.2 * SR)
    x = filt(rng.standard_normal(n), "bandpass", [900, 2500]) * env(n, 0.001, 0.05)
    return x * level


def bass(m, dur, level=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    fr = note(m)
    x = np.sin(2 * np.pi * fr * t) + 0.35 * np.sin(2 * np.pi * 2 * fr * t)
    x = np.tanh(1.6 * x)
    return filt(x, "lowpass", 600) * env(n, 0.004, dur * 0.6) * level


def pad(ms, dur, level=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for m in ms:
        for det in (-0.08, 0.08):
            x += np.sin(2 * np.pi * note(m + det) * t + rng.uniform(0, 6))
    x = filt(x, "lowpass", 1400)
    a = np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.4)
    return x / len(ms) * a * level


def pluck(m, level=1.0):
    n = int(0.25 * SR); t = np.arange(n) / SR
    x = np.sign(np.sin(2 * np.pi * note(m) * t)) * 0.5 + np.sin(2 * np.pi * note(m) * t)
    return filt(x, "lowpass", 2500) * env(n, 0.002, 0.06) * level


# ---------------- music ----------------
BPM = 96
BEAT = 60 / BPM
BAR = 4 * BEAT
# D minor: Dm - Bb - F - C   (root midi, chord tones)
PROG = [(38, [62, 65, 69]), (34, [58, 62, 65]), (41, [60, 65, 69]), (36, [60, 64, 67])]
SEC = {"hook": 12.5, "b": 97.8, "c": 177.4, "d": cues["footageDur"], "end": TOTAL}

music = np.zeros(N)
t = 0.0
bar_i = 0
while t < TOTAL:
    root, chord = PROG[bar_i % 4]
    if t < SEC["hook"]:
        part = "hook"
    elif t < SEC["b"]:
        part = "b"
    elif t < SEC["c"]:
        part = "c"
    elif t < SEC["d"]:
        part = "d"
    else:
        part = "end"
    for b in range(4):
        tb = t + b * BEAT
        if part == "hook":
            place(music, bass(root, BEAT * 0.9, 0.7), tb)
            place(music, hat(0.25), tb + BEAT / 2)
        elif part == "end":
            if b == 0:
                place(music, pad(chord, BAR, 0.5), tb)
            place(music, bass(root, BEAT * 0.9, 0.45 * max(0, 1 - (tb - SEC["d"]) / 8)), tb)
        else:
            place(music, kick(0.9), tb)
            for e in range(2):
                place(music, bass(root if e == 0 else root + 12 * (part != "b"), BEAT / 2 * 0.9, 0.6), tb + e * BEAT / 2)
                place(music, hat(0.3 if e else 0.18), tb + e * BEAT / 2)
            if part in ("c", "d") and b in (1, 3):
                place(music, clap(0.35), tb)
            if part == "d":
                if b == 0:
                    place(music, pad(chord, BAR, 0.45), tb)
                for s in range(4):
                    place(music, pluck(chord[(b * 4 + s) % 3] + 12, 0.18), tb + s * BEAT / 4)
    t += BAR
    bar_i += 1
music /= np.max(np.abs(music)) + 1e-9
music *= db(-6)

# ---------------- ducking from dialogue ----------------
dia = read_wav(os.path.join(ROOT, "public", "media", "dialogue.wav"))
dmono = np.zeros(N)
dmono[: min(N, len(dia))] = dia[:N, :].mean(axis=1)
win = int(0.02 * SR)
nfr = N // win
rms = np.sqrt(np.mean(dmono[: nfr * win].reshape(nfr, win) ** 2, axis=1) + 1e-12)
speech = (20 * np.log10(rms) > -42).astype(float)
# attack 30 ms, release 350 ms
g = np.zeros(nfr); cur = 0.0
for i, s in enumerate(speech):
    k = 0.5 if s > cur else 0.055
    cur += (s - cur) * k
    g[i] = cur
duck_db = -6 + g * (-12)  # -6 dB in gaps, -18 dB under speech
gain = np.repeat(db(duck_db), win)
gain = np.concatenate([gain, np.full(N - len(gain), gain[-1])])
# end card: let music come up a little
endmask = np.clip((np.arange(N) / SR - SEC["d"]) / 0.6, 0, 1)
gain = gain * (1 - endmask) + db(-3) * endmask
music_out = music * gain

# ---------------- SFX (same cue times as visuals) ----------------
sfx = np.zeros(N)


def click():
    n = int(0.03 * SR); t = np.arange(n) / SR
    x = 0.6 * filt(rng.standard_normal(n), "highpass", 3000) * env(n, 0.0003, 0.004)
    x += np.sin(2 * np.pi * 1800 * t) * env(n, 0.0005, 0.008)
    return x


def thump():
    n = int(0.3 * SR); t = np.arange(n) / SR
    f = 50 + 70 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.09)


def whoosh(dur=0.35, rising=True):
    n = int(dur * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    # sweep via crossfaded bands
    lo = filt(x, "bandpass", [300, 900]); hi = filt(x, "bandpass", [1500, 5000])
    m = t / dur if rising else 1 - t / dur
    y = lo * (1 - m) + hi * m
    shape = np.sin(np.pi * t / dur) ** 2
    return y * shape


def riser(dur=1.6):
    n = int(dur * SR); t = np.arange(n) / SR
    x = filt(rng.standard_normal(n), "highpass", 2500) * (t / dur) ** 2
    return x


for kw in cues["kws"]:
    for ln in kw["lines"]:
        place(sfx, click(), ln["t"], db(-20))
        if ln.get("hit") or ln.get("size") == "xl":
            place(sfx, thump(), ln["t"], db(-17))
for ch in cues["chapters"]:
    place(sfx, thump(), ch["t0"], db(-13))
    place(sfx, whoosh(0.3), ch["t0"] - 0.25, db(-24))
    for s in ch["subs"]:
        place(sfx, click(), s["t"], db(-21))
for ins in cues["inserts"]:
    if ins["t0"] > 0:
        place(sfx, whoosh(0.35, True), ins["t0"] - 0.3, db(-20))
    place(sfx, whoosh(0.3, False), ins["t1"] - 0.15, db(-24))
place(sfx, thump(), 0.0, db(-15))
# infographic events (same times as the visuals)
for g in cues.get("infographics", []):
    for cap in g.get("captions", []):
        place(sfx, click(), cap["t"], db(-21))
        if cap.get("hit"):
            place(sfx, thump(), cap["t"], db(-18))
    ty = g["type"]
    if ty == "jurisdiction":
        for col in g["cols"]:
            place(sfx, click(), col["t"], db(-19)); place(sfx, thump(), col["t"], db(-22))
            for it in col["items"]:
                place(sfx, click(), it["t"], db(-22))
    elif ty == "timeline":
        place(sfx, whoosh(0.3), g["t0"] - 0.1, db(-26))
        place(sfx, whoosh(0.6), g["span"]["t"], db(-27))
        for n in g["nodes"]:
            place(sfx, click(), n["t"], db(-20))
            if n.get("fail"):
                place(sfx, thump(), n["t"], db(-17))
    elif ty == "counter":
        k = 0.0
        while k < g["dur"]:
            place(sfx, click(), g["tc"] + k, db(-27 - 6 * k / g["dur"]))
            k += 0.07 + 0.12 * (k / g["dur"]) ** 2
        place(sfx, thump(), g["tc"] + g["dur"], db(-18))
        for st_ in g["flow"]:
            place(sfx, click(), st_["t"], db(-20))
            if st_.get("fail"):
                place(sfx, thump(), st_["t"], db(-15))
    elif ty == "checklist":
        for it in g["items"]:
            place(sfx, click(), it["t"], db(-19))
    elif ty == "balance":
        place(sfx, thump(), g["tl"] + 0.25, db(-19))
    elif ty == "flow3":
        for i, st_ in enumerate(g["steps"]):
            place(sfx, click(), st_["t"], db(-19))
            place(sfx, thump(), st_["t"], db(-20 + 2 * i))

ec = cues["endCard"]
place(sfx, riser(1.4), ec["t0"] - 1.4, db(-30))
place(sfx, thump(), ec["t0"], db(-13))
for ln in ec["lines"]:
    place(sfx, click(), ln["t"], db(-20))

# ---------------- mix ----------------
st = lambda m: np.stack([m, m], axis=1)
dia_full = np.zeros((N, 2)); dia_full[: min(N, len(dia))] = dia[:N]
mix = dia_full + st(music_out) + st(sfx)
os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
write_wav(os.path.join(ROOT, "out", "music.wav"), st(music_out))
write_wav(os.path.join(ROOT, "out", "sfx.wav"), st(sfx))
peak = np.max(np.abs(mix))
print(f"raw mix peak: {20*np.log10(peak):.2f} dBFS, speech frames: {speech.mean()*100:.1f}%")
write_wav(os.path.join(ROOT, "out", "mix_raw.wav"), mix / max(1.0, peak / db(-1)))
