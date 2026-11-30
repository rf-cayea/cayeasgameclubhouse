import { CLASSIC_MAHJONG, type MahjongDesign } from "@/lib/mahjong-designs";
const labels = [
  "East wind",
  "South wind",
  "West wind",
  "North wind",
  "Red dragon",
  "Green dragon",
  "White dragon",
  "Plum flower",
  "Orchid flower",
  "Chrysanthemum flower",
  "Bamboo flower",
  "Spring",
  "Summer",
  "Autumn",
  "Winter",
];
export function tileName(face: number) {
  return face < 27
    ? (face % 9) +
        1 +
        " " +
        ["circles", "bamboo", "characters"][Math.floor(face / 9)]
    : labels[face - 27];
}
export function MahjongTileArt({
  face = 0,
  design = CLASSIC_MAHJONG,
}: {
  face?: number;
  design?: MahjongDesign;
}) {
  const n = (face % 9) + 1,
    family = Math.floor(face / 9),
    theme = design.symbols.length > 0;
  return (
    <svg
      viewBox="0 0 40 56"
      role="img"
      aria-label={theme ? design.name + " " + tileName(face) : tileName(face)}
    >
      <rect
        x="1"
        y="3"
        width="38"
        height="52"
        rx="5"
        fill={design.edge}
        stroke="#142c2c"
        strokeWidth=".7"
      />
      <rect
        x="1"
        y=".8"
        width="37"
        height="49.5"
        rx="4.5"
        fill={design.paper}
        stroke="#ffffff"
        strokeOpacity=".65"
        strokeWidth=".7"
      />
      <path d="M5 47h29" stroke={design.ink} opacity=".14" />
      {theme ? (
        <>
          <text
            x="20"
            y="31"
            textAnchor="middle"
            fontSize="23"
            fill={design.ink}
          >
            {
              design.symbols[
                (face < 27 ? family : face - 24) % design.symbols.length
              ]
            }
          </text>
          <text
            x="20"
            y="43"
            textAnchor="middle"
            fontFamily="sans-serif"
            fontSize="10"
            fill={design.ink}
          >
            {face < 27
              ? n
              : face < 34
                ? "★" + (face - 26)
                : face < 38
                  ? "F"
                  : "S"}
          </text>
        </>
      ) : face < 9 ? (
        <g>
          {Array.from({ length: n }, (_, i) => {
            const cols = n < 4 ? 1 : 3,
              x = n < 4 ? 20 : 10 + (i % 3) * 10,
              y = n < 4 ? 15 + i * 10 : 13 + Math.floor(i / 3) * 12;
            return (
              <g key={i}>
                <circle
                  cx={x}
                  cy={y}
                  r="3.5"
                  fill="none"
                  stroke={i % 2 ? "#27605e" : "#a32b35"}
                  strokeWidth="1.7"
                />
                <circle
                  cx={x}
                  cy={y}
                  r="1.2"
                  fill={i % 2 ? "#27605e" : "#a32b35"}
                />
              </g>
            );
          })}
        </g>
      ) : face < 18 ? (
        <g stroke="#2d7856" strokeWidth="2.7" strokeLinecap="round">
          {Array.from({ length: n }, (_, i) => (
            <g
              key={i}
              transform={
                "translate(" +
                (n < 4 ? 20 : 10 + (i % 3) * 10) +
                " " +
                (n < 4 ? 11 + i * 11 : 9 + Math.floor(i / 3) * 13) +
                ")"
              }
            >
              <path d="M0 0v8M-2 2h4M-2 6h4" />
            </g>
          ))}
        </g>
      ) : face < 27 ? (
        <>
          <text x="20" y="23" textAnchor="middle" fontSize="19" fill="#202b32">
            {"一二三四五六七八九"[n - 1]}
          </text>
          <text x="20" y="43" textAnchor="middle" fontSize="18" fill="#af2835">
            萬
          </text>
        </>
      ) : (
        <>
          <text
            x="20"
            y="32"
            textAnchor="middle"
            fontSize="25"
            fill={face === 31 ? "#aa2430" : face === 32 ? "#247349" : "#344b78"}
          >
            {
              [
                "東",
                "南",
                "西",
                "北",
                "中",
                "發",
                "□",
                "梅",
                "蘭",
                "菊",
                "竹",
                "春",
                "夏",
                "秋",
                "冬",
              ][face - 27]
            }
          </text>
          <text
            x="20"
            y="43"
            textAnchor="middle"
            fontFamily="sans-serif"
            fontSize="8"
            fill="#303b35"
          >
            {face < 31
              ? "WIND"
              : face < 34
                ? "DRAGON"
                : face < 38
                  ? "FLOWER"
                  : "SEASON"}
          </text>
        </>
      )}
    </svg>
  );
}
