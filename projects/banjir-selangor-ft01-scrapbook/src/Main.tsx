import React from "react";
import { AbsoluteFill, Easing, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from "remotion";
import cues from "./cues.json";
import { C, Line, MarkerNote, PaperLine, Tape, clamp, exitLift, f, qf, tornClip, usePaperIn } from "./kit";
import { Board } from "./Board";

// ---------- Board windows (photo shrinks to make room for evidence) ----------
const WINDOWS: [number, number][] = (() => {
  const w = [...cues.infographics, ...cues.inserts.filter((x) => !(x as { overlay?: boolean }).overlay)].map((x) => [x.t0, x.t1] as [number, number]).sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [a, b] of w) {
    const last = out[out.length - 1];
    if (last && a - last[1] < 1.2) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
})();
const boardAmount = (frame: number) => {
  const fr = qf(frame);
  let v = 0;
  for (const [a, b] of WINDOWS) {
    v = Math.max(
      v,
      interpolate(fr, [f(a) - 8, f(a), f(b) - 2, f(b) + 6], [0, 1, 1, 0], { ...clamp, easing: Easing.inOut(Easing.cubic) })
    );
  }
  return v;
};

// ---------- Footage as a printed photo ----------
const CROP_Y = 80;
const CROP_H = 1480;
const FULL = { left: 44, top: 64, iw: 960, rot: -0.8, border: 16 };
const BOARD = { left: 54, top: 92, iw: 620, rot: -2.4, border: 12 };
const END = { left: 300, top: 150, iw: 440, rot: 2.2, border: 12 };

const Photo: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const endP = interpolate(qf(frame), [f(cues.footageDur), f(cues.footageDur) + 10], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const b = boardAmount(frame);
  const mix = (k: keyof typeof FULL) => {
    const base = FULL[k] + (BOARD[k] - FULL[k]) * b;
    return base + (END[k] - base) * endP;
  };
  const iw = mix("iw");
  const ih = (iw * CROP_H) / 1080;
  const border = mix("border");
  // inner punch (subtle reframing)
  const ps = cues.punches;
  let i = 0;
  for (let k = 0; k < ps.length; k++) if (ps[k].t <= t) i = k;
  const prev = i > 0 ? ps[i - 1].s : ps[0].s;
  const s = interpolate(frame, [f(ps[i].t), f(ps[i].t) + 5], [prev, ps[i].s], { ...clamp, easing: Easing.out(Easing.cubic) });
  const video = (
    <OffthreadVideo
      src={staticFile("media/main_original.mp4")}
      muted
      style={{
        position: "absolute",
        left: 0,
        top: (-CROP_Y * iw) / 1080,
        width: iw,
        height: (iw * 1920) / 1080,
        transform: `scale(${s})`,
        transformOrigin: "50% 34%",
      }}
    />
  );
  return (
    <div
      style={{
        position: "absolute",
        left: mix("left"),
        top: mix("top"),
        transform: `rotate(${mix("rot")}deg)`,
        padding: border,
        background: "#fdfbf6",
        boxShadow: "0 18px 40px rgba(50,35,10,0.28), 0 2px 4px rgba(0,0,0,0.15)",
      }}
    >
      <div style={{ position: "relative", width: iw, height: ih, overflow: "hidden", background: "#111" }}>
        {frame >= f(cues.footageDur) - 1 ? (
          <Img
            src={staticFile("media/lastframe.jpg")}
            style={{ position: "absolute", left: 0, top: (-CROP_Y * iw) / 1080, width: iw, height: (iw * 1920) / 1080 }}
          />
        ) : (
          video
        )}
      </div>
      <Tape style={{ left: -38, top: -14 }} rot={-32} />
      <Tape style={{ right: -38, top: -14 }} rot={30} />
    </div>
  );
};

// ---------- Notes (full layout) ----------
const Note: React.FC<{ n: (typeof cues.notes)[number]; idx: number }> = ({ n, idx }) => {
  const frame = useCurrentFrame();
  if (frame < f(n.t0) || frame > f(n.t1)) return null;
  const mk = (n as { marker?: { t: number; text: string; big?: boolean } }).marker;
  return (
    <AbsoluteFill style={exitLift(frame, n.t1)}>
      {mk && !mk.big && (
        <div style={{ position: "absolute", left: 90, top: 120 }}>
          <MarkerNote t={mk.t} text={mk.text} size={58} rot={-4} color={C.accent} style={{ textShadow: "0 2px 0 rgba(255,255,255,0.6)" }} />
        </div>
      )}
      <AbsoluteFill style={{ justifyContent: "flex-end", padding: "0 64px 330px" }}>
        {mk && mk.big && (
          <div style={{ alignSelf: "flex-start", background: C.sheet, clipPath: tornClip(idx * 13 + 5, 6, 20, "all"), padding: "16px 34px", transform: "rotate(-3deg)" }}>
            <MarkerNote t={mk.t} text={mk.text} size={104} rot={0} />
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {n.lines.map((l, i) => (
            <PaperLine key={i} line={l as Line} seed={idx * 5 + i} />
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Chapter labels ----------
const Chapter: React.FC<{ ch: (typeof cues.chapters)[number]; idx: number }> = ({ ch, idx }) => {
  const frame = useCurrentFrame();
  const p = usePaperIn(ch.t0);
  if (frame < f(ch.t0) || frame > f(ch.t1)) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", padding: "0 64px 330px", ...exitLift(frame, ch.t1) }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 18 }}>
        <div
          style={{
            background: C.accent,
            clipPath: tornClip(idx * 31 + 2, 6, 14, "all"),
            padding: "10px 26px 4px",
            transform: `rotate(-4deg) scale(${0.6 + 0.4 * p})`,
            opacity: Math.min(1, p * 2),
          }}
        >
          <span style={{ fontFamily: "MarkerSB", fontSize: 130, color: C.sheet, lineHeight: 1 }}>{ch.num}</span>
        </div>
        <div style={{ marginBottom: 12 }}>
          <PaperLine line={{ t: ch.t0 + 0.25, text: ch.label, size: "m" }} seed={idx + 40} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Newspaper clippings (supplied screenshots) ----------
const CLIP_W = 470;
const Clipping: React.FC<{ ins: (typeof cues.inserts)[number]; idx: number }> = ({ ins, idx }) => {
  const frame = useCurrentFrame();
  const p = usePaperIn(ins.t0);
  if (frame < f(ins.t0) || frame > f(ins.t1)) return null;
  const o = ins as { w?: number; top?: number; cropX?: number[] };
  const CW = o.w ?? CLIP_W;
  const cx = o.cropX ?? [0, ins.imgW];
  const sc = CW / (cx[1] - cx[0]);
  const h = (ins.crop[1] - ins.crop[0]) * sc;
  return (
    <div
      style={{
        position: "absolute",
        right: 40,
        top: o.top ?? 250,
        width: CW,
        transform: `translateX(${(1 - p) * 520}px) rotate(${3.5 + (1 - p) * 10}deg)`,
        ...exitLift(frame, ins.t1),
      }}
    >
      <div style={{ filter: "drop-shadow(0 14px 16px rgba(40,30,10,0.35))" }}>
        <div style={{ width: CW, height: h, overflow: "hidden", clipPath: tornClip(idx * 17 + 9, 9, 30, "all"), background: "#fff" }}>
          <Img src={staticFile(ins.src)} style={{ width: ins.imgW * sc, maxWidth: "none", display: "block", marginTop: -ins.crop[0] * sc, marginLeft: -cx[0] * sc }} />
        </div>
      </div>
      <Tape style={{ left: -58, top: -26 }} w={100} rot={-40} />
      <Tape style={{ right: -58, top: -26 }} w={100} rot={38} />
      {ins.label && <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
        <div style={{ background: C.sheet, clipPath: tornClip(idx * 23 + 4, 4, 12, "all"), padding: "6px 16px 4px", transform: "rotate(-1.5deg)", whiteSpace: "nowrap" }}>
          <MarkerNote t={ins.t0 + 0.5} text={`↑ ${ins.label}`} size={30} rot={0} color={C.ink} style={{ whiteSpace: "nowrap" }} />
        </div>
      </div>}
    </div>
  );
};

// ---------- End card ----------
const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const e = cues.endCard;
  if (frame < f(e.t0)) return null;
  const fadeOut = interpolate(frame, [f(e.t1) - 15, f(e.t1)], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ top: 860, bottom: 330, height: "auto", justifyContent: "center", padding: "0 64px", opacity: fadeOut }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <PaperLine line={{ ...(e.lines[0] as Line), size: "l" }} seed={70} />
        <PaperLine line={{ ...(e.lines[1] as Line), size: "m" }} seed={71} weight={800} />
      </div>
    </AbsoluteFill>
  );
};

export const Main: React.FC = () => {
  const frame = useCurrentFrame();
  const endFade = interpolate(frame, [f(cues.totalDur) - 15, f(cues.totalDur)], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <Img src={staticFile("paper.jpg")} style={{ position: "absolute", width: 1080, height: 1920 }} />
      <AbsoluteFill style={{ opacity: endFade }}>
        <Photo />
      </AbsoluteFill>
      {cues.notes.map((n, i) => (
        <Note key={`n${i}`} n={n} idx={i} />
      ))}
      {cues.chapters.map((c, i) => (
        <Chapter key={`c${i}`} ch={c} idx={i} />
      ))}
      <Board />
      {cues.inserts.map((ins, i) => (
        <Clipping key={`i${i}`} ins={ins} idx={i} />
      ))}
      <EndCard />
    </AbsoluteFill>
  );
};
