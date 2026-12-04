import React from "react";
import {
  AbsoluteFill,
  Easing,
  Freeze,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import cues from "./cues.json";
import { C, FONT, FPS, f, Line, RevealLine, exitStyle } from "./common";
import { Infographic } from "./Infographics";

// ---- Footage with punch-ins ----
const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const ps = cues.punches;
  let i = 0;
  for (let k = 0; k < ps.length; k++) if (ps[k].t <= t) i = k;
  const prev = i > 0 ? ps[i - 1].s : ps[0].s;
  const cur = ps[i].s;
  const s = interpolate(frame, [f(ps[i].t), f(ps[i].t) + 4], [prev, cur], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return (
    <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: "50% 30%" }}>
      <OffthreadVideo src={staticFile("media/main_graded.mp4")} muted style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};

// Bottom readability gradient, shown while any text block is active.
const BottomShade: React.FC = () => {
  const frame = useCurrentFrame();
  const blocks = [...cues.kws, ...cues.chapters, ...cues.infographics].map((b) => [f(b.t0), f(b.t1)]);
  let o = 0;
  for (const [a, b] of blocks) {
    o = Math.max(
      o,
      interpolate(frame, [a - 4, a + 4, b - 2, b + 8], [0, 1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    );
  }
  return (
    <AbsoluteFill
      style={{
        opacity: o,
        background: "linear-gradient(to top, rgba(25,25,33,0.92) 0%, rgba(25,25,33,0.75) 28%, rgba(25,25,33,0) 52%)",
      }}
    />
  );
};

// ---- Keyword blocks ----
const KwBlock: React.FC<{ kw: (typeof cues.kws)[number] }> = ({ kw }) => {
  const frame = useCurrentFrame();
  if (frame < f(kw.t0) || frame > f(kw.t1)) return null;
  const header = (kw as { header?: string }).header;
  const hp = interpolate(frame, [f(kw.t0), f(kw.t0) + 6], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", padding: "0 84px 330px", ...exitStyle(frame, kw.t1) }}>
      {header && (
        <div
          style={{
            alignSelf: "flex-start",
            marginBottom: 18,
            padding: "8px 18px",
            background: C.accent,
            color: C.bg,
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: 34,
            letterSpacing: 1,
            opacity: hp,
            transform: `translateX(${(1 - hp) * -30}px)`,
          }}
        >
          {header}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {kw.lines.map((l, i) => (
          <RevealLine key={i} line={l as Line} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

// ---- Chapter cards ----
const Chapter: React.FC<{ ch: (typeof cues.chapters)[number] }> = ({ ch }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < f(ch.t0) || frame > f(ch.t1)) return null;
  const p = spring({ frame: frame - f(ch.t0), fps, config: { damping: 16, stiffness: 160 } });
  const bar = interpolate(frame - f(ch.t0), [0, 10], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", padding: "0 84px 330px", ...exitStyle(frame, ch.t1) }}>
      <div style={{ overflow: "hidden" }}>
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 230,
            lineHeight: 0.9,
            letterSpacing: -10,
            color: C.accent,
            transform: `translateY(${(1 - p) * 100}%)`,
          }}
        >
          {ch.num}
        </div>
      </div>
      <div style={{ height: 8, width: 160 * bar, background: C.accent, margin: "18px 0 22px" }} />
      <RevealLine line={{ t: ch.t0 + 0.15, text: ch.label, size: "m" }} />
      <div style={{ display: "flex", gap: 14, marginTop: 22, flexWrap: "wrap" }}>
        {(ch.subs as { t: number; text: string }[]).map((s, i) => {
          const o = interpolate(frame, [f(s.t), f(s.t) + 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div
              key={i}
              style={{
                opacity: o,
                transform: `translateY(${(1 - o) * 20}px)`,
                border: `3px solid ${C.text}`,
                padding: "6px 16px",
                fontFamily: FONT,
                fontWeight: 800,
                fontSize: 36,
                color: C.text,
              }}
            >
              {s.text}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---- Screenshot inserts: small card over the footage (speaker stays visible) ----
const insertPresence = (frame: number) => {
  let v = 0;
  for (const ins of cues.inserts) {
    v = Math.max(
      v,
      interpolate(frame, [f(ins.t0) - 2, f(ins.t0) + 6, f(ins.t1) - 6, f(ins.t1) + 2], [0, 1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    );
  }
  return v;
};

const CARD_W = 580;
const Insert: React.FC<{ ins: (typeof cues.inserts)[number] }> = ({ ins }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = f(ins.t0);
  const b = f(ins.t1);
  if (frame < a - 2 || frame > b + 2) return null;
  const inP = spring({ frame: frame - a, fps, config: { damping: 15, stiffness: 150, mass: 0.8 } });
  const outP = interpolate(frame, [b - 7, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const push = interpolate(frame, [a, b], [1.0, 1.04]);
  const sc = CARD_W / ins.imgW;
  const cardH = (ins.crop[1] - ins.crop[0]) * sc;
  const tagP = interpolate(frame, [a + 5, a + 11], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const x = (1 - inP) * 700 + outP * 760;
  const rot = 3 * inP - 8 * (1 - inP) + outP * 6;
  return (
    <AbsoluteFill>
      {/* soft shade so the card reads, footage still visible */}
      <AbsoluteFill
        style={{
          opacity: Math.min(inP, 1 - outP),
          background: "linear-gradient(to top, rgba(25,25,33,0.65) 0%, rgba(25,25,33,0.25) 45%, rgba(25,25,33,0) 60%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 70,
          bottom: 330,
          width: CARD_W,
          transform: `translateX(${x}px) rotate(${rot}deg) scale(${push})`,
          transformOrigin: "right bottom",
        }}
      >
        <div
          style={{
            alignSelf: "flex-start",
            display: "inline-block",
            marginBottom: 14,
            padding: "8px 18px",
            background: C.accent,
            color: C.bg,
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 38,
            letterSpacing: 1,
            opacity: tagP,
          }}
        >
          {ins.tag}
        </div>
        <div
          style={{
            width: CARD_W,
            height: cardH,
            overflow: "hidden",
            borderRadius: 14,
            border: `6px solid ${C.text}`,
            boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
            background: C.text,
          }}
        >
          <Img src={staticFile(ins.src)} style={{ width: CARD_W, display: "block", marginTop: -ins.crop[0] * sc }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---- End card (CTA) ----
const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const e = cues.endCard;
  if (frame < f(e.t0)) return null;
  const o = interpolate(frame, [f(e.t0), f(e.t0) + 8], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [f(e.t1) - 15, f(e.t1)], [1, 0], { extrapolateLeft: "clamp" });
  const bar = interpolate(frame, [f(e.t0) + 4, f(e.t0) + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ opacity: o * fadeOut }}>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill style={{ opacity: 0.18, filter: "blur(24px)", transform: "scale(1.1)" }}>
        <Freeze frame={f(cues.footageDur) - 3}>
          <OffthreadVideo src={staticFile("media/main_graded.mp4")} muted style={{ width: "100%", height: "100%" }} />
        </Freeze>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", padding: "0 96px" }}>
        <div style={{ height: 10, width: 200 * bar, background: C.accent, marginBottom: 44 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <RevealLine line={{ ...(e.lines[0] as Line), size: "m" }} weight={900} />
          <RevealLine line={{ ...(e.lines[1] as Line), size: "s" }} weight={400} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Main: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {frame < f(cues.footageDur) && <Footage />}
      <AbsoluteFill style={{ opacity: 1 - insertPresence(frame) }}>
        <BottomShade />
        {cues.chapters.map((c, i) => (
          <Chapter key={`c${i}`} ch={c} />
        ))}
        {cues.kws.map((k, i) => (
          <KwBlock key={`k${i}`} kw={k} />
        ))}
        {cues.infographics.map((g, i) => (
          <Infographic key={`g${i}`} g={g} />
        ))}
      </AbsoluteFill>
      {cues.inserts.map((ins, i) => (
        <Insert key={`i${i}`} ins={ins} />
      ))}
      <EndCard />
    </AbsoluteFill>
  );
};
