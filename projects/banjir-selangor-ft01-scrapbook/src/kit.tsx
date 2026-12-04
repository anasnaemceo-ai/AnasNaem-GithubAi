import React from "react";
import { interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { loadFont } from "@remotion/fonts";

// ---- Theme (temporary — no brand assets supplied) ----
export const C = {
  paper: "#e9dfc9",
  ink: "#22211f",
  accent: "#e95632",
  sheet: "#fbf8f1",
  tape: "rgba(238,229,203,0.86)",
};
export const SANS = "InterSB";
export const MARKER = "MarkerSB";
for (const w of ["400", "800", "900"]) {
  loadFont({ family: SANS, url: staticFile(`inter-latin-${w}-normal.woff2`), weight: w });
}
loadFont({ family: MARKER, url: staticFile("permanent-marker-latin-400-normal.woff2"), weight: "400" });

export const FPS = 30;
export const f = (t: number) => Math.round(t * FPS);
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
// stop-start feel: paper layers move on 15 fps steps
export const qf = (frame: number) => Math.floor(frame / 2) * 2;

export const usePaperIn = (t: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < f(t)) return 0;
  return spring({ frame: qf(frame) - f(t), fps, config: { damping: 22, stiffness: 240, mass: 0.6 } });
};
export const useDraw = (t: number, dur = 9) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [f(t), f(t) + dur], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
};
export const exitLift = (frame: number, t1: number): React.CSSProperties => {
  const e = interpolate(qf(frame), [f(t1) - 6, f(t1)], [0, 1], clamp);
  return { opacity: 1 - e, transform: `translateY(${-30 * e}px)` };
};

// seeded random
export const rnd = (seed: number) => {
  let a = seed * 9301 + 49297;
  return () => {
    a = (a * 9301 + 49297) % 233280;
    return a / 233280;
  };
};
export const tornClip = (seed: number, amp = 5, steps = 26, sides: "tb" | "b" | "all" = "tb") => {
  const r = rnd(seed);
  const top: string[] = [];
  const bot: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * 100;
    top.push(sides === "b" ? `${x}% 0px` : `${x}% ${(r() * amp).toFixed(1)}px`);
    bot.push(`${x}% calc(100% - ${(r() * amp).toFixed(1)}px)`);
  }
  if (sides === "all") {
    const right: string[] = [];
    const left: string[] = [];
    for (let i = 1; i < 10; i++) {
      right.push(`calc(100% - ${(r() * amp).toFixed(1)}px) ${i * 10}%`);
      left.push(`${(r() * amp).toFixed(1)}px ${100 - i * 10}%`);
    }
    return `polygon(${[...top, ...right, ...bot.reverse(), ...left].join(",")})`;
  }
  return `polygon(${[...top, ...bot.reverse()].join(",")})`;
};

export const Tape: React.FC<{ style?: React.CSSProperties; w?: number; rot?: number }> = ({ style, w = 130, rot = -6 }) => (
  <div
    style={{
      position: "absolute",
      width: w,
      height: 40,
      background: C.tape,
      transform: `rotate(${rot}deg)`,
      clipPath:
        "polygon(0 8%,4% 0,8% 10%,12% 0,100% 0,96% 12%,100% 25%,96% 40%,100% 55%,96% 70%,100% 85%,96% 100%,0 100%,4% 88%,0 75%,4% 60%,0 45%,4% 30%)",
      boxShadow: "0 1px 2px rgba(0,0,0,0.12)",
      ...style,
    }}
  />
);

// Marker underline drawn under an accent phrase (left-to-right stroke)
const Underline: React.FC<{ t: number; seed: number }> = ({ t, seed }) => {
  const d = useDraw(t, 8);
  const r = rnd(seed);
  return (
    <div
      style={{
        position: "absolute",
        left: "-3%",
        width: "106%",
        bottom: "-0.06em",
        height: "0.13em",
        minHeight: 6,
        background: C.accent,
        borderRadius: 6,
        transform: `rotate(${(r() - 0.5) * 2.2}deg) scaleX(${d})`,
        transformOrigin: "left center",
        opacity: 0.95,
      }}
    />
  );
};

// "*phrase*" -> ink text with drawn marker underline
export const Ink: React.FC<{ text: string; t: number; seed?: number }> = ({ text, t, seed = 1 }) => (
  <>
    {text.split("*").map((part, i) =>
      i % 2 === 1 ? (
        <span key={i} style={{ position: "relative", display: "inline-block" }}>
          {part}
          <Underline t={t + 0.25} seed={seed + i} />
        </span>
      ) : (
        <span key={i}>{part}</span>
      )
    )}
  </>
);

export const SIZES: Record<string, number> = { xl: 118, l: 84, m: 56, s: 42 };
export type Line = { t: number; text: string; size: string };
const ROTS = [-1.3, 0.9, -0.5, 1.2, -0.9];

// A line of headline pasted on a torn paper strip
export const PaperLine: React.FC<{ line: Line; seed: number; weight?: number; maxWidth?: number }> = ({
  line,
  seed,
  weight,
  maxWidth = 952,
}) => {
  const p = usePaperIn(line.t);
  if (p <= 0) return null;
  const size = SIZES[line.size] ?? 56;
  const rot = ROTS[seed % ROTS.length];
  return (
    <div
      style={{
        alignSelf: "flex-start",
        filter: "drop-shadow(0 6px 8px rgba(40,30,10,0.22))",
        transform: `translateX(${(1 - p) * -70}px) rotate(${rot + (1 - p) * 5}deg)`,
        opacity: Math.min(1, p * 3),
        maxWidth,
      }}
    >
      <div
        style={{
          background: C.sheet,
          clipPath: tornClip(seed * 7 + 3, 5),
          padding: `${size * 0.2}px ${size * 0.34}px ${size * 0.24}px`,
          fontFamily: SANS,
          fontWeight: weight ?? (line.size === "s" ? 800 : 900),
          fontSize: size,
          lineHeight: 1.08,
          letterSpacing: size > 80 ? -2.5 : -0.8,
          color: C.ink,
        }}
      >
        <Ink text={line.text} t={line.t} seed={seed} />
      </div>
    </div>
  );
};

// Marker annotation written left-to-right
export const MarkerNote: React.FC<{ t: number; text: string; size?: number; color?: string; rot?: number; style?: React.CSSProperties }> = ({
  t,
  text,
  size = 50,
  color = C.accent,
  rot = -2,
  style,
}) => {
  const frame = useCurrentFrame();
  if (frame < f(t)) return null;
  const w = interpolate(frame, [f(t), f(t) + Math.max(8, text.length * 0.8)], [0, 100], clamp);
  return (
    <div
      style={{
        fontFamily: MARKER,
        fontSize: size,
        color,
        lineHeight: 1.1,
        transform: `rotate(${rot}deg)`,
        clipPath: `inset(-20% ${100 - w}% -20% -5%)`,
        whiteSpace: "pre-line",
        ...style,
      }}
    >
      {text}
    </div>
  );
};

// Hand-drawn stroke helper
export const DrawPath: React.FC<{ d: string; t: number; dur?: number; color?: string; width?: number }> = ({
  d,
  t,
  dur = 10,
  color = C.ink,
  width = 5,
}) => {
  const p = useDraw(t, dur);
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      pathLength={1}
      strokeDasharray={1}
      strokeDashoffset={1 - p}
    />
  );
};
