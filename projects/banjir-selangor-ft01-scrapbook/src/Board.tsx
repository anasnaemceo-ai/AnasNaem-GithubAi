import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, Easing } from "remotion";
import cues from "./cues.json";
import { C, DrawPath, Line, MARKER, MarkerNote, PaperLine, SANS, Tape, clamp, exitLift, f, rnd, tornClip, useDraw, usePaperIn } from "./kit";

// Evidence board panels. Every label comes from the speaker's own words (cues.json).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type G = any;
const inRanges = (t: number, rs: number[][]) => rs.some(([a, b]) => t >= a && t < b);

const Panel: React.FC<{ g: G; children: React.ReactNode }> = ({ g, children }) => {
  const frame = useCurrentFrame();
  if (frame < f(g.t0) || frame > f(g.t1)) return null;
  return (
    <AbsoluteFill style={{ top: 1000, bottom: 330, height: "auto", justifyContent: "center", padding: "0 64px", ...exitLift(frame, g.t1) }}>{children}</AbsoluteFill>
  );
};

const HeadSwap: React.FC<{ lines: Line[]; seed: number; minHeight?: number }> = ({ lines, seed, minHeight = 0 }) => {
  const frame = useCurrentFrame();
  let cur = -1;
  lines.forEach((l, i) => {
    if (f(l.t) <= frame) cur = i;
  });
  return (
    <div style={{ minHeight, display: "flex", flexDirection: "column", justifyContent: "flex-end", marginBottom: 18 }}>
      {cur >= 0 && <PaperLine key={cur} line={lines[cur]} seed={seed + cur} />}
    </div>
  );
};

const Sheet: React.FC<{ seed: number; rot: number; t: number; style?: React.CSSProperties; children: React.ReactNode; tape?: boolean; bg?: string }> = ({
  seed,
  rot,
  t,
  style,
  children,
  tape = true,
  bg = C.sheet,
}) => {
  const p = usePaperIn(t);
  return (
    <div
      style={{
        position: "relative",
        filter: "drop-shadow(0 8px 10px rgba(40,30,10,0.25))",
        transform: `translateY(${(1 - p) * 60}px) rotate(${rot + (1 - p) * 4}deg)`,
        opacity: p > 0 ? 1 : 0,
        ...style,
      }}
    >
      <div style={{ background: bg, clipPath: tornClip(seed, 5, 18, "all"), height: "100%", padding: "22px 18px" }}>{children}</div>
      {tape && <Tape style={{ left: "50%", top: -16, marginLeft: -50 }} w={100} rot={rnd(seed)() * 8 - 4} />}
    </div>
  );
};

// 1. Who handles what — three index cards
const Jurisdiction: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <Panel g={g}>
      <HeadSwap lines={g.head} seed={100} />
      <div style={{ display: "flex", gap: 18, alignItems: "stretch", height: 380 }}>
        {g.cols.map((col: G, i: number) => {
          const hl = inRanges(t, col.hl);
          return (
            <Sheet key={i} seed={200 + i * 7} rot={[-2, 1.2, -1][i]} t={col.t} style={{ flex: 1 }}>
              <div
                style={{
                  fontFamily: SANS,
                  fontWeight: 900,
                  fontSize: col.title.length > 8 ? 38 : 54,
                  lineHeight: 1.0,
                  color: hl ? C.accent : C.ink,
                  minHeight: 84,
                  position: "relative",
                }}
              >
                {col.title}
              </div>
              <div style={{ height: 5, background: hl ? C.accent : "rgba(34,33,31,0.25)", margin: "10px 0 14px", borderRadius: 3 }} />
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {col.items.map((it: G, j: number) => {
                  const q = usePaperIn(it.t);
                  return (
                    <div key={j} style={{ fontFamily: SANS, fontWeight: 800, fontSize: 33, lineHeight: 1.12, color: C.ink, opacity: q > 0 ? 1 : 0, transform: `translateX(${(1 - q) * -16}px)` }}>
                      – {it.text}
                    </div>
                  );
                })}
              </div>
            </Sheet>
          );
        })}
      </div>
      <div style={{ marginTop: 26, minHeight: 60 }}>
        <MarkerNote t={g.marker.t} text={`↑ ${g.marker.text}`} size={46} rot={-1.5} />
      </div>
    </Panel>
  );
};

// 2. Timeline drawn on the board
const Timeline: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const W = 952;
  const Y = 110;
  const span = useDraw(g.span.t, 20);
  return (
    <Panel g={g}>
      <HeadSwap lines={g.head} seed={120} minHeight={110} />
      <div style={{ position: "relative", width: W, height: 290 }}>
        <svg width={W} height={290} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <DrawPath d={`M 4 ${Y} C ${W * 0.3} ${Y - 5}, ${W * 0.6} ${Y + 5}, ${W - 4} ${Y - 2}`} t={g.t0} dur={14} width={6} />
          {/* 18-year bracket */}
          <path
            d={`M ${W * g.span.from} ${Y - 34} L ${W * g.span.from} ${Y - 50} L ${W * g.span.to} ${Y - 50} L ${W * g.span.to} ${Y - 34}`}
            fill="none"
            stroke={C.accent}
            strokeWidth={6}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - span}
          />
        </svg>
        <div
          style={{
            position: "absolute",
            left: W * ((g.span.from + g.span.to) / 2) - 120,
            width: 240,
            top: Y - 104,
            textAlign: "center",
            fontFamily: MARKER,
            fontSize: 40,
            color: C.accent,
            opacity: span > 0.6 ? 1 : 0,
          }}
        >
          {g.span.label}
        </div>
        {g.nodes.map((n: G, i: number) => {
          const p = usePaperIn(n.t);
          const pulse = n.pulse && frame > f(n.t) ? 1 + 0.15 * Math.abs(Math.sin((frame - f(n.t)) / 8)) : 1;
          const x = W * n.x;
          const al = n.x < 0.15 ? "left" : n.x > 0.85 ? "right" : "center";
          const box: React.CSSProperties = {
            position: "absolute",
            width: 210,
            left: al === "left" ? x - 10 : al === "right" ? x - 200 : x - 105,
            textAlign: al,
            opacity: p > 0 ? 1 : 0,
            transform: `translateY(${(1 - p) * 18}px)`,
          };
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  position: "absolute",
                  left: x - 17,
                  top: Y - 17,
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  background: n.fail ? C.sheet : C.accent,
                  border: `5px solid ${C.ink}`,
                  transform: `scale(${p * pulse})`,
                }}
              />
              {n.fail && p > 0 && (
                <svg width={60} height={60} style={{ position: "absolute", left: x - 30, top: Y - 30, overflow: "visible" }}>
                  <DrawPath d="M 8 8 L 52 52" t={n.t + 0.1} dur={5} color={C.accent} width={8} />
                  <DrawPath d="M 52 8 L 8 52" t={n.t + 0.3} dur={5} color={C.accent} width={8} />
                </svg>
              )}
              <div style={{ ...box, top: Y + 34, fontFamily: SANS, fontWeight: 900, fontSize: 44, color: C.ink, whiteSpace: "nowrap" }}>{n.label}</div>
              <div style={{ ...box, top: Y + 90, fontFamily: MARKER, fontSize: 36, lineHeight: 1.1, color: C.accent, whiteSpace: "pre-line" }}>{n.cap}</div>
            </React.Fragment>
          );
        })}
      </div>
    </Panel>
  );
};

// 3. Contract figure + failure sequence
const Counter: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const v = interpolate(frame, [f(g.tc), f(g.tc + g.dur)], [0, g.value], { ...clamp, easing: Easing.out(Easing.cubic) });
  const ring = useDraw(g.tc + g.dur, 12);
  return (
    <Panel g={g}>
      <Sheet seed={300} rot={-1.5} t={g.t0} style={{ alignSelf: "flex-start", marginBottom: 34 }} tape={true}>
        <div style={{ padding: "0 20px", position: "relative" }}>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 40, color: C.ink }}>{g.label}</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16, position: "relative" }}>
            <span style={{ fontFamily: SANS, fontWeight: 900, fontSize: 200, color: C.ink, letterSpacing: -6, lineHeight: 0.95, fontVariantNumeric: "tabular-nums", minWidth: 390 }}>
              {frame >= f(g.tc) ? Math.round(v) : ""}
            </span>
            <span style={{ fontFamily: SANS, fontWeight: 900, fontSize: 64, color: C.ink }}>{g.unit}</span>
            <svg width={470} height={250} viewBox="0 0 420 200" preserveAspectRatio="none" style={{ position: "absolute", left: -40, top: -30, overflow: "visible" }}>
              <path
                d="M 40 110 C 30 30, 330 10, 380 80 C 420 150, 200 200, 70 170 C 20 155, 30 120, 60 100"
                fill="none"
                stroke={C.accent}
                strokeWidth={7}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - ring}
              />
            </svg>
          </div>
        </div>
      </Sheet>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        {g.flow.map((s: G, i: number) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <div style={{ fontFamily: MARKER, fontSize: 56, color: C.accent, opacity: frame >= f(s.t) - 3 ? 1 : 0 }}>→</div>
            )}
            <Sheet seed={310 + i * 5} rot={[2, -1.5, 1.5][i]} t={s.t} style={{ flex: 1, height: 190 }} bg={s.fail ? C.accent : C.sheet}>
              <div
                style={{
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  fontFamily: SANS,
                  fontWeight: 900,
                  fontSize: 40,
                  lineHeight: 1.06,
                  whiteSpace: "pre-line",
                  color: s.fail ? C.sheet : C.ink,
                }}
              >
                {s.text}
              </div>
            </Sheet>
          </React.Fragment>
        ))}
      </div>
    </Panel>
  );
};

// 4. Checklist on a notepad sheet
const Checklist: React.FC<{ g: G }> = ({ g }) => (
  <Panel g={g}>
    <Sheet seed={400} rot={-1} t={g.t0}>
      <div
        style={{
          padding: "6px 14px 10px",
          backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 75px, rgba(34,33,31,0.12) 75px, rgba(34,33,31,0.12) 77px)",
        }}
      >
        <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 44, color: C.ink, marginBottom: 16 }}>{g.header}</div>
        {g.items.map((it: G, i: number) => {
          const shown = usePaperIn(it.t - 0.15);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 20, minHeight: 92, opacity: 0.3 + 0.7 * Math.min(1, shown * 2) }}>
              <svg width={58} height={58} viewBox="0 0 58 58" style={{ flexShrink: 0, overflow: "visible" }}>
                <rect x={4} y={6} width={48} height={46} fill="none" stroke={C.ink} strokeWidth={4} transform="rotate(-3 29 29)" />
                <DrawPath d="M 12 30 L 24 44 L 54 6" t={it.t} dur={7} color={C.accent} width={8} />
              </svg>
              <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 38, lineHeight: 1.1, color: C.ink }}>{it.text}</div>
            </div>
          );
        })}
      </div>
    </Sheet>
  </Panel>
);

// 5. Balance sketch
const Balance: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const lv = interpolate(frame, [f(g.tl), f(g.tl) + 14], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  const ang = -13 * (1 - lv);
  const W = 640;
  const cx = W / 2;
  const top = 50;
  const arm = 240;
  const rad = (ang * Math.PI) / 180;
  const L = { x: cx - arm * Math.cos(rad), y: top - arm * Math.sin(rad) };
  const R = { x: cx + arm * Math.cos(rad), y: top + arm * Math.sin(rad) };
  const pan = (p: { x: number; y: number }, label: string) => (
    <g>
      <line x1={p.x} y1={p.y} x2={p.x - 66} y2={p.y + 100} stroke={C.ink} strokeWidth={4} />
      <line x1={p.x} y1={p.y} x2={p.x + 66} y2={p.y + 100} stroke={C.ink} strokeWidth={4} />
      <path d={`M ${p.x - 92} ${p.y + 100} Q ${p.x} ${p.y + 150} ${p.x + 92} ${p.y + 100}`} fill={C.accent} stroke={C.ink} strokeWidth={4} />
      <text x={p.x} y={p.y + 190} textAnchor="middle" fill={C.ink} fontFamily={SANS} fontWeight={900} fontSize={label.length > 8 ? 30 : 36}>
        {label}
      </text>
    </g>
  );
  const base = useDraw(g.t0, 10);
  return (
    <Panel g={g}>
      <HeadSwap lines={g.head} seed={500} />
      <svg width={W * 1.2} height={396} viewBox={`0 0 ${W} 330`} style={{ alignSelf: "center", overflow: "visible", opacity: base > 0 ? 1 : 0 }}>
        <DrawPath d={`M ${cx} ${top} L ${cx} 300 M ${cx - 80} 300 L ${cx + 80} 300`} t={g.t0} dur={10} width={7} />
        <line x1={L.x} y1={L.y} x2={R.x} y2={R.y} stroke={C.ink} strokeWidth={7} strokeLinecap="round" opacity={base} />
        <circle cx={cx} cy={top} r={12} fill={C.accent} stroke={C.ink} strokeWidth={4} />
        <g opacity={base}>
          {pan(L, g.left)}
          {pan(R, g.right)}
        </g>
      </svg>
      <div style={{ marginTop: 10, minHeight: 60 }}>
        <MarkerNote t={g.marker.t} text={g.marker.text} size={52} rot={-2} />
      </div>
    </Panel>
  );
};

// 6. Three sticky notes
const Flow3: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  return (
    <Panel g={g}>
      <PaperLine line={{ t: g.t0, text: g.header, size: "m" }} seed={600} />
      <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 30 }}>
        {g.steps.map((s: G, i: number) => (
          <React.Fragment key={i}>
            {i > 0 && <div style={{ fontFamily: MARKER, fontSize: 56, color: C.accent, opacity: frame >= f(s.t) - 3 ? 1 : 0 }}>→</div>}
            <Sheet seed={610 + i * 3} rot={[-2.5, 1.5, -1][i]} t={s.t} style={{ flex: 1, height: 280 }}>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: MARKER, fontSize: 46, color: C.accent }}>0{i + 1}</div>
                <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 70, color: C.ink, letterSpacing: -1 }}>{s.text}</div>
                <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 30, color: C.ink, lineHeight: 1.15, marginTop: 6 }}>{s.sub}</div>
              </div>
            </Sheet>
          </React.Fragment>
        ))}
      </div>
    </Panel>
  );
};

export const Board: React.FC = () => (
  <>
    {cues.infographics.map((g: G, i: number) => {
      switch (g.type) {
        case "jurisdiction":
          return <Jurisdiction key={i} g={g} />;
        case "timeline":
          return <Timeline key={i} g={g} />;
        case "counter":
          return <Counter key={i} g={g} />;
        case "checklist":
          return <Checklist key={i} g={g} />;
        case "balance":
          return <Balance key={i} g={g} />;
        case "flow3":
          return <Flow3 key={i} g={g} />;
        default:
          return null;
      }
    })}
  </>
);
