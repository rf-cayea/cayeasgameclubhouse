export const MANCALA_VARIANTS = {
  classic: "Classic Kalah · 4 pieces",
  deep: "Deep Kalah · 6 pieces",
  avalanche: "Avalanche · relay sowing",
} as const;
export type MancalaVariant = keyof typeof MANCALA_VARIANTS;
export interface MancalaState {
  variant: MancalaVariant;
  pits: number[];
  turn: 0 | 1;
  winner: 0 | 1 | "draw" | null;
  moves: number;
}
export interface MancalaFrame {
  pits: number[];
  hand: number;
  at: number | null;
}
export const storeFor = (seat: number) => (seat === 0 ? 6 : 13);
export const sideFor = (seat: number) =>
  Array.from({ length: 6 }, (_, i) => (seat === 0 ? i : i + 7));
export function newMancala(variant: MancalaVariant = "classic"): MancalaState {
  return {
    variant,
    pits: Array.from({ length: 14 }, (_, i) =>
      i === 6 || i === 13 ? 0 : variant === "deep" ? 6 : 4,
    ),
    turn: 0,
    winner: null,
    moves: 0,
  };
}
export function legalPits(s: MancalaState) {
  return s.winner === null ? sideFor(s.turn).filter((i) => s.pits[i] > 0) : [];
}
export function moveMancala(state: MancalaState, pit: number, record = true) {
  if (!legalPits(state).includes(pit)) return null;
  const s: MancalaState = {
    ...state,
    pits: [...state.pits],
    moves: state.moves + 1,
  };
  const seat = s.turn,
    store = storeFor(seat),
    skip = storeFor(1 - seat),
    frames: MancalaFrame[] = [];
  let hand = s.pits[pit],
    at = pit,
    captured = 0;
  s.pits[pit] = 0;
  if (record) frames.push({ pits: [...s.pits], hand, at });
  do {
    while (hand) {
      at = (at + 1) % 14;
      if (at === skip) continue;
      s.pits[at]++;
      hand--;
      if (record) frames.push({ pits: [...s.pits], hand, at });
    }
    if (s.variant === "avalanche" && at !== store && s.pits[at] > 1) {
      hand = s.pits[at];
      s.pits[at] = 0;
      if (record) frames.push({ pits: [...s.pits], hand, at });
    }
  } while (hand);
  if (
    s.variant !== "avalanche" &&
    sideFor(seat).includes(at) &&
    s.pits[at] === 1 &&
    s.pits[12 - at] > 0
  ) {
    captured = s.pits[12 - at] + 1;
    s.pits[store] += captured;
    s.pits[at] = 0;
    s.pits[12 - at] = 0;
    if (record) frames.push({ pits: [...s.pits], hand: 0, at: store });
  }
  const extra = at === store;
  if (
    sideFor(0).every((i) => !s.pits[i]) ||
    sideFor(1).every((i) => !s.pits[i])
  ) {
    for (const owner of [0, 1])
      for (const i of sideFor(owner)) {
        s.pits[storeFor(owner)] += s.pits[i];
        s.pits[i] = 0;
      }
    s.winner =
      s.pits[6] === s.pits[13] ? "draw" : s.pits[6] > s.pits[13] ? 0 : 1;
    if (record) frames.push({ pits: [...s.pits], hand: 0, at: null });
  }
  s.turn = extra ? seat : ((1 - seat) as 0 | 1);
  const message =
    s.winner !== null
      ? "Game complete · remaining pieces swept into their owners’ stores."
      : captured
        ? "Captured " + captured + " pieces."
        : extra
          ? "Last piece in your store · take another turn."
          : "Turn passes.";
  return { state: s, frames, message, captured, extra };
}
export function mancalaComputer(s: MancalaState, hard = true) {
  const options = legalPits(s);
  if (!options.length) return -1;
  if (!hard) {
    const extra = options.filter((p) => moveMancala(s, p)!.extra);
    const pool = extra.length ? extra : options;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const seat = s.turn;
  let nodes = 0;
  function evaluate(position: MancalaState, depth: number): number {
    if (position.winner !== null)
      return position.winner === "draw"
        ? 0
        : position.winner === seat
          ? 10000 + position.pits[storeFor(seat)]
          : -10000;
    if (!depth || ++nodes > 18000)
      return (
        (position.pits[storeFor(seat)] - position.pits[storeFor(1 - seat)]) *
          12 +
        sideFor(seat).reduce((n, i) => n + position.pits[i], 0) -
        sideFor(1 - seat).reduce((n, i) => n + position.pits[i], 0)
      );
    const values = legalPits(position).map((p) =>
      evaluate(moveMancala(position, p, false)!.state, depth - 1),
    );
    return position.turn === seat ? Math.max(...values) : Math.min(...values);
  }
  let choice = options[0],
    best = -Infinity;
  for (const p of options) {
    const result = evaluate(moveMancala(s, p, false)!.state, 4);
    if (result > best) {
      best = result;
      choice = p;
    }
  }
  return choice;
}
