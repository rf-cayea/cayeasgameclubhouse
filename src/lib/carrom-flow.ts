import { CARROM, CARROM_POCKETS, type Disc, type PhysicsWorld } from './carrom';

export const CARROM_FLOW = { wallRestitution: .88, discRestitution: .96, friction: 150, drag: .18 } as const;
const EPS = 1e-8;

/** Earliest time two translating circles touch. Tangencies and separating
 * contacts are ignored so a resting rack cannot repeat a zero-time impulse. */
function contactTime(x: number, y: number, vx: number, vy: number, radius: number) {
  const speed2 = vx * vx + vy * vy, approach = x * vx + y * vy;
  if (speed2 < EPS || approach >= -EPS) return Infinity;
  const c = x * x + y * y - radius * radius;
  if (c <= EPS) return 0;
  const discriminant = approach * approach - speed2 * c;
  return discriminant > EPS ? Math.max(0, (-approach - Math.sqrt(discriminant)) / speed2) : Infinity;
}

function contact(a: Disc, b: Disc) {
  const dx = b.x - a.x, dy = b.y - a.y, distance = Math.hypot(dx, dy), radius = a.r + b.r;
  if (distance > radius + 1e-5) return false;
  const nx = distance > EPS ? dx / distance : 1, ny = distance > EPS ? dy / distance : 0;
  const inverse = 1 / a.mass + 1 / b.mass;
  const correction = Math.max(0, radius - distance) / inverse;
  a.x -= correction * nx / a.mass; a.y -= correction * ny / a.mass;
  b.x += correction * nx / b.mass; b.y += correction * ny / b.mass;
  const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relative >= -EPS) return false;
  const impulse = -(1 + CARROM_FLOW.discRestitution) * relative / inverse;
  a.vx -= impulse * nx / a.mass; a.vy -= impulse * ny / a.mass;
  b.vx += impulse * nx / b.mass; b.vy += impulse * ny / b.mass;
  return true;
}

function capture(world: PhysicsWorld, b: Disc) {
  if (b.gone) return true;
  if (!CARROM_POCKETS.some(([x, y]) => (b.x - x) ** 2 + (b.y - y) ** 2 <= CARROM.captureRadius ** 2 + 1e-5)) return false;
  b.gone = true; b.vx = b.vy = 0; world.pocketed.push(b.id); return true;
}
function rail(world: PhysicsWorld, b: Disc, axis: 'x' | 'y', side: -1 | 1) {
  b[axis] = side < 0 ? CARROM.min + b.r : CARROM.max - b.r;
  const key = axis === 'x' ? 'vx' : 'vy';
  if (b[key] * side <= 0) return;
  b[key] = -b[key];
  // Damp the whole reflected vector: the exit angle matches the bank guide.
  b.vx *= CARROM_FLOW.wallRestitution; b.vy *= CARROM_FLOW.wallRestitution;
  world.rails++;
}
function settle(world: PhysicsWorld) {
  const balls = world.balls;
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i]!, b = balls[j]!;
      if (!a.gone && !b.gone && contact(a, b)) world.collisions++;
    }
    for (const b of balls) {
      if (capture(world, b)) continue;
      const low = CARROM.min + b.r, high = CARROM.max - b.r;
      if (b.x < low) rail(world, b, 'x', -1); else if (b.x > high) rail(world, b, 'x', 1);
      if (b.y < low) rail(world, b, 'y', -1); else if (b.y > high) rail(world, b, 'y', 1);
    }
  }
}

/** Advance to each impact, resolve it, then consume the unused frame time.
 * This preserves cut-shot normals and bank travel rather than clamping away
 * overshoot. The same deterministic solver runs on the server and in replays. */
export function stepCarromFlow(world: PhysicsWorld) {
  world.steps++;
  let remaining = CARROM.dt;
  const advance = (dt: number) => { for (const b of world.balls) if (!b.gone) { b.x += b.vx * dt; b.y += b.vy * dt; } };
  for (let events = 0; remaining > EPS && events < 64; events++) {
    let time: number = remaining;
    let event: null | { kind: 'disc'; a: Disc; b: Disc } | { kind: 'pocket'; a: Disc } | { kind: 'rail'; a: Disc; axis: 'x' | 'y'; side: -1 | 1 } = null;
    const choose = (t: number, next: NonNullable<typeof event>) => { if (t >= -EPS && t <= time) { time = Math.max(0, t); event = next; } };
    const balls = world.balls;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i]!; if (a.gone) continue;
      const low = CARROM.min + a.r, high = CARROM.max - a.r;
      if (a.vx < -EPS) choose((low - a.x) / a.vx, { kind: 'rail', a, axis: 'x', side: -1 });
      else if (a.vx > EPS) choose((high - a.x) / a.vx, { kind: 'rail', a, axis: 'x', side: 1 });
      if (a.vy < -EPS) choose((low - a.y) / a.vy, { kind: 'rail', a, axis: 'y', side: -1 });
      else if (a.vy > EPS) choose((high - a.y) / a.vy, { kind: 'rail', a, axis: 'y', side: 1 });
      for (const [px, py] of CARROM_POCKETS) choose(contactTime(a.x - px, a.y - py, a.vx, a.vy, CARROM.captureRadius), { kind: 'pocket', a });
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j]!; if (b.gone) continue;
        const dx = b.x - a.x, dy = b.y - a.y, vx = b.vx - a.vx, vy = b.vy - a.vy, r = a.r + b.r;
        if (Math.abs(dx) > r + Math.abs(vx) * time || Math.abs(dy) > r + Math.abs(vy) * time) continue;
        choose(contactTime(dx, dy, vx, vy, r), { kind: 'disc', a, b });
      }
    }
    advance(time); remaining -= time;
    // Callback assignment is deliberately explicit for TypeScript narrowing.
    const hit = event as null | { kind: 'disc'; a: Disc; b: Disc } | { kind: 'pocket'; a: Disc } | { kind: 'rail'; a: Disc; axis: 'x' | 'y'; side: -1 | 1 };
    if (!hit) break;
    if (hit.kind === 'pocket') capture(world, hit.a);
    else if (hit.kind === 'rail') { if (!capture(world, hit.a)) rail(world, hit.a, hit.axis, hit.side); }
    else if (contact(hit.a, hit.b)) world.collisions++;
  }
  // Bounded fallback for a dense rack's simultaneous contact chain.
  if (remaining > EPS) for (let i = 0; i < 4; i++) { advance(remaining / 4); settle(world); }
  settle(world);
  let moving = false;
  for (const b of world.balls) {
    if (b.gone) continue;
    const speed = Math.hypot(b.vx, b.vy), next = Math.max(0, speed - (CARROM_FLOW.friction + CARROM_FLOW.drag * speed) * CARROM.dt);
    if (next < 2.5) b.vx = b.vy = 0;
    else { b.vx *= next / speed; b.vy *= next / speed; moving = true; }
  }
  if (!moving || world.steps >= CARROM.maxSteps) { world.done = true; for (const b of world.balls) b.vx = b.vy = 0; }
}
