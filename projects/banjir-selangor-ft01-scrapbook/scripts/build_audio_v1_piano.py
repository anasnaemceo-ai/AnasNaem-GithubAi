"""Scrapbook-documentary soundtrack + paper SFX, synced to src/cues.json.

Felt-piano + warm bass + soft percussion (original, procedural). Ducked under dialogue.
Usage: python scripts/build_audio.py   (numpy + scipy)
"""
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
cues = json.load(open(os.path.join(ROOT, "src", "cues.json")))
TOTAL = cues["totalDur"]
FOOT = cues["footageDur"]
N = int(TOTAL * SR)
rng = np.random.default_rng(21)
db = lambda x: 10 ** (x / 20)


def read_wav(p):
    w = wave.open(p)
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return a.reshape(-1, w.getnchannels())


def write_wav(p, a):
    w = wave.open(p, "wb")
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())
    w.close()


def filt(x, kind, fc, order=2):
    return sosfilt(butter(order, fc, kind, fs=SR, output="sos"), x)


def place(buf, sig, t, gain=1.0):
    i = int(t * SR)
    if i >= len(buf):
        return
    s0 = max(0, -i)
    j = min(len(buf), i + len(sig))
    buf[max(i, 0):j] += sig[s0:j - i] * gain


def note(m):
    return 440 * 2 ** ((m - 69) / 12)


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


# ---------------- instruments ----------------
def piano(m, vel=1.0, dur=2.2):
    n = int(dur * SR); t = np.arange(n) / SR
    fr = note(m)
    x = np.zeros(n)
    for k, (amp, dec) in enumerate([(1, 1.0), (0.45, 0.6), (0.22, 0.35), (0.1, 0.22), (0.05, 0.15)], start=1):
        x += amp * np.sin(2 * np.pi * fr * k * (1 + 0.0004 * k * k) * t) * np.exp(-t / dec)
    hammer = filt(rng.standard_normal(n), "bandpass", [800, 3000]) * env(n, 0.0005, 0.006) * 0.15
    x = (x + hammer) * np.minimum(1, t / 0.006)
    return filt(x, "lowpass", 2600) * vel * 0.5


def bass(m, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.tanh(1.3 * (np.sin(2 * np.pi * note(m) * t) + 0.25 * np.sin(4 * np.pi * note(m) * t)))
    a = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.08)
    return filt(x, "lowpass", 320) * a * vel * 0.55


def pad(ms, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for m in ms:
        for det in (-0.06, 0.07):
            ph = rng.uniform(0, 6)
            x += np.sin(2 * np.pi * note(m + det) * t + ph) + 0.3 * np.sin(4 * np.pi * note(m + det) * t + ph)
    x = filt(x, "lowpass", 1500)
    a = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6)
    return x / (2 * len(ms)) * a * vel


def soft_kick(vel=1.0):
    n = int(0.3 * SR); t = np.arange(n) / SR
    f = 48 + 55 * np.exp(-t / 0.025)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003, 0.11) * vel


def shaker(vel=1.0):
    n = int(0.09 * SR); t = np.arange(n) / SR
    e = np.minimum(1, t / 0.03) * np.exp(-np.maximum(0, t - 0.03) / 0.02)
    return filt(rng.standard_normal(n), "bandpass", [4500, 9500]) * e * vel * 0.5


def rim(vel=1.0):
    n = int(0.06 * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 1150 * t) * env(n, 0.0004, 0.012) + 0.5 * np.sin(2 * np.pi * 2600 * t) * env(n, 0.0004, 0.006)
    x += filt(rng.standard_normal(n), "highpass", 3000) * env(n, 0.0003, 0.004) * 0.4
    return x * vel * 0.6


# ---------------- arrangement ----------------
BPM = 84
BEAT = 60 / BPM
BAR = 4 * BEAT
PROG = [(38, [62, 65, 69]), (34, [58, 62, 65]), (41, [60, 65, 69]), (36, [60, 64, 67])]  # Dm Bb F C
B1, B2, B3 = 12.5, 97.8, 177.4

music = np.zeros(N)
t = 0.0
bi = 0
while t < TOTAL:
    root, ch = PROG[bi % 4]
    sec = "hook" if t < B1 else "b" if t < B2 else "c" if t < B3 else "d" if t < FOOT else "end"
    if sec == "end":
        root, ch = (38, [62, 65, 69]) if (t - FOOT) < BAR else PROG[bi % 4]
    # bass
    place(music, bass(root, BAR * 0.98, 0.9 if sec != "hook" else 0.7), t)
    # piano
    if sec == "hook":
        place(music, piano(ch[0], 0.8), t)
        place(music, piano(ch[2], 0.6), t + 2 * BEAT)
    elif sec == "end":
        for k, m in enumerate(ch + [ch[0] + 12]):
            place(music, piano(m, 0.75, 3.5), t + k * 0.09)
    else:
        patt = [ch[0], ch[2], ch[1] + 12, ch[2], ch[0] + 12, ch[2], ch[1] + 12, ch[2]]
        for k, m in enumerate(patt):
            vel = (0.7 if k % 2 == 0 else 0.45) * (1.1 if sec == "d" else 1.0)
            place(music, piano(m, vel, 1.6), t + k * BEAT / 2 + rng.uniform(0, 0.008))
    # percussion
    if sec in ("b", "c", "d"):
        for b in range(4):
            tb = t + b * BEAT
            if b in (0, 2) or sec == "d":
                place(music, soft_kick(0.8 if sec != "b" else 0.6), tb)
            for e in range(2):
                place(music, shaker(0.5 if e else 0.3), tb + e * BEAT / 2)
            if sec in ("c", "d") and b in (1, 3):
                place(music, rim(0.55), tb)
    if sec in ("d", "end"):
        place(music, pad(ch, BAR, 0.35), t)
    t += BAR
    bi += 1
music /= np.max(np.abs(music)) + 1e-9
music *= db(-6)

# ---------------- ducking ----------------
dia = read_wav(os.path.join(ROOT, "public", "media", "dialogue.wav"))
dmono = np.zeros(N); dmono[: min(N, len(dia))] = dia[:N].mean(axis=1)
win = int(0.02 * SR); nfr = N // win
rms = np.sqrt(np.mean(dmono[: nfr * win].reshape(nfr, win) ** 2, axis=1) + 1e-12)
speech = (20 * np.log10(rms) > -42).astype(float)
g = np.zeros(nfr); cur = 0.0
for i, s in enumerate(speech):
    cur += (s - cur) * (0.5 if s > cur else 0.05)
    g[i] = cur
duck = -3 + g * (-10)  # -3 dB in gaps, -13 dB under speech
gain = np.repeat(db(duck), win); gain = np.concatenate([gain, np.full(N - len(gain), gain[-1])])
endm = np.clip((np.arange(N) / SR - FOOT) / 0.8, 0, 1)
gain = gain * (1 - endm) + db(-1) * endm
fade = np.clip((TOTAL - np.arange(N) / SR) / 1.5, 0, 1)
music_out = music * gain * fade

# ---------------- paper SFX (same cue times as visuals) ----------------
sfx = np.zeros(N)


def paper_slide(dur=0.16):
    n = int(dur * SR); t = np.arange(n) / SR
    x = filt(rng.standard_normal(n), "bandpass", [700, 5200])
    crinkle = 0.6 + 0.4 * (rng.random(n) > 0.985).astype(float) * 3
    crinkle = np.convolve(crinkle, np.ones(60) / 60, mode="same")
    e = np.minimum(1, t / 0.012) * np.exp(-t / (dur * 0.35))
    return x * crinkle * e


def tick():
    n = int(0.02 * SR)
    x = filt(rng.standard_normal(n), "bandpass", [2500, 7000]) * env(n, 0.0002, 0.003)
    return x * 1.6


def scratch(dur=0.35):
    n = int(dur * SR); t = np.arange(n) / SR
    x = filt(rng.standard_normal(n), "bandpass", [1800, 4500])
    am = 0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 9 * t + rng.uniform(0, 3)))
    e = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.05)
    return x * am * e * 0.6


def thud():
    n = int(0.25 * SR); t = np.arange(n) / SR
    f = 70 + 40 * np.exp(-t / 0.02)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.07)


S, T, M, H = db(-27), db(-27), db(-33), db(-22)
for n_ in cues["notes"]:
    for ln in n_["lines"]:
        place(sfx, paper_slide(), ln["t"], S)
    if n_.get("marker"):
        place(sfx, scratch(0.3 if not n_["marker"].get("big") else 0.5), n_["marker"]["t"], M)
for ch in cues["chapters"]:
    place(sfx, paper_slide(0.2), ch["t0"], db(-24)); place(sfx, thud(), ch["t0"] + 0.03, H)
    place(sfx, paper_slide(), ch["t0"] + 0.25, S)
for ins in cues["inserts"]:
    place(sfx, paper_slide(0.24), ins["t0"], db(-23)); place(sfx, tick(), ins["t0"] + 0.2, T)
    place(sfx, scratch(0.3), ins["t0"] + 0.5, M)
for gph in cues["infographics"]:
    for h in gph.get("head", []):
        place(sfx, paper_slide(), h["t"], S)
    if gph.get("marker"):
        place(sfx, scratch(0.35), gph["marker"]["t"], M)
    ty = gph["type"]
    if ty == "jurisdiction":
        for col in gph["cols"]:
            place(sfx, paper_slide(), col["t"], S)
            for it in col["items"]:
                place(sfx, tick(), it["t"], T)
    elif ty == "timeline":
        place(sfx, scratch(0.45), gph["t0"], M)
        for nd in gph["nodes"]:
            place(sfx, tick(), nd["t"], T)
            if nd.get("fail"):
                place(sfx, thud(), nd["t"], H)
    elif ty == "counter":
        place(sfx, paper_slide(), gph["t0"], S)
        k = 0.0
        while k < gph["dur"]:
            place(sfx, tick(), gph["tc"] + k, db(-31 - 4 * k / gph["dur"]))
            k += 0.1 + 0.2 * (k / gph["dur"]) ** 2
        place(sfx, scratch(0.4), gph["tc"] + gph["dur"], M)
        for st_ in gph["flow"]:
            place(sfx, paper_slide(), st_["t"], S)
            if st_.get("fail"):
                place(sfx, thud(), st_["t"], H)
    elif ty == "checklist":
        place(sfx, paper_slide(), gph["t0"], S)
        for it in gph["items"]:
            place(sfx, scratch(0.18), it["t"], db(-30))
    elif ty == "balance":
        place(sfx, scratch(0.4), gph["t0"], M); place(sfx, thud(), gph["tl"] + 0.2, db(-25))
    elif ty == "flow3":
        place(sfx, paper_slide(), gph["t0"], S)
        for st_ in gph["steps"]:
            place(sfx, paper_slide(), st_["t"], S); place(sfx, tick(), st_["t"] + 0.08, T)
for ln in cues["endCard"]["lines"]:
    place(sfx, paper_slide(0.2), ln["t"], db(-25))

# ---------------- mix ----------------
st = lambda m: np.stack([m, m], axis=1)
dfull = np.zeros((N, 2)); dfull[: min(N, len(dia))] = dia[:N]
mix = dfull + st(music_out) + st(sfx)
os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
write_wav(os.path.join(ROOT, "out", "music.wav"), st(music_out))
write_wav(os.path.join(ROOT, "out", "sfx.wav"), st(sfx))
pk = np.max(np.abs(mix))
print(f"raw mix peak {20*np.log10(pk):.2f} dBFS")
write_wav(os.path.join(ROOT, "out", "mix_raw.wav"), mix / max(1.0, pk / db(-1)))
