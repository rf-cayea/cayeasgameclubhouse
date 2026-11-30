export interface Position {
  id: number;
  x: number;
  y: number;
  z: number;
}
export interface MahjongTile extends Position {
  face: number;
}
export const SHAPES = [
  "Turtle",
  "Dragon",
  "Butterfly",
  "Fortress",
  "Pyramid",
  "Bridge",
  "Crab",
  "Cat",
  "Fish",
  "Hourglass",
  "Cross",
  "Spider",
  "Temple",
  "Flower",
  "Twin Peaks",
] as const;
export const MAHJONG_LAYOUTS = SHAPES.flatMap((shape, family) =>
  Array.from({ length: 8 }, (_, variant) => ({
    id: family * 8 + variant,
    name:
      shape +
      (variant
        ? " · " +
          [
            "",
            "Terraces",
            "Courtyard",
            "Summit",
            "Garden",
            "Gallery",
            "Sanctuary",
            "Crown",
          ][variant]
        : ""),
    family: shape,
  })),
);
export function layout(id: number): Position[] {
  if (id === 0) {
    const p: Position[] = [];
    for (const [y, width] of [12, 8, 10, 12, 12, 10, 8, 12].entries())
      for (let x = 0; x < width; x++)
        p.push({ id: p.length, x: 2 * x - width + 1, y: y * 2, z: 0 });
    for (const x of [-13, 13, 15]) p.push({ id: p.length, x, y: 7, z: 0 });
    for (let z = 1; z <= 3; z++) {
      const w = 8 - z * 2;
      for (let y = 0; y < w; y++)
        for (let x = 0; x < w; x++)
          p.push({ id: p.length, x: 2 * x - w + 1, y: 2 * y + 8 - w, z });
    }
    p.push({ id: p.length, x: 0, y: 7, z: 4 });
    return p;
  }
  const family = Math.floor(id / 8),
    variant = id % 8,
    p: Position[] = [];
  // Hand-authored silhouettes in half-tile coordinates. Eight terraces per family.
  const rows = [
    [8, 12, 14, 14, 14, 12, 8],
    [6, 10, 14, 10, 14, 10, 6],
    [12, 14, 10, 6, 10, 14, 12],
    [14, 6, 10, 10, 10, 6, 14],
    [4, 6, 8, 10, 12, 14, 14],
    [12, 8, 8, 12, 8, 8, 12],
    [8, 12, 14, 10, 14, 12, 8],
    [4, 10, 12, 12, 12, 10, 6],
    [4, 8, 12, 14, 12, 8, 4],
    [14, 12, 8, 4, 8, 12, 14],
    [4, 4, 14, 14, 14, 4, 4],
    [14, 8, 12, 6, 12, 8, 14],
    [6, 10, 14, 14, 14, 10, 6],
    [6, 12, 14, 10, 14, 12, 6],
    [12, 12, 8, 4, 8, 12, 12],
  ][family];
  for (let y = 0; y < rows.length; y++)
    for (let i = 0; i < rows[y]; i++) {
      // Split selected rows into wings, arches or towers.
      const split = [2, 3, 5, 10, 11, 14].includes(family) && y % 3 !== 1;
      p.push({
        id: p.length,
        x:
          (i - (rows[y] - 1) / 2) * 2 +
          (split ? (i < rows[y] / 2 ? -2 : 2) : 0),
        y: y * 2,
        z: 0,
      });
    }
  for (let z = 1; z <= 1 + (variant % 3); z++) {
    const width = Math.max(2, 8 - 2 * z + 2 * Math.floor(variant / 3)),
      height = Math.max(1, 5 - z);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const xx = (x - (width - 1) / 2) * 2,
          yy = 2 * (y + (7 - height) / 2);
        const supported = p.some(
          (q) =>
            q.z === z - 1 && Math.abs(q.x - xx) < 2 && Math.abs(q.y - yy) < 2,
        );
        if (supported) p.push({ id: p.length, x: xx, y: yy, z });
      }
  }
  // The edge gates distinguish the two mirrored terrace groups geometrically.
  if (variant >= 6) {
    for (const y of [2, 10])
      for (const x of [-17, 17]) p.push({ id: p.length, x, y, z: 0 });
  }
  if (p.length % 2) p.pop();
  return p;
}
export function freeTiles<T extends Position>(tiles: T[]): T[] {
  return tiles.filter(
    (a) =>
      !tiles.some(
        (b) => b.z > a.z && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2,
      ) &&
      (!tiles.some(
        (b) => b.z === a.z && b.x === a.x - 2 && Math.abs(b.y - a.y) < 2,
      ) ||
        !tiles.some(
          (b) => b.z === a.z && b.x === a.x + 2 && Math.abs(b.y - a.y) < 2,
        )),
  );
}
export const matchFace = (face: number) =>
  face >= 38 ? 38 : face >= 34 ? 34 : face;
export function matches(a: MahjongTile, b: MahjongTile) {
  return a.id !== b.id && matchFace(a.face) === matchFace(b.face);
}
export function availablePairs(tiles: MahjongTile[]) {
  const free = freeTiles(tiles),
    pairs: [number, number][] = [];
  for (let i = 0; i < free.length; i++)
    for (let j = i + 1; j < free.length; j++)
      if (matches(free[i], free[j])) pairs.push([free[i].id, free[j].id]);
  return pairs;
}
export function rng(seed: number) {
  let x = seed >>> 0;
  return () => {
    x += 0x6d2b79f5;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled<T>(items: T[], random: () => number) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function geometrySolution(
  positions: Position[],
  random: () => number,
): [number, number][] | null {
  for (let attempt = 0; attempt < 100; attempt++) {
    let left = [...positions];
    const solution: [number, number][] = [];
    while (left.length) {
      const free = shuffled(freeTiles(left), random);
      if (free.length < 2) break;
      const a = free[0],
        mirror = free.find(
          (t) => t.x === -a.x && t.y === a.y && t.z === a.z && t.id !== a.id,
        ),
        b = mirror ?? free[1];
      solution.push([a.id, b.id]);
      left = left.filter((t) => t.id !== a.id && t.id !== b.id);
    }
    if (!left.length) return solution;
  }
  return null;
}
export function dealMahjong(id: number, seed: number) {
  const positions = layout(id),
    random = rng(seed),
    solution = geometrySolution(positions, random);
  if (!solution)
    throw Error("This layout could not be dealt. Choose another layout.");
  const standard: [number, number][] = [
    ...Array.from(
      { length: 34 },
      (_, face) =>
        [
          [face, face],
          [face, face],
        ] as [number, number][],
    ).flat(),
    [34, 35],
    [36, 37],
    [38, 39],
    [40, 41],
  ];
  const faces = shuffled(standard, random),
    tiles: MahjongTile[] = positions.map((p) => ({ ...p, face: 0 }));
  for (const [i, pair] of solution.entries()) {
    const f = faces[i % faces.length];
    tiles[pair[0]].face = f[0];
    tiles[pair[1]].face = f[1];
  }
  return { tiles, solution };
}
export function removePair(tiles: MahjongTile[], a: number, b: number) {
  const free = freeTiles(tiles),
    one = free.find((t) => t.id === a),
    two = free.find((t) => t.id === b);
  return one && two && matches(one, two)
    ? tiles.filter((t) => t.id !== a && t.id !== b)
    : null;
}
export function reshuffle(tiles: MahjongTile[], seed: number) {
  const random = rng(seed),
    solution = geometrySolution(tiles, random);
  if (!solution) return null;
  const byGroup = new Map<number, number[]>();
  for (const t of tiles) {
    const key = matchFace(t.face);
    byGroup.set(key, [...(byGroup.get(key) ?? []), t.face]);
  }
  const faces: [number, number][] = [];
  for (const group of byGroup.values()) {
    if (group.length % 2) return null;
    for (let i = 0; i < group.length; i += 2)
      faces.push([group[i], group[i + 1]]);
  }
  const shuffledFaces = shuffled(faces, random),
    output = tiles.map((t) => ({ ...t }));
  solution.forEach(([a, b], i) => {
    output.find((t) => t.id === a)!.face = shuffledFaces[i][0];
    output.find((t) => t.id === b)!.face = shuffledFaces[i][1];
  });
  return output;
}
