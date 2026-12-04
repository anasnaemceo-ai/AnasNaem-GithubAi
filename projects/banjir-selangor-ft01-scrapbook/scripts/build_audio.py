"""Scrapbook-documentary soundtrack + paper SFX, synced to src/cues.json.

Suspense bed: D pedal drone, pulsing ostinato, clock tock, sub booms, high tension (original, procedural). Ducked under dialogue.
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


# ---------------- instruments (suspense / serious) ----------------
def drone(ms, dur, vel=1.0, bright=600):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for m in ms:
        for det in (-0.07, 0.0, 0.08):
            fr = note(m + det); ph = rng.uniform(0, 6)
            for k in range(1, 7):
                x += np.sin(2 * np.pi * fr * k * t + ph * k) / k
    lfo = 0.55 + 0.45 * np.sin(2 * np.pi * 0.07 * t + rng.uniform(0, 6))
    x = filt(x, "lowpass", bright) * lfo
    a = np.minimum(1, t / 1.5) * np.minimum(1, (dur - t) / 1.5)
    return x / (3 * len(ms)) * a * vel


def pluck(m, vel=1.0):
    n = int(0.32 * SR); t = np.arange(n) / SR
    fr = note(m)
    x = sum(np.sin(2 * np.pi * fr * k * t) * np.exp(-t * (14 + 9 * k)) / k for k in range(1, 6))
    x += filt(rng.standard_normal(n), "bandpass", [fr * 2, min(fr * 8, 9000)]) * env(n, 0.0005, 0.01) * 0.2
    return filt(x, "lowpass", 1800) * vel * 0.8


def tock(vel=1.0):
    n = int(0.08 * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 620 * t) * env(n, 0.0005, 0.018) + 0.4 * np.sin(2 * np.pi * 1490 * t) * env(n, 0.0005, 0.008)
    return x * vel * 0.5


def boom(vel=1.0, dur=2.2):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 38 + 30 * np.exp(-t / 0.08)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.004, 0.7)
    x += filt(rng.standard_normal(n), "lowpass", 400) * env(n, 0.002, 0.25) * 0.25
    return x * vel


def tension(ms, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for m in ms:
        vib = 1 + 0.003 * np.sin(2 * np.pi * 5.2 * t + rng.uniform(0, 6))
        ph = 2 * np.pi * np.cumsum(note(m) * vib) / SR
        x += np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    x = filt(x, "lowpass", 3500)
    a = np.minimum(1, t / (dur * 0.6)) * np.minimum(1, (dur - t) / 0.8)
    return x / len(ms) * a * vel


def heartbeat(vel=1.0):
    n = int(0.6 * SR)
    out = np.zeros(n)
    for off, v in ((0.0, 1.0), (0.22, 0.7)):
        m = int(0.25 * SR); t = np.arange(m) / SR
        f = 45 + 35 * np.exp(-t / 0.02)
        k = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(m, 0.003, 0.07) * v
        i = int(off * SR); out[i:i + m] += k[: n - i]
    return out * vel


# ---------------- arrangement ----------------
BPM = 72
BEAT = 60 / BPM
BAR = 4 * BEAT
# pedal D with moving upper harmony: Dm, Bb/D, Gm/D, A/D (tension)
HARM = [[50, 53, 57], [50, 53, 58], [50, 55, 58], [49, 52, 57]]
OST = [[50, 50, 50, 51, 50, 50, 53, 51], [50, 50, 50, 51, 50, 53, 51, 50],
       [50, 50, 55, 51, 50, 50, 53, 51], [49, 49, 52, 49, 50, 51, 50, 49]]
B1, B2, B3 = 12.5, 97.8, 177.4

music = np.zeros(N)
t = 0.0
bi = 0
while t < FOOT:
    sec = "hook" if t < B1 else "b" if t < B2 else "c" if t < B3 else "d"
    h = HARM[bi % 4]
    # low drone, one per bar (overlap-friendly)
    place(music, drone([26, 33], BAR * 1.05, 0.9 if sec == "hook" else 1.0, 450 if sec in ("hook", "b") else 750), t)
    place(music, drone(h, BAR * 1.05, 0.35 if sec == "hook" else 0.45, 900), t)
    if sec != "hook":
        for k, m in enumerate(OST[bi % 4]):
            v = (0.75 if k % 2 == 0 else 0.5) * (1.15 if sec == "d" else 1.0) * (0.85 if sec == "b" else 1.0)
            place(music, pluck(m, v), t + k * BEAT / 2)
            if sec == "d":
                place(music, pluck(m + 12, v * 0.35), t + k * BEAT / 2)
        for b in range(4):
            place(music, tock(0.5 if b == 0 else 0.32), t + b * BEAT)
    else:
        for b in range(4):
            place(music, tock(0.25), t + b * BEAT)
    if sec != "hook" and bi % 4 == 0:
        place(music, boom(0.6), t)
    if sec in ("c", "d") and bi % 2 == 0:
        place(music, tension([81, 82] if bi % 4 == 0 else [79, 81], BAR * 2, 0.22 if sec == "c" else 0.3), t)
    if sec == "d":
        place(music, heartbeat(0.8), t)
        place(music, heartbeat(0.6), t + 2 * BEAT)
    t += BAR
    bi += 1
# end card: final boom + sustained Dm with high tension, fading
place(music, boom(0.7, 3.0), FOOT)
place(music, drone([26, 33, 38], TOTAL - FOOT, 1.0, 600), FOOT)
place(music, drone([62, 65, 69], TOTAL - FOOT, 0.4, 1200), FOOT)
place(music, tension([81, 82], TOTAL - FOOT, 0.25), FOOT)
for k in range(int((TOTAL - FOOT) / BEAT)):
    place(music, tock(0.3 * (1 - k / 12)), FOOT + BEAT + k * BEAT)
# normalise by loudness (RMS) rather than peak, so booms do not make the bed too quiet
rms_m = np.sqrt(np.mean(music[: int(FOOT * SR)] ** 2)) + 1e-9
music *= db(-19) / rms_m
pk_m = np.max(np.abs(music))
if pk_m > db(-1):
    music *= db(-1) / pk_m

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
gain = gain * (1 - endm) + db(-4) * endm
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
NO_MUSIC = os.environ.get("NO_MUSIC") == "1"  # plain: dialogue + SFX only
mix = dfull + (0 if NO_MUSIC else st(music_out)) + st(sfx)
os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
write_wav(os.path.join(ROOT, "out", "music.wav"), st(music_out))
write_wav(os.path.join(ROOT, "out", "sfx.wav"), st(sfx))
pk = np.max(np.abs(mix))
print(f"raw mix peak {20*np.log10(pk):.2f} dBFS")
write_wav(os.path.join(ROOT, "out", "mix_raw.wav"), mix / max(1.0, pk / db(-1)))
