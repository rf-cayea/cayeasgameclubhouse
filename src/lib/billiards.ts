// Positions are in table units. The fixed tick keeps clients and the server in step.
export const W = 720,
  H = 360,
  R = 8,
  DT = 1 / 240;
export type Mode = 8 | 9 | 10;
export type Point = { x: number; y: number };
export type Ball = Point & { n: number; vx: number; vy: number };
export type Shot = {
  angle: number;
  power: number;
  place?: Point;
  pocket: number;
  called: number;
};
export type Table = {
  balls: Ball[];
  mode: Mode;
  turn: number;
  solidSeat: number | null;
  hand: boolean;
  winner: number | null;
  shots: number;
  message: string;
};
export const pockets: Point[] = [
  [0, 0],
  [W / 2, -3],
  [W, 0],
  [0, H],
  [W / 2, H + 3],
  [W, H],
].map(([x, y]) => ({ x, y }));
const pt = (x: number, y: number) => ({ x, y });
export const rails: [Point, Point][] = [];
// Cushion noses taper toward the pocket throats. Rounded segment ends form the jaws.
for (const y of [0, H]) {
  const out = y === 0 ? -1 : 1;
  for (const [a, b] of [
    [18, W / 2 - 16],
    [W / 2 + 16, W - 18],
  ]) {
    rails.push(
      [pt(a - 8, y + 8 * out), pt(a, y)],
      [pt(a, y), pt(b, y)],
      [pt(b, y), pt(b + 8, y + 8 * out)],
    );
  }
}
for (const x of [0, W]) {
  const out = x === 0 ? -1 : 1;
  rails.push(
    [pt(x + 8 * out, 10), pt(x, 18)],
    [pt(x, 18), pt(x, H - 18)],
    [pt(x, H - 18), pt(x + 8 * out, H - 10)],
  );
}
const ball = (n: number, x: number, y: number): Ball => ({
  n,
  x,
  y,
  vx: 0,
  vy: 0,
});
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export function rack(mode: Mode): Table {
  const rows =
    mode === 8
      ? [[1], [10, 3], [4, 8, 12], [14, 7, 15, 2], [6, 11, 5, 13, 9]]
      : mode === 9
        ? [[1], [4, 7], [2, 9, 5], [6, 3], [8]]
        : [[1], [4, 7], [2, 10, 5], [6, 3, 8, 9]];
  const balls = [ball(0, W / 4, H / 2)];
  rows.forEach((row, i) =>
    row.forEach((n, j) =>
      balls.push(
        ball(
          n,
          0.72 * W + (i * (2 * R + 0.04) * Math.sqrt(3)) / 2,
          H / 2 + (j - (row.length - 1) / 2) * (2 * R + 0.04),
        ),
      ),
    ),
  );
  return {
    balls,
    mode,
    turn: 0,
    solidSeat: null,
    hand: false,
    winner: null,
    shots: 0,
    message: "Opening break",
  };
}
export function targets(s: Table) {
  const ids = s.balls.map((b) => b.n).filter(Boolean);
  if (s.mode !== 8) return [Math.min(...ids)];
  if (s.solidSeat === null) return ids.filter((n) => n !== 8);
  const group = ids.filter((n) => (s.solidSeat === s.turn ? n < 8 : n > 8));
  return group.length ? group : [8];
}
export function clearSpot(balls: Ball[], p: Point) {
  return (
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    p.x >= R &&
    p.x <= W - R &&
    p.y >= R &&
    p.y <= H - R &&
    pockets.every((h) => distance(h, p) > 21) &&
    balls.every((b) => !b.n || distance(b, p) > 2 * R + 0.01)
  );
}
function spot(balls: Ball[], n: number, x: number) {
  for (let offset = 0; offset < W; offset += 2 * R + 1)
    for (const sign of [1, -1]) {
      const p = pt(x + offset * sign, H / 2);
      if (
        clearSpot(balls, p) &&
        balls.every((b) => distance(b, p) > 2 * R + 0.01)
      )
        return ball(n, p.x, p.y);
    }
  for (let y = 2 * R; y < H; y += 2 * R + 1)
    for (let x = 2 * R; x < W; x += 2 * R + 1)
      if (
        clearSpot(balls, { x, y }) &&
        balls.every((b) => distance(b, { x, y }) > 2 * R + 0.01)
      )
        return ball(n, x, y);
  throw Error("No clear spot");
}
export type Events = {
  first: number | null;
  rail: boolean;
  pots: { n: number; p: number }[];
};
export function tick(balls: Ball[], ev: Events) {
  for (const b of balls) {
    b.x += b.vx * DT;
    b.y += b.vy * DT;
  }
  for (let i = 0; i < balls.length; i++)
    for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i],
        b = balls[j],
        dx = b.x - a.x,
        dy = b.y - a.y;
      if (Math.abs(dx) >= 2 * R || Math.abs(dy) >= 2 * R) continue;
      const d = Math.hypot(dx, dy);
      if (d >= 2 * R || d < 1e-8) continue;
      const nx = dx / d,
        ny = dy / d,
        shift = (2 * R - d) / 2;
      a.x -= nx * shift;
      a.y -= ny * shift;
      b.x += nx * shift;
      b.y += ny * shift;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const impulse = closing * 0.986;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      if (ev.first === null && (a.n === 0 || b.n === 0)) ev.first = a.n || b.n;
    }
  let moving = false;
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    if (!b.vx && !b.vy) continue;
    const nearEdge = b.x < 16 || b.x > W - 16 || b.y < 16 || b.y > H - 16;
    let pocket = nearEdge ? pockets.findIndex((p) => distance(p, b) < 14) : -1;
    if (pocket < 0 && (b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10))
      pocket = pockets.indexOf(
        pockets.reduce((a, p) => (distance(b, p) < distance(b, a) ? p : a)),
      );
    if (pocket >= 0) {
      ev.pots.push({ n: b.n, p: pocket });
      balls.splice(i, 1);
      continue;
    }
    if (nearEdge)
      for (const [a, end] of rails) {
        const dx = end.x - a.x,
          dy = end.y - a.y,
          t = Math.max(
            0,
            Math.min(
              1,
              ((b.x - a.x) * dx + (b.y - a.y) * dy) / (dx * dx + dy * dy),
            ),
          );
        const ox = b.x - a.x - t * dx,
          oy = b.y - a.y - t * dy,
          d = Math.hypot(ox, oy);
        if (d >= R || d < 1e-8) continue;
        const nx = ox / d,
          ny = oy / d,
          speed = b.vx * nx + b.vy * ny;
        b.x += nx * (R - d);
        b.y += ny * (R - d);
        if (speed < 0) {
          b.vx -= 1.82 * speed * nx;
          b.vy -= 1.82 * speed * ny;
          if (ev.first !== null) ev.rail = true;
        }
      }
    const speed = Math.hypot(b.vx, b.vy),
      factor = Math.max(0, 1 - ((48 + 0.26 * speed) * DT) / (speed || 1));
    b.vx = factor ? b.vx * factor : 0;
    b.vy = factor ? b.vy * factor : 0;
    moving ||= factor > 0;
  }
  return moving;
}
export function settle(s: Table, balls: Ball[], ev: Events, shot: Shot): Table {
  const legal = targets(s),
    onBreak = s.shots === 0,
    other = 1 - s.turn,
    winBall = s.mode;
  const pots = ev.pots.filter((b) => b.n),
    money = pots.find((b) => b.n === winBall);
  const scratch = ev.pots.some((b) => !b.n),
    foul = scratch
      ? "Scratch"
      : !legal.includes(ev.first ?? -1)
        ? "Wrong first contact"
        : !pots.length && !ev.rail
          ? "No cushion after contact"
          : "";
  const called = pots.some((b) => b.n === shot.called && b.p === shot.pocket);
  let winner: number | null = null,
    solidSeat = s.solidSeat,
    keep = false;
  if (s.mode === 8) {
    if (money && !onBreak)
      winner =
        !foul && legal.includes(8) && money.p === shot.pocket ? s.turn : other;
    if (!foul && pots.length) {
      if (!onBreak && solidSeat === null) {
        const group = pots.find((b) => b.n !== 8);
        if (group) solidSeat = group.n < 8 ? s.turn : other;
      }
      keep =
        onBreak ||
        pots.some(
          (b) => b.n !== 8 && (solidSeat === s.turn ? b.n < 8 : b.n > 8),
        );
    }
  } else if (s.mode === 9) {
    if (money && !foul) winner = s.turn;
    keep = !foul && pots.length > 0;
  } else {
    if (
      money &&
      !onBreak &&
      !foul &&
      called &&
      shot.called === 10 &&
      legal.includes(10)
    )
      winner = s.turn;
    keep = !foul && (onBreak ? pots.length > 0 : called);
  }
  if (money && winner === null) balls.push(spot(balls, winBall, 0.72 * W));
  if (scratch) balls.push(spot(balls, 0, W / 4));
  const message =
    winner !== null
      ? "Rack complete"
      : foul
        ? foul + " · ball in hand"
        : keep
          ? "Pocket made · shoot again"
          : "Turn passes";
  return {
    ...s,
    balls,
    winner,
    solidSeat,
    turn: winner ?? (keep ? s.turn : other),
    hand: !!foul,
    shots: s.shots + 1,
    message,
  };
}
export function play(s: Table, shot: Shot, animate = false) {
  const balls = s.balls.map((b) => ({ ...b })),
    cue = balls.find((b) => !b.n)!;
  if (s.hand && shot.place && clearSpot(balls, shot.place))
    Object.assign(cue, shot.place);
  const speed = 60 + Math.max(0, Math.min(1, shot.power)) * 1020;
  cue.vx = speed * Math.cos(shot.angle);
  cue.vy = speed * Math.sin(shot.angle);
  const ev: Events = { first: null, rail: false, pots: [] },
    frames: Ball[][] = [];
  for (let i = 0; i < 3600; i++) {
    const moving = tick(balls, ev);
    if (animate && i % 6 === 0) frames.push(balls.map((b) => ({ ...b })));
    if (!moving) break;
  }
  return { state: settle(s, balls, ev, shot), frames, events: ev };
}
// Trace the guide with the identical contact solver, including rounded pocket jaws.
export function guide(s: Table, angle: number) {
  const balls = s.balls.map((b) => ({ ...b })),
    cue = balls.find((b) => !b.n)!;
  cue.vx = 620 * Math.cos(angle);
  cue.vy = 620 * Math.sin(angle);
  const ev: Events = { first: null, rail: false, pots: [] },
    path: Point[] = [pt(cue.x, cue.y)];
  for (let i = 0; i < 520; i++) {
    const moving = tick(balls, ev);
    if (i % 5 === 0 || ev.first !== null) path.push(pt(cue.x, cue.y));
    if (ev.first !== null) {
      const b = balls.find((b) => b.n === ev.first);
      const line = (v: Ball, len: number) => {
        const k = len / Math.max(1, Math.hypot(v.vx, v.vy));
        return [pt(v.x, v.y), pt(v.x + k * v.vx, v.y + k * v.vy)];
      };
      return {
        path,
        object: b ? line(b, 52) : [],
        deflect: Math.hypot(cue.vx, cue.vy) > 40 ? line(cue, 34) : [],
      };
    }
    if (!moving || ev.pots.length) break;
  }
  return { path, object: [], deflect: [] };
}
export function computerShot(s: Table, difficulty:'easy'|'hard'='hard'): Shot {
  if(difficulty==='easy'){
    const precise=computerShot(s,'hard');
    return {...precise,angle:precise.angle+(Math.random()-.5)*.13,power:Math.max(.15,precise.power*.85)};
  }
  const cue = s.balls.find((b) => !b.n)!,
    legal = targets(s);
  let best = -Infinity,
    choice: Shot = { angle: 0, power: 0.82, called: legal[0], pocket: 2 };
  function blocked(a: Point, b: Point, ignore: number) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      L = dx * dx + dy * dy;
    return s.balls.some((v) => {
      if (!v.n || v.n === ignore) return false;
      const t = Math.min(
        1,
        Math.max(0, ((v.x - a.x) * dx + (v.y - a.y) * dy) / (L || 1)),
      );
      return distance(v, pt(a.x + t * dx, a.y + t * dy)) < 2 * R;
    });
  }
  for (const b of s.balls.filter((b) => legal.includes(b.n)))
    for (const [p, h] of pockets.entries()) {
      const l = distance(h, b),
        ux = (h.x - b.x) / l,
        uy = (h.y - b.y) / l,
        ghost = pt(b.x - 2 * R * ux, b.y - 2 * R * uy);
      const d = distance(cue, ghost),
        cos = ((ghost.x - cue.x) * ux + (ghost.y - cue.y) * uy) / (d || 1);
      const score =
        cos * 260 -
        d * 0.14 -
        l * 0.2 -
        (blocked(cue, ghost, b.n) ? 1000 : 0) -
        (blocked(b, h, b.n) ? 700 : 0) -
        (cos < 0.13 ? 600 : 0);
      if (score > best) {
        best = score;
        choice = {
          angle: Math.atan2(ghost.y - cue.y, ghost.x - cue.x),
          power: Math.min(0.95, 0.32 + (d + l) / 1600),
          called: b.n,
          pocket: p,
        };
      }
    }
  if (s.shots === 0) return { ...choice, angle: 0, power: 0.96 };
  if (best < -450) {
    const b = s.balls
      .filter((b) => legal.includes(b.n))
      .sort((a, b) => distance(a, cue) - distance(b, cue))[0];
    choice.angle = Math.atan2(b.y - cue.y, b.x - cue.x);
    choice.power = 0.65;
  }
  return choice;
}
