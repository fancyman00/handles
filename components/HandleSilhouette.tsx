"use client";

import type { Finish, HandleShape } from "@/lib/handles";

type Props = {
  shape: HandleShape;
  finish: Finish;
  size?: number;
  animated?: boolean;
};

export function HandleSilhouette({
  shape,
  finish,
  size = 240,
  animated = true,
}: Props) {
  const grad = `grad-${finish.id}`;
  const shine = `shine-${finish.id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-100 -100 200 200"
      aria-hidden
      className={animated ? "transition-transform duration-700" : ""}
      style={{ filter: "drop-shadow(0 20px 30px rgba(0,0,0,0.5))" }}
    >
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lighten(finish.hex, 26)} />
          <stop offset="38%" stopColor={finish.hex} />
          <stop offset="72%" stopColor={darken(finish.hex, 28)} />
          <stop offset="100%" stopColor={lighten(finish.hex, 10)} />
        </linearGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.45)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <radialGradient id={`halo-${finish.id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={finish.hex} stopOpacity="0.35" />
          <stop offset="100%" stopColor={finish.hex} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ambient halo */}
      <circle cx="0" cy="0" r="95" fill={`url(#halo-${finish.id})`} />

      {/* mounting plate */}
      <rect
        x="-70"
        y="42"
        width="140"
        height="4"
        fill="rgba(255,255,255,0.04)"
        rx="1"
      />

      {/* shape-specific artwork */}
      {shape === "knurled-cylinder" && (
        <g>
          <rect x="-70" y="-12" width="140" height="24" rx="12" fill={`url(#${grad})`} />
          {Array.from({ length: 22 }).map((_, i) => (
            <line
              key={i}
              x1={-65 + i * 6}
              y1="-10"
              x2={-65 + i * 6}
              y2="10"
              stroke={darken(finish.hex, 45)}
              strokeWidth="0.8"
              opacity="0.6"
            />
          ))}
          <rect x="-70" y="-12" width="140" height="6" fill={`url(#${shine})`} opacity="0.5" rx="3" />
          <rect x="-55" y="14" width="6" height="26" rx="1" fill={darken(finish.hex, 55)} />
          <rect x="49" y="14" width="6" height="26" rx="1" fill={darken(finish.hex, 55)} />
        </g>
      )}

      {shape === "teardrop-pull" && (
        <g>
          <path
            d="M0,-60 C50,-40 45,35 0,55 C-45,35 -50,-40 0,-60 Z"
            fill={`url(#${grad})`}
          />
          <path
            d="M-25,-40 C0,-55 30,-40 25,-10"
            stroke={`url(#${shine})`}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <rect x="-3" y="42" width="6" height="16" fill={darken(finish.hex, 55)} />
        </g>
      )}

      {shape === "arc-bow" && (
        <g>
          <path
            d="M-80,20 Q-60,-40 0,-50 Q60,-40 80,20"
            stroke={`url(#${grad})`}
            strokeWidth="14"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M-70,10 Q-55,-32 0,-42"
            stroke={`url(#${shine})`}
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            opacity="0.8"
          />
          <rect x="-82" y="20" width="12" height="24" rx="2" fill={darken(finish.hex, 40)} />
          <rect x="70" y="20" width="12" height="24" rx="2" fill={darken(finish.hex, 40)} />
        </g>
      )}

      {shape === "sphere-knob" && (
        <g>
          <circle cx="0" cy="-8" r="42" fill={`url(#${grad})`} />
          <ellipse cx="-14" cy="-22" rx="18" ry="10" fill={`url(#${shine})`} opacity="0.7" />
          <rect x="-4" y="30" width="8" height="14" fill={darken(finish.hex, 50)} />
          <rect x="-20" y="42" width="40" height="5" rx="1" fill={darken(finish.hex, 55)} />
        </g>
      )}

      {shape === "ribbed-finger-pull" && (
        <g>
          <rect x="-75" y="-18" width="150" height="34" rx="3" fill={`url(#${grad})`} />
          {Array.from({ length: 6 }).map((_, i) => (
            <rect
              key={i}
              x={-55 + i * 22}
              y="-22"
              width="5"
              height="42"
              fill={darken(finish.hex, 52)}
              transform={`rotate(14, ${-52 + i * 22}, 0)`}
            />
          ))}
          <rect x="-75" y="-18" width="150" height="10" rx="3" fill={`url(#${shine})`} opacity="0.45" />
        </g>
      )}

      {shape === "architectural-bar" && (
        <g>
          <rect x="-90" y="-10" width="180" height="20" rx="2" fill={`url(#${grad})`} />
          <rect x="-90" y="-10" width="180" height="6" rx="2" fill={`url(#${shine})`} opacity="0.4" />
          <rect x="-88" y="10" width="10" height="30" rx="2" fill={darken(finish.hex, 55)} />
          <rect x="78" y="10" width="10" height="30" rx="2" fill={darken(finish.hex, 55)} />
          <circle cx="-90" cy="0" r="6" fill={darken(finish.hex, 30)} />
          <circle cx="90" cy="0" r="6" fill={darken(finish.hex, 30)} />
        </g>
      )}

      {shape === "carved-nub" && (
        <g>
          <path
            d="M-35,-30 C-55,-20 -50,30 -10,32 C30,34 55,20 48,-10 C48,-38 -10,-45 -35,-30 Z"
            fill={`url(#${grad})`}
          />
          <ellipse cx="-14" cy="-16" rx="20" ry="10" fill={`url(#${shine})`} opacity="0.5" />
          <ellipse cx="10" cy="8" rx="18" ry="12" fill={darken(finish.hex, 35)} opacity="0.7" />
          <rect x="-4" y="30" width="8" height="14" fill={darken(finish.hex, 55)} />
        </g>
      )}

      {/* registration tick */}
      <line x1="0" y1="-88" x2="0" y2="-80" stroke={finish.hex} strokeWidth="0.8" />
      <line x1="0" y1="80" x2="0" y2="88" stroke={finish.hex} strokeWidth="0.8" />
    </svg>
  );
}

function lighten(hex: string, amt: number) {
  return shift(hex, amt);
}
function darken(hex: string, amt: number) {
  return shift(hex, -amt);
}
function shift(hex: string, amt: number) {
  const n = hex.replace("#", "");
  const r = clamp(parseInt(n.slice(0, 2), 16) + amt);
  const g = clamp(parseInt(n.slice(2, 4), 16) + amt);
  const b = clamp(parseInt(n.slice(4, 6), 16) + amt);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b
    .toString(16)
    .padStart(2, "0")}`;
}
function clamp(v: number) {
  return Math.max(0, Math.min(255, v));
}
