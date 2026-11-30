import { useId } from "react";
import type { Cribbage } from "@/lib/cribbage";
import { CRIB_CLASSIC, type CribDesign } from "@/lib/cribbage-designs";
// Fifteen holes per row keeps the tracks readable on a portrait phone.
function hole(score: number, lane: number) {
  if (!score) return { x: 22, y: 30 + lane * 10 };
  if (score === 121) return { x: 22, y: 296 + lane * 10 };
  const p = score - 1, row = Math.floor(p / 15), column = p % 15;
  return { x: 50 + (row % 2 ? 14 - column : column) * 26,
    y: 30 + row * 38 + lane * 10 };
}
export function CribbageBoard({
  s,
  design = CRIB_CLASSIC,
}: {
  s: Cribbage;
  design?: CribDesign;
}) {
  const id = useId().replaceAll(":", "");
  return (
    <svg
      className="crib-board"
      viewBox="0 0 480 360"
      role="img"
      aria-label={
        "Three-track cribbage board. " +
        s.scores.map((n, i) => ["Red", "White", "Blue"][i] + " " + n).join(", ")
      }
    >
      <defs>
        <linearGradient id={id + "-wood"} x2="1" y2="1">
          <stop stopColor={design.wood} />
          <stop offset=".5" stopColor={design.shade} />
          <stop offset="1" stopColor={design.wood} />
        </linearGradient>
      </defs>
      <pattern
        id={id + "-grain"}
        width={design.texture === 2 ? 18 : 36}
        height="18"
        patternUnits="userSpaceOnUse"
      >
        {design.texture === 1 ? (
          <path
            d="M0 3Q18 16 36 3M0 11Q18 24 36 11"
            fill="none"
            stroke={design.accent}
            opacity=".18"
          />
        ) : design.texture === 2 ? (
          <path d="M0 0L18 18M18 0L0 18" stroke={design.accent} opacity=".15" />
        ) : design.texture === 3 ? (
          <path
            d="M0 9Q9 -4 18 9T36 9"
            fill="none"
            stroke={design.accent}
            opacity=".25"
          />
        ) : design.texture === 4 ? (
          <circle
            cx="9"
            cy="9"
            r="5"
            fill="none"
            stroke={design.accent}
            opacity=".2"
          />
        ) : (
          <path d="M0 4h36M0 12h36" stroke={design.accent} opacity=".12" />
        )}
      </pattern>
      <rect
        x="2"
        y="2"
        width="476"
        height="356"
        rx="18"
        fill={"url(#" + id + "-wood)"}
        stroke={design.accent}
        strokeWidth="2"
      />
      <rect
        x="3"
        y="3"
        width="474"
        height="354"
        rx="18"
        fill={"url(#" + id + "-grain)"}
      />
      {design.tracks.map((c, lane) => (
        <g key={lane}>
          {Array.from({ length: 8 }, (_, row) => (
            <g key={row}>
              <path d={`M50 ${30 + row * 38 + lane * 10}H414`}
                stroke="#071a20" strokeWidth="9" strokeLinecap="round" />
              <path d={`M50 ${30 + row * 38 + lane * 10}H414`}
                stroke={c} strokeWidth="7" strokeOpacity=".55" strokeLinecap="round" />
            </g>
          ))}
          {Array.from({ length: 121 }, (_, p) => {
            const h = hole(p + 1, lane);
            return (
              <circle
                key={p}
                cx={h.x}
                cy={h.y}
                r="3.3"
                fill="#061719"
                stroke={c}
                strokeWidth="1.5"
              />
            );
          })}
          {s.scores[lane] !== undefined &&
            [s.previous[lane], s.scores[lane]].map((score, i) => {
              const p = hole(score, lane);
              return (
                <g
                  key={i}
                  style={{ transition: "transform .45s" }}
                  transform={"translate(" + (p.x - (score === 0 && !i ? 9 : 0)) + " " + p.y + ")"}
                >
                  <circle cy="1" r={i ? 6.5 : 5} fill="#041216" stroke="#fff4" />
                  <path
                    d="M-3 2L-4 -3Q0 -9 4 -3L3 2Z"
                    fill={c}
                    stroke="#071a20"
                    strokeWidth="1.4"
                  />
                  <circle cy="-3" r={i ? 4.5 : 3.5} fill={c} stroke="#ffffff" strokeWidth="1.3" />
                </g>
              );
            })}
        </g>
      ))}
      {[15, 30, 45, 60, 75, 90, 105, 120].map((n, i) => (
        <text key={n} x={i % 2 && i !== 7 ? 22 : 450} y={44 + i * 38}
          textAnchor="middle" fontSize="13" fontWeight="700"
          stroke="#071a20" strokeWidth="3" paintOrder="stroke" fill="#fff7de">{n}</text>
      ))}
      <text x="22" y="16" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff7de">0</text>
      <text x="22" y="334" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff7de">121</text>
      {Array.from({ length: 7 }, (_, row) => <path key={row}
        d={`M${row % 2 ? 30 : 450} ${55 + row * 38}v8m-3-3 3 3 3-3`}
        fill="none" stroke="#fff7de" strokeWidth="1.6" strokeLinecap="round" />)}
      <text
        x="240"
        y="345"
        textAnchor="middle"
        fontSize="12"
        letterSpacing="1.5"
        fill="#fff7de"
      >
        CAYEA’S CRIBBAGE · 121
      </text>
    </svg>
  );
}
