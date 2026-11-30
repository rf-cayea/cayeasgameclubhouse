import { useId } from "react";
import { CLASSIC_MANCALA, type MancalaDesign } from "@/lib/mancala-designs";
export function MancalaPiece({
  design = CLASSIC_MANCALA,
  size = 24,
}: {
  design?: MancalaDesign;
  size?: number;
}) {
  const id = useId().replaceAll(":", "");
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx=".3" cy=".2" r=".85">
          <stop stopColor={design.light} />
          <stop offset=".4" stopColor={design.base} />
          <stop offset="1" stopColor={design.dark} />
        </radialGradient>
        <clipPath id={id + "-clip"}>
          <circle cx="15" cy="15" r="12" />
        </clipPath>
      </defs>
      <ellipse cx="15" cy="26" rx="10" ry="2.3" fill="#000" opacity=".3" />
      {design.kind === "gem" ? (
        <g stroke={design.dark} strokeWidth=".5">
          <path
            d="M15 2L25 7 29 17 21 27 8 27 1 16 5 7Z"
            fill={"url(#" + id + ")"}
          />
          <path
            d="M5 7L11 10 15 2 20 10 25 7M1 16L10 19 8 27 15 23 21 27 21 18 29 17M11 10L10 19 15 23 21 18 20 10Z"
            fill={design.light}
            opacity=".38"
          />
          <path d="M11 10L20 10 21 18 15 23 10 19Z" fill={design.base} />
          <path
            d={
              design.pattern % 2 ? "M5 7L15 2 11 10Z" : "M5 7L11 10 10 19 1 16Z"
            }
            fill="white"
            opacity=".55"
          />
          <path
            d="M20 10L21 18 29 17 25 7Z"
            fill={design.light}
            opacity=".55"
          />
        </g>
      ) : (
        <g>
          <circle
            cx="15"
            cy="15"
            r="12"
            fill={"url(#" + id + ")"}
            stroke={design.light}
            strokeWidth=".5"
          />
          <g
            clipPath={"url(#" + id + "-clip)"}
            fill="none"
            strokeLinecap="round"
          >
            {design.pattern === 0 ? (
              <>
                <path
                  d="M2 22C9 -1 15 32 27 5"
                  stroke={design.light}
                  strokeWidth="5"
                  opacity=".65"
                />
                <path
                  d="M1 20C12 0 16 28 30 9"
                  stroke={design.dark}
                  strokeWidth="2"
                />
              </>
            ) : design.pattern === 1 ? (
              <>
                <path
                  d="M6 25Q31 12 7 4M4 23Q27 11 9 3"
                  stroke={design.light}
                  strokeWidth="2"
                  opacity=".65"
                />
                <circle
                  cx="19"
                  cy="13"
                  r="4"
                  stroke={design.dark}
                  strokeWidth="2"
                />
              </>
            ) : design.pattern === 2 ? (
              Array.from({ length: 9 }, (_, i) => (
                <circle
                  key={i}
                  cx={6 + ((i * 7) % 22)}
                  cy={7 + ((i * 11) % 19)}
                  r="1.5"
                  fill={i % 2 ? design.light : "#ffda8f"}
                />
              ))
            ) : design.pattern === 3 ? (
              <>
                <path
                  d="M1 14Q15 -3 28 17M2 17Q16 1 29 21M1 21Q15 6 28 25"
                  stroke={design.light}
                  strokeWidth="2"
                  opacity=".6"
                />
              </>
            ) : (
              <>
                <ellipse
                  cx="17"
                  cy="15"
                  rx="7"
                  ry="10"
                  stroke={design.light}
                  strokeWidth="2.4"
                  opacity=".65"
                />
                <ellipse
                  cx="17"
                  cy="15"
                  rx="3"
                  ry="5"
                  fill={design.dark}
                  opacity=".5"
                />
              </>
            )}
          </g>
          <ellipse
            cx="11"
            cy="8"
            rx="4"
            ry="2"
            fill="white"
            opacity=".67"
            transform="rotate(-30 11 8)"
          />
          <circle cx="8" cy="10" r="1" fill="white" />
        </g>
      )}
    </svg>
  );
}
