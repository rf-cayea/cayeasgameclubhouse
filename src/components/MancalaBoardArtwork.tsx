import { useId } from "react";
import type { MancalaBoardDesign } from "@/lib/mancala-designs";
/** A reusable carved surface, with playable pits supplied by the live board. */
export function MancalaBoardArtwork({
  design: d,
  surface = false,
}: {
  design: MancalaBoardDesign;
  surface?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      className={surface ? "mancala-board-surface" : "mancala-board-preview"}
      viewBox="0 0 800 250"
      preserveAspectRatio={surface ? "none" : "xMidYMid meet"}
      aria-hidden={surface || undefined}
      role={surface ? undefined : "img"}
      aria-label={surface ? undefined : d.name + " Mancala board"}
    >
      <defs>
        <linearGradient id={id + "base"} x2="1" y2="1">
          <stop stopColor={d.light} />
          <stop offset=".35" stopColor={d.base} />
          <stop offset="1" stopColor={d.dark} />
        </linearGradient>
        <radialGradient id={id + "pit"}>
          <stop stopColor={d.dark} />
          <stop offset="1" stopColor="#11171b" />
        </radialGradient>
        <pattern
          id={id + "pattern"}
          width="90"
          height="60"
          patternUnits="userSpaceOnUse"
          stroke={d.accent}
          strokeWidth="1"
          fill="none"
        >
          {d.pattern === 0 ? (
            <path d="M-10 12Q20 0 60 15T110 12M-10 25Q40 12 100 28M-10 48Q30 26 100 50M20 0Q40 30 20 60" />
          ) : d.pattern === 1 ? (
            <path d="M-10 0 30 22 22 36 90 60M30 22 62 18 90 40M22 36 12 60M62 18 74 0" />
          ) : d.pattern === 2 ? (
            <path d="m45 4 38 26-38 26L7 30Z m0 9 24 17-24 17-24-17Z M0 0l10 7M90 60l-10-7" />
          ) : d.pattern === 3 ? (
            <path d="M-10 15Q12-6 35 15T80 15 125 15M-10 35Q12 14 35 35T80 35 125 35M-10 55Q12 34 35 55T80 55 125 55" />
          ) : (
            <>
              <path d="m20 8 2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM65 37l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />
              <circle cx="72" cy="9" r="1" />
              <circle cx="38" cy="49" r="1.5" />
            </>
          )}
        </pattern>
      </defs>
      <rect
        x="2"
        y="2"
        width="796"
        height="246"
        rx="42"
        fill={"url(#" + id + "base)"}
        stroke={d.accent}
        strokeWidth="4"
      />
      <rect
        x="9"
        y="9"
        width="782"
        height="232"
        rx="36"
        fill={"url(#" + id + "pattern)"}
        stroke={d.accent}
        strokeWidth="1"
        opacity=".3"
        style={{ color: d.accent }}
      />
      <g stroke={d.accent} fill="none" opacity=".65">
        <path d="M35 25h730M35 225h730" />
        <path d="m370 125 30-8 30 8-30 8Z" />
        {[35, 765].map((x) => (
          <path key={x} d={`M${x} 72q-18 20 0 38t0 38 0 30`} />
        ))}
      </g>
      {!surface && (
        <g fill={"url(#" + id + "pit)"} stroke={d.accent} strokeWidth="2">
          <ellipse cx="65" cy="125" rx="40" ry="80" />
          <ellipse cx="735" cy="125" rx="40" ry="80" />
          {Array.from({ length: 12 }, (_, i) => {
            const x = 155 + (i % 6) * 98,
              y = i < 6 ? 73 : 177;
            return (
              <g key={i}>
                <ellipse cx={x} cy={y} rx="38" ry="34" />
                {[0, 1, 2, 3].map((n) => (
                  <circle
                    key={n}
                    cx={x + (n % 2 ? 10 : -10)}
                    cy={y + (n < 2 ? -9 : 9)}
                    r="7"
                    fill="#78c4c4"
                    stroke="#d2f3e4"
                    strokeWidth=".7"
                  />
                ))}
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}
