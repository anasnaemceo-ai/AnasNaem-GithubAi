import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, f, Line, RevealLine, Rich, exitStyle } from "./common";

// Infographic layer. All content comes from the speaker's own words (see cues.json).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type G = any;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const useAppear = (t: number, dur = 8) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [f(t), f(t) + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
};
const useSpring = (t: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame < f(t) ? 0 : spring({ frame: frame - f(t), fps, config: { damping: 16, stiffness: 170, mass: 0.7 } });
};
const inRanges = (t: number, rs: number[][]) => rs.some(([a, b]) => t >= a && t < b);

const Frame: React.FC<{ g: G; children: React.ReactNode }> = ({ g, children }) => {
  const frame = useCurrentFrame();
  if (frame < f(g.t0) || frame > f(g.t1)) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", padding: "0 84px 330px", ...exitStyle(frame, g.t1) }}>
      {children}
    </AbsoluteFill>
  );
};

// Shows only the most recent caption whose time has passed.
const CaptionSwap: React.FC<{ caps: Line[]; minHeight?: number }> = ({ caps, minHeight = 0 }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  let cur: Line | null = null;
  for (const c of caps) if (c.t <= t) cur = c;
  return (
    <div style={{ minHeight, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      {cur && <RevealLine key={cur.t} line={cur} />}
    </div>
  );
};

const Pill: React.FC<{ text: string; t: number }> = ({ text, t }) => {
  const p = useAppear(t, 6);
  return (
    <div
      style={{
        alignSelf: "flex-start",
        marginBottom: 22,
        padding: "8px 18px",
        background: C.accent,
        color: C.bg,
        fontFamily: FONT,
        fontWeight: 800,
        fontSize: 34,
        letterSpacing: 1,
        opacity: p,
        transform: `translateX(${(1 - p) * -30}px)`,
      }}
    >
      {text}
    </div>
  );
};

// 1. Who handles what — 3 columns
const Jurisdiction: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <Frame g={g}>
      <CaptionSwap caps={g.captions} minHeight={80} />
      <div style={{ display: "flex", gap: 16, marginTop: 18, alignItems: "stretch" }}>
        {g.cols.map((col: G, i: number) => {
          const p = useSpring(col.t);
          const hl = inRanges(t, col.hl);
          return (
            <div
              key={i}
              style={{
                flex: 1,
                minHeight: 330,
                border: `4px solid ${hl ? C.accent : "rgba(255,255,255,0.35)"}`,
                background: hl ? "rgba(201,255,69,0.10)" : "rgba(25,25,33,0.55)",
                opacity: p,
                transform: `translateY(${(1 - p) * 60}px)`,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  background: hl ? C.accent : "transparent",
                  color: hl ? C.bg : C.text,
                  fontFamily: FONT,
                  fontWeight: 900,
                  fontSize: col.title.length > 8 ? 34 : 44,
                  lineHeight: 1.05,
                  padding: "14px 14px",
                  minHeight: 106,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {col.title}
              </div>
              <div style={{ padding: "14px 14px", display: "flex", flexDirection: "column", gap: 14 }}>
                {col.items.map((it: G, j: number) => {
                  const q = useAppear(it.t, 7);
                  return (
                    <div
                      key={j}
                      style={{
                        opacity: q,
                        transform: `translateX(${(1 - q) * -20}px)`,
                        fontFamily: FONT,
                        fontWeight: 800,
                        fontSize: 30,
                        lineHeight: 1.12,
                        color: C.text,
                        borderLeft: `5px solid ${C.accent}`,
                        paddingLeft: 10,
                      }}
                    >
                      {it.text}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </Frame>
  );
};

// 2. Timeline
const Timeline: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const W = 912;
  const line = interpolate(frame, [f(g.t0), f(g.t0) + 14], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const span = interpolate(frame, [f(g.span.t), f(g.span.t) + 24], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const spanLabel = useAppear(g.span.t + 0.5, 8);
  const Y = 120; // line y inside the svg block
  return (
    <Frame g={g}>
      <CaptionSwap caps={g.captions} minHeight={110} />
      <div style={{ position: "relative", width: W, height: 260, marginTop: 26 }}>
        {/* base line */}
        <div style={{ position: "absolute", left: 0, top: Y - 3, height: 6, width: W * line, background: "rgba(255,255,255,0.55)" }} />
        {/* 18-year span */}
        <div
          style={{
            position: "absolute",
            left: W * g.span.from,
            top: Y - 7,
            height: 14,
            width: W * (g.span.to - g.span.from) * span,
            background: C.accent,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: W * g.span.from,
            width: W * (g.span.to - g.span.from),
            top: Y + 62,
            textAlign: "center",
            opacity: 0,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: W * ((g.span.from + g.span.to) / 2) - 120,
            width: 240,
            top: Y - 64,
            textAlign: "center",
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 30,
            color: C.accent,
            opacity: spanLabel,
            letterSpacing: 1,
          }}
        >
          ◀ {g.span.label} ▶
        </div>
        {g.nodes.map((n: G, i: number) => {
          const p = useSpring(n.t);
          const pulse = n.pulse && frame > f(n.t) ? 1 + 0.18 * Math.abs(Math.sin((frame - f(n.t)) / 7)) : 1;
          const x = W * n.x;
          const alignLeft = n.x < 0.15;
          const alignRight = n.x > 0.85;
          const textStyle: React.CSSProperties = {
            position: "absolute",
            width: 200,
            left: alignLeft ? x - 12 : alignRight ? x - 188 : x - 100,
            whiteSpace: "pre-line",
            textAlign: alignLeft ? "left" : alignRight ? "right" : "center",
            fontFamily: FONT,
            opacity: p,
          };
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  position: "absolute",
                  left: x - 15,
                  top: Y - 15,
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  background: n.fail ? C.bg : C.accent,
                  border: `5px solid ${n.fail ? C.text : C.accent}`,
                  transform: `scale(${p * pulse})`,
                }}
              />
              {n.fail && (
                <div style={{ position: "absolute", left: x - 15, top: Y - 24, width: 30, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: 34, color: C.text, opacity: p }}>
                  ✕
                </div>
              )}
              <div style={{ ...textStyle, top: Y + 30, fontWeight: 900, fontSize: 38, color: C.text, whiteSpace: "nowrap", transform: `translateY(${(1 - p) * 20}px)` }}>
                {n.label}
              </div>
              <div style={{ ...textStyle, top: Y + 76, fontWeight: 400, fontSize: 30, lineHeight: 1.1, color: "rgba(255,255,255,0.88)", transform: `translateY(${(1 - p) * 20}px)` }}>
                {n.cap}
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </Frame>
  );
};

// 3. Counter + failure flow
const Counter: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const v = interpolate(frame, [f(g.tc), f(g.tc + g.dur)], [0, g.value], { ...clamp, easing: Easing.out(Easing.cubic) });
  const lab = useAppear(g.t0, 6);
  const shrink = interpolate(frame, [f(g.flow[0].t), f(g.flow[0].t) + 10], [1, 0.72], clamp);
  return (
    <Frame g={g}>
      <div style={{ transform: `scale(${shrink})`, transformOrigin: "left bottom", marginBottom: 18 * shrink }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 48, color: C.text, opacity: lab, letterSpacing: 2 }}>{g.label}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18, opacity: frame >= f(g.tc) ? 1 : 0 }}>
          <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: 210, color: C.accent, letterSpacing: -8, lineHeight: 0.95, fontVariantNumeric: "tabular-nums" }}>
            {Math.round(v)}
          </span>
          <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: 80, color: C.text }}>{g.unit}</span>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {g.flow.map((s: G, i: number) => {
          const p = useSpring(s.t);
          const arrow = i > 0 ? useAppear(s.t - 0.1, 6) : 0;
          return (
            <React.Fragment key={i}>
              {i > 0 && (
                <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 44, color: C.text, opacity: arrow }}>→</div>
              )}
              <div
                style={{
                  flex: 1,
                  minHeight: 150,
                  padding: "14px 12px",
                  border: `4px solid ${s.fail ? C.accent : C.text}`,
                  background: s.fail ? C.accent : "rgba(25,25,33,0.6)",
                  color: s.fail ? C.bg : C.text,
                  fontFamily: FONT,
                  fontWeight: 900,
                  fontSize: 34,
                  lineHeight: 1.08,
                  whiteSpace: "pre-line",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  opacity: p,
                  transform: `scale(${0.85 + 0.15 * p})`,
                }}
              >
                {s.fail ? "✕ " : ""}
                {s.text}
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </Frame>
  );
};

// 4. Checklist
const Check: React.FC<{ t: number }> = ({ t }) => {
  const frame = useCurrentFrame();
  const d = interpolate(frame, [f(t), f(t) + 8], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <svg width={56} height={56} viewBox="0 0 56 56" style={{ flexShrink: 0 }}>
      <rect x={3} y={3} width={50} height={50} fill="none" stroke={C.text} strokeWidth={5} />
      <path d="M13 29 L24 40 L44 16" fill="none" stroke={C.accent} strokeWidth={8} strokeLinecap="square" pathLength={1} strokeDasharray={1} strokeDashoffset={d} />
    </svg>
  );
};
const Checklist: React.FC<{ g: G }> = ({ g }) => (
  <Frame g={g}>
    <Pill text={g.header} t={g.t0} />
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {g.items.map((it: G, i: number) => {
        const p = useAppear(it.t - 0.15, 7);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 22, opacity: 0.25 + 0.75 * p }}>
            <Check t={it.t} />
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 42, lineHeight: 1.1, color: C.text }}>{it.text}</div>
          </div>
        );
      })}
    </div>
  </Frame>
);

// 5. Balance scale
const Balance: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const level = frame < f(g.tl) ? 0 : spring({ frame: frame - f(g.tl), fps, config: { damping: 9, stiffness: 90 } });
  const ang = -14 * (1 - level);
  const appear = useAppear(g.t0, 8);
  const W = 640;
  const H = 300;
  const cx = W / 2;
  const top = 40;
  const arm = 250;
  const rad = (ang * Math.PI) / 180;
  const lx = cx - arm * Math.cos(rad);
  const ly = top - arm * Math.sin(rad);
  const rx = cx + arm * Math.cos(rad);
  const ry = top + arm * Math.sin(rad);
  const Pan = ({ x, y, label }: { x: number; y: number; label: string }) => (
    <g>
      <line x1={x} y1={y} x2={x - 70} y2={y + 110} stroke={C.text} strokeWidth={4} />
      <line x1={x} y1={y} x2={x + 70} y2={y + 110} stroke={C.text} strokeWidth={4} />
      <path d={`M ${x - 95} ${y + 110} L ${x + 95} ${y + 110} L ${x + 70} ${y + 140} L ${x - 70} ${y + 140} Z`} fill={C.accent} />
      <text x={x} y={y + 186} textAnchor="middle" fill={C.text} fontFamily={FONT} fontWeight={900} fontSize={label.length > 8 ? 30 : 36}>
        {label}
      </text>
    </g>
  );
  return (
    <Frame g={g}>
      <CaptionSwap caps={g.captions.slice(0, 1)} minHeight={100} />
      <svg width={W} height={H} viewBox={`0 -20 ${W} ${H}`} style={{ alignSelf: "center", opacity: appear, marginTop: 10, overflow: "visible" }}>
        <line x1={cx} y1={top} x2={cx} y2={H - 30} stroke={C.text} strokeWidth={8} />
        <rect x={cx - 70} y={H - 34} width={140} height={10} fill={C.text} />
        <line x1={lx} y1={ly} x2={rx} y2={ry} stroke={C.text} strokeWidth={8} strokeLinecap="round" />
        <circle cx={cx} cy={top} r={12} fill={C.accent} />
        <Pan x={lx} y={ly} label={g.left} />
        <Pan x={rx} y={ry} label={g.right} />
      </svg>
      <div style={{ marginTop: 50 }}>
        <RevealLine line={g.captions[1]} />
      </div>
    </Frame>
  );
};

// 6. Three-step flow
const Flow3: React.FC<{ g: G }> = ({ g }) => (
  <Frame g={g}>
    <Pill text={g.header} t={g.t0} />
    <div style={{ display: "flex", alignItems: "stretch", gap: 8 }}>
      {g.steps.map((s: G, i: number) => {
        const p = useSpring(s.t);
        const arrow = i > 0 ? useAppear(s.t - 0.1, 5) : 0;
        return (
          <React.Fragment key={i}>
            {i > 0 && (
              <div style={{ alignSelf: "center", fontFamily: FONT, fontWeight: 900, fontSize: 50, color: C.accent, opacity: arrow }}>→</div>
            )}
            <div
              style={{
                flex: 1,
                border: `4px solid ${p > 0.01 ? C.accent : "rgba(255,255,255,0.3)"}`,
                background: p > 0.01 ? "rgba(201,255,69,0.12)" : "rgba(25,25,33,0.5)",
                padding: "18px 12px 20px",
                textAlign: "center",
                transform: `translateY(${(1 - p) * 30}px)`,
              }}
            >
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 30, color: C.accent, opacity: 0.4 + 0.6 * p }}>0{i + 1}</div>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 64, color: C.text, letterSpacing: -1, opacity: 0.35 + 0.65 * p }}>{s.text}</div>
              <div style={{ fontFamily: FONT, fontWeight: 400, fontSize: 26, color: C.text, opacity: p, marginTop: 6, lineHeight: 1.15 }}>
                <Rich text={s.sub} />
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  </Frame>
);

export const Infographic: React.FC<{ g: G }> = ({ g }) => {
  switch (g.type) {
    case "jurisdiction":
      return <Jurisdiction g={g} />;
    case "timeline":
      return <Timeline g={g} />;
    case "counter":
      return <Counter g={g} />;
    case "checklist":
      return <Checklist g={g} />;
    case "balance":
      return <Balance g={g} />;
    case "flow3":
      return <Flow3 g={g} />;
    default:
      return null;
  }
};
