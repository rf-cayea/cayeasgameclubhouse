import { CLASSIC_POOL, CLASSIC_CUE, type PoolDesign } from "@/lib/billiards-designs";
import { PoolOrnament, PoolCue } from "./PoolArtwork";
import { useMemo, useRef, useId, type PointerEvent } from "react";
import {
  W,
  H,
  R,
  pockets,
  rails,
  guide,
  distance,
  type Table,
  type Point,
  type Ball,
} from "@/lib/billiards";
const colors = [
  "#f6f1df",
  "#f4bd2c",
  "#335bda",
  "#d54b46",
  "#864fb6",
  "#ef862c",
  "#25775a",
  "#954748",
  "#191d27",
];
const xy = (points: Point[]) => points.map((p) => p.x + "," + p.y).join(" ");
type Props = {
  tableDesign?: PoolDesign;
  cueDesign?: PoolDesign;
  state: Table;
  balls: Ball[];
  aim: number;
  active: boolean;
  portrait: boolean;
  placing: boolean;
  showCall: boolean;
  pocket: number;
  onAim: (a: number) => void;
  onPlace: (p: Point) => void;
  onPocket: (i: number) => void;
  power: number;
};
export function BilliardsTable({
  tableDesign=CLASSIC_POOL, cueDesign=CLASSIC_CUE,
  state,
  balls,
  aim,
  active,
  portrait,
  placing,
  showCall,
  pocket,
  onAim,
  onPlace,
  onPocket,
  power,
}: Props) {
  const uid=useId().replace(/:/g, "");
  const feltId=`felt-${uid}`, woodId=`wood-${uid}`, sheenId=`sheen-${uid}`, weaveId=`weave-${uid}`;
  const group = useRef<SVGGElement>(null),
    pointer = useRef<number | null>(null);
  const cue = balls.find((b) => !b.n);
  const trace = useMemo(
    () => (active && !placing ? guide(state, aim) : null),
    [state, aim, active, placing],
  );
  function point(e: PointerEvent) {
    const matrix = group.current?.getScreenCTM();
    return matrix
      ? new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
      : null;
  }
  function aimAt(p: Point) {
    if (cue && distance(p, cue) > R * 1.2)
      onAim(Math.atan2(p.y - cue.y, p.x - cue.x));
  }
  return (
    <svg
      className="pool-table"
      viewBox={portrait ? "-25 -25 410 770" : "-25 -25 770 410"}
      aria-label="Pool table. Tap or drag to aim."
      onPointerDown={(e) => {
        if (!active || pointer.current !== null || e.button !== 0) return;
        const p = point(e);
        if (!p) return;
        if (placing) {
          onPlace(p);
          return;
        }
        const near = pockets.findIndex((h) => distance(p, h) < 22);
        if (showCall && near !== -1) {
          onPocket(near);
          return;
        }
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        aimAt(p);
      }}
      onPointerMove={(e) => {
        if (active && pointer.current === e.pointerId) {
          const p = point(e);
          if (p) aimAt(p);
        }
      }}
      onLostPointerCapture={() => (pointer.current = null)}
      onPointerUp={() => (pointer.current = null)}
      onPointerCancel={() => (pointer.current = null)}
    >
      <defs>
        <radialGradient id={feltId}>
          <stop stopColor={tableDesign.felt} />
          <stop offset="1" stopColor={tableDesign.shade} />
        </radialGradient>
        <linearGradient id={woodId} x2=".3" y2="1">
          <stop stopColor={tableDesign.wood} />
          <stop offset=".45" stopColor="#402b29" />
          <stop offset="1" stopColor="#271c20" />
        </linearGradient>
        <radialGradient id={sheenId} cx="30%" cy="24%" r="78%">
          <stop stopColor="white" stopOpacity=".65" />
          <stop offset=".35" stopColor="white" stopOpacity=".02" />
          <stop offset=".73" stopOpacity=".05" />
          <stop offset="1" stopOpacity=".54" />
        </radialGradient>
        <pattern id={weaveId} width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0h3M0 1v2" stroke="#fff" strokeWidth=".3" opacity=".08"/></pattern>
      </defs>
      <g
        ref={group}
        transform={portrait ? "translate(0 720) rotate(-90)" : undefined}
      >
        <rect
          x="-24"
          y="-24"
          width="768"
          height="408"
          rx="20"
          fill={`url(#${woodId})`}
          stroke={tableDesign.gold}
          strokeWidth="2"
        />
        <rect x="-8" y="-8" width="736" height="376" rx="8" fill={`url(#${feltId})`} />
        <rect x="-8" y="-8" width="736" height="376" rx="8" fill={`url(#${weaveId})`}/>
        <rect x="-21" y="-21" width="762" height="402" rx="17" fill="none" stroke={tableDesign.gold} strokeWidth=".6"/>
        <PoolOrnament design={tableDesign}/>
        <circle cx="180" cy="180" r="2" fill="#fff" opacity=".35"/>
        <circle cx="518.4" cy="180" r="2" fill="#fff" opacity=".35"/>
        <path
          d="M180 0v360"
          stroke="#b6edcf"
          opacity=".13"
          strokeDasharray="3 6"
        />
        <g fill="#ede3c0">
          {[90, 180, 270, 450, 540, 630].flatMap((x) =>
            [-15, H + 15].map((y) => (
              <path key={x + "," + y} d={`M${x - 3} ${y}l3 -2 3 2 -3 2z`} />
            )),
          )}
          {[90, 180, 270].flatMap((y) =>
            [-15, W + 15].map((x) => (
              <circle key={x + "," + y} cx={x} cy={y} r="2" />
            )),
          )}
        </g>
        {rails.map(([a, b], i) => (
          <line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={tableDesign.shade}
            strokeWidth="7"
          />
        ))}
        {pockets.map((p, i) => (
          <g key={i}>
            <circle
              cx={p.x}
              cy={p.y}
              r="14"
              fill="#030708"
              stroke={showCall && pocket === i ? "#ffe58c" : "#92785d"}
              strokeWidth={showCall && pocket === i ? 4 : 2}
            />
            {showCall && (
              <text
                x={p.x}
                y={p.y + 4}
                textAnchor="middle"
                fill="#ffe58c"
                fontSize="12"
              >
                {i + 1}
              </text>
            )}
          </g>
        ))}
        {trace && cue && (
          <g fill="none" strokeLinecap="round">
            <polyline
              points={xy(trace.path)}
              stroke="#f4ffef"
              opacity=".72"
              strokeDasharray="4 5"
              strokeWidth="1.7"
            />
            <polyline
              points={xy(trace.object)}
              stroke="#ffd176"
              strokeWidth="2.2"
            />
            <polyline
              points={xy(trace.deflect)}
              stroke="#f0fff6"
              strokeWidth="1.8"
            />
            {trace.object.length > 0 && (
              <circle
                cx={trace.path.at(-1)!.x}
                cy={trace.path.at(-1)!.y}
                r={R}
                stroke="#ecfffa"
                opacity=".64"
              />
            )}
            <g
              transform={`translate(${cue.x} ${cue.y}) rotate(${(aim * 180) / Math.PI}) translate(${-power * 25} 0)`}
            >
              <PoolCue design={cueDesign}/>
            </g>
          </g>
        )}
        {balls.map((b) => (
          <g key={b.n} transform={`translate(${b.x} ${b.y})`}>
            <ellipse cy="2" rx="8.5" ry="8" fill="#00241f" opacity=".48" />
            <circle r={R} fill={b.n > 8 ? "#f6f1df" : colors[b.n]} />
            {b.n > 8 && (
              <path
                d="M-7 -4Q0 -6 7 -4A8 8 0 0 1 7 4Q0 6 -7 4A8 8 0 0 1 -7 -4"
                fill={colors[b.n - 8]}
              />
            )}
            <circle r={R} fill={`url(#${sheenId})`} />
            {b.n > 0 && (
              <g transform={portrait ? "rotate(90)" : undefined}>
                <circle r="4.1" fill="#fff9e4" />
                <text
                  y="2.6"
                  textAnchor="middle"
                  fontSize={b.n > 9 ? "6.4" : "7.3"}
                  fontWeight="800"
                  fill="#212027"
                >
                  {b.n}
                </text>
              </g>
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
