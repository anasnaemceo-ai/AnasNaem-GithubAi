import React from "react";
import { Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/fonts";
import cues from "./cues.json";

// ---- Theme (temporary — no brand assets supplied) ----
export const C = { bg: "#191921", text: "#ffffff", accent: "#c9ff45" };
export const FONT = "InterVGC";
for (const w of ["400", "800", "900"]) {
  loadFont({ family: FONT, url: staticFile(`inter-latin-${w}-normal.woff2`), weight: w });
}

export const FPS = cues.fps;
export const f = (t: number) => Math.round(t * FPS);
export const SIZES: Record<string, number> = { xl: 150, l: 100, m: 66, s: 48 };

export type Line = { t: number; text: string; size: string; hit?: boolean };

// "*word*" -> accent colour
export const Rich: React.FC<{ text: string }> = ({ text }) => (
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
export const RevealLine: React.FC<{ line: Line; align?: "left" | "center"; weight?: number }> = ({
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

export const exitStyle = (frame: number, t1: number): React.CSSProperties => {
  const e = interpolate(frame, [f(t1) - 6, f(t1)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  return { opacity: 1 - e, transform: `translateY(${-40 * e}px)` };
};

