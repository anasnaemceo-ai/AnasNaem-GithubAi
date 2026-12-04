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
import { loadFont } from "@remotion/fonts";
import cues from "./cues.json";

// ---- Theme (temporary — no brand assets supplied) ----
export const C = { bg: "#191921", text: "#ffffff", accent: "#c9ff45" };
const FONT = "InterVGC";
for (const w of ["400", "800", "900"]) {
  loadFont({ family: FONT, url: staticFile(`inter-latin-${w}-normal.woff2`), weight: w });
}

const FPS = cues.fps;
const f = (t: number) => Math.round(t * FPS);
const SIZES: Record<string, number> = { xl: 150, l: 100, m: 66, s: 48 };

type Line = { t: number; text: string; size: string; hit?: boolean };

// "*word*" -> accent colour
const Rich: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split("*").map((part, i) =>
      i % 2 === 1 ? (
        <span key={i} style={{ color: C.accent }}>{part}</span>
      ) : (
        <span key={i}>{part}</span>
      )
    )}
  </>
);

// Masked line reveal: slides up from behind a mask, optional scale "hit".
const RevealLine: React.FC<{ line: Line; align?: "left" | "center"; weight?: number }> = ({
  line,
  align = "left",
  weight = 900,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = f(line.t);
  if (frame < start) return null;
  const p = spring({ frame: frame - start, fps, config: { damping: 18, stiffness: 180, mass: 0.7 } });
  const y = interpolate(p, [0, 1], [110, 0]);
  const hit = line.hit
    ? interpolate(frame - start, [0, 4, 12], [1.0, 1.07, 1.0], { extrapolateRight: "clamp" })
    : 1;
  const size = SIZES[line.size] ?? 66;
  return (
    <div style={{ clipPath: "inset(-40% -30% 0 -30%)", paddingBottom: size * 0.08 }}>
      <div
        style={{
          transform: `translateY(${y}%) scale(${hit})`,
          transformOrigin: align === "left" ? "left center" : "center",
          fontFamily: FONT,
          fontWeight: weight,
          fontSize: size,
          lineHeight: 1.02,
          letterSpacing: size > 90 ? -3 : -1,
          color: C.text,
          textAlign: align,
          textShadow: "0 4px 24px rgba(0,0,0,0.45)",
        }}
      >
        <Rich text={line.text} />
      </div>
    </div>
  );
};

const exitStyle = (frame: number, t1: number): React.CSSProperties => {
  const e = interpolate(frame, [f(t1) - 6, f(t1)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  return { opacity: 1 - e, transform: `translateY(${-40 * e}px)` };
};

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
      <OffthreadVideo src={staticFile("media/main_proxy.mp4")} muted style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};

// Bottom readability gradient, shown while any text block is active.
const BottomShade: React.FC = () => {
  const frame = useCurrentFrame();
  const blocks = [...cues.kws, ...cues.chapters].map((b) => [f(b.t0), f(b.t1)]);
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
        {ch.subs.map((s, i) => {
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

// ---- Screenshot inserts (full takeover; speaker audio continues) ----
const Insert: React.FC<{ ins: (typeof cues.inserts)[number] }> = ({ ins }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = f(ins.t0);
  const b = f(ins.t1);
  if (frame < a || frame > b) return null;
  const inP = ins.t0 === 0 ? 1 : spring({ frame: frame - a, fps, config: { damping: 20, stiffness: 170 } });
  const outP = interpolate(frame, [b - 6, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const push = interpolate(frame, [a, b], [1.0, 1.05]);
  const tagP = interpolate(frame, [a + 4, a + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: 1 - outP }}>
      <AbsoluteFill style={{ background: C.bg, opacity: Math.min(1, inP * 1.4) }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 110 }}>
        <Img
          src={staticFile(ins.src)}
          style={{
            width: 900,
            borderRadius: 18,
            boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
            transform: `translateY(${(1 - inP) * 380 - outP * 120}px) scale(${push * interpolate(inP, [0, 1], [0.92, 1])})`,
          }}
        />
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: 150,
          left: 90,
          padding: "10px 22px",
          background: C.accent,
          color: C.bg,
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 44,
          letterSpacing: 1,
          opacity: tagP,
          transform: `translateX(${(1 - tagP) * -40}px)`,
        }}
      >
        {ins.tag}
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
          <OffthreadVideo src={staticFile("media/main_proxy.mp4")} muted style={{ width: "100%", height: "100%" }} />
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
      <BottomShade />
      {cues.chapters.map((c, i) => (
        <Chapter key={`c${i}`} ch={c} />
      ))}
      {cues.kws.map((k, i) => (
        <KwBlock key={`k${i}`} kw={k} />
      ))}
      {cues.inserts.map((ins, i) => (
        <Insert key={`i${i}`} ins={ins} />
      ))}
      <EndCard />
    </AbsoluteFill>
  );
};
