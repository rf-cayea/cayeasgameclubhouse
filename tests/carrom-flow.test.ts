import { expect, it } from 'vitest';
import { CARROM, carromAimGuide, makeDisc, newCarrom, applyCarromShot, shotWorld, stepCarrom, type Disc, type PhysicsWorld } from '../src/lib/carrom';
import { CARROM_FLOW } from '../src/lib/carrom-flow';
const world = (balls: Disc[]): PhysicsWorld => ({ balls, physicsVersion: 3, pocketed: [], steps: 0, done: false, collisions: 0, rails: 0 });

it('resolves a cut shot at the exact circle contact normal before consuming the rest of the frame', () => {
  const a = makeDisc('a', 'white', 300, 500), b = makeDisc('b', 'black', 336, 512);
  a.vx = 1000;
  const w = world([a, b]); stepCarrom(w);
  const expected = Math.atan2(12, Math.sqrt(36 ** 2 - 12 ** 2));
  expect(w.collisions).toBe(1);
  expect(Math.atan2(b.vy, b.vx)).toBeCloseTo(expected, 10);
  expect(b.x).toBeGreaterThan(336); // Remaining frame time is retained.
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(36 - 1e-8);
});

it('preserves a bank angle and the unused travel after an exact cushion impact', () => {
  const puck = makeDisc('puck', 'white', 900, 500); puck.vx = 1000; puck.vy = 200;
  const w = world([puck]); stepCarrom(w);
  const remainder = CARROM.dt - .002;
  expect(w.rails).toBe(1);
  expect(puck.x).toBeCloseTo(902 - 1000 * CARROM_FLOW.wallRestitution * remainder, 9);
  expect(puck.y).toBeCloseTo(500 + .4 + 200 * CARROM_FLOW.wallRestitution * remainder, 9);
  expect(puck.vy / -puck.vx).toBeCloseTo(.2, 10);
});

it('keeps a puck pinned at the cushion inside the board and transfers the rebound through contact', () => {
  const a = makeDisc('a', 'white', 863, 500), b = makeDisc('b', 'black', 902, 500); a.vx = 1500;
  const w = world([a, b]);
  for (let i = 0; i < 40; i++) stepCarrom(w);
  expect(w.collisions).toBeGreaterThan(0); expect(w.rails).toBeGreaterThan(0);
  expect(a.vx + b.vx).toBeLessThan(0);
  for (const puck of w.balls) expect(puck.x).toBeLessThanOrEqual(902 + 1e-8);
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(36 - .01);
});

it('captures a fast puck crossing the pocket mouth before any rail response', () => {
  const puck = makeDisc('puck', 'white', 111, 111); puck.vx = puck.vy = -1900;
  const w = world([puck]); stepCarrom(w);
  expect(w.pocketed).toEqual(['puck']); expect(w.rails).toBe(0);
});

it('extends the hit puck guide through banks and stops a direct pocket guide at the mouth', () => {
  const puck = makeDisc('target', 'white', 700, 500);
  const guide = carromAimGuide([puck], 0, { x: 500, angle: Math.atan2(-315, 200), power: .7 });
  expect(guide.hit).toBe('target'); expect(guide.puckPoints!.length).toBeGreaterThan(2);
  expect(guide.puckPoints![0]).toEqual({ x: 700, y: 500 });
  const pocket = carromAimGuide([], 0, { x: 780, angle: Math.atan2(80 - 815, 80 - 780), power: .7 });
  expect(pocket.points).toHaveLength(2);
  expect(Math.hypot(pocket.points[1]!.x - 80, pocket.points[1]!.y - 80)).toBeCloseTo(CARROM.captureRadius, 8);
});

it('retains both historical replay solvers while new replays carry version three', () => {
  const state = newCarrom([{ id: 'a', name: 'A', bot: false }, { id: 'b', name: 'B', bot: false }]);
  const shot = { x: 500, angle: -.48, power: .8 };
  const replay = applyCarromShot(state, 0, shot)!.lastShot!;
  expect(replay.physicsVersion).toBe(3);
  for (const version of [1, 2, 3] as const) {
    const a = shotWorld(state.balls, 0, shot, version), b = shotWorld(state.balls, 0, shot, version);
    while (!a.done) stepCarrom(a); while (!b.done) stepCarrom(b);
    expect(a).toEqual(b);
    if (version === 3) { expect(a.pocketed).toEqual(replay.pocketed); expect(a.steps * CARROM.dt).toBe(replay.duration); }
  }
});
