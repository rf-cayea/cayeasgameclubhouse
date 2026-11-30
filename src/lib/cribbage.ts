import { PLAYING_CARDS } from "./playing-decks";
export const rank = (c: string) => "A23456789TJQK".indexOf(c[0]) + 1;
export const value = (c: string) => Math.min(10, rank(c));
export function handScore(hand: string[], starter: string, crib = false) {
  const cards = [...hand, starter],
    parts: { name: string; points: number }[] = [];
  let fifteens = 0,
    pairs = 0,
    runs = 0,
    longest = 0;
  for (let mask = 1; mask < 32; mask++) {
    const chosen = cards.filter((_, i) => mask & (1 << i));
    if (chosen.reduce((n, c) => n + value(c), 0) === 15) fifteens += 2;
    const ranks = chosen.map(rank).sort((a, b) => a - b);
    if (
      ranks.length >= 3 &&
      ranks.every((r, i) => !i || r === ranks[i - 1] + 1)
    ) {
      if (ranks.length > longest) {
        longest = ranks.length;
        runs = 0;
      }
      if (ranks.length === longest) runs += ranks.length;
    }
  }
  for (let i = 0; i < 5; i++)
    for (let j = i + 1; j < 5; j++)
      if (rank(cards[i]) === rank(cards[j])) pairs += 2;
  if (fifteens) parts.push({ name: "Fifteens", points: fifteens });
  if (pairs) parts.push({ name: "Pairs", points: pairs });
  if (runs) parts.push({ name: "Runs", points: runs });
  const flush = hand.every((c) => c[1] === hand[0][1]),
    all = flush && starter[1] === hand[0][1];
  if (all || (flush && !crib))
    parts.push({ name: "Flush", points: all ? 5 : 4 });
  if (hand.some((c) => c[0] === "J" && c[1] === starter[1]))
    parts.push({ name: "His nobs", points: 1 });
  return { parts, total: parts.reduce((n, p) => n + p.points, 0) };
}
export function pegScore(sequence: string[]) {
  const total = sequence.reduce((n, c) => n + value(c), 0);
  let score = total === 15 || total === 31 ? 2 : 0;
  const last = sequence.at(-1)!;
  let same = 1;
  for (
    let i = sequence.length - 2;
    i >= 0 && rank(sequence[i]) === rank(last);
    i--
  )
    same++;
  score += same * (same - 1);
  for (let count = sequence.length; count >= 3; count--) {
    const ranks = sequence
      .slice(-count)
      .map(rank)
      .sort((a, b) => a - b);
    if (ranks.every((r, i) => !i || r === ranks[i - 1] + 1)) {
      score += count;
      break;
    }
  }
  return score;
}
export interface Cribbage {
  seats: number;
  dealer: number;
  turn: number;
  hands: string[][];
  kept: string[][];
  crib: string[];
  starter: string;
  scores: number[];
  previous: number[];
  phase: "discard" | "pegging" | "show" | "finished";
  sequence: string[];
  played: { seat: number; card: string }[];
  last: number | null;
  passed: number[];
  showIndex: number;
  winner: number | null;
  message: string;
  round: number;
}
export function deal(seats = 3, prior?: Cribbage): Cribbage {
  const deck = [...PLAYING_CARDS];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hands = Array.from({ length: seats }, () =>
    deck.splice(0, seats === 2 ? 6 : 5),
  );
  const crib = seats === 3 ? deck.splice(0, 1) : [];
  return {
    seats,
    dealer: prior
      ? (prior.dealer + 1) % seats
      : Math.floor(Math.random() * seats),
    turn: 0,
    hands,
    kept: hands.map(() => []),
    crib,
    starter: deck[0],
    scores: prior?.scores ?? Array(seats).fill(0),
    previous: prior?.previous ?? Array(seats).fill(0),
    phase: "discard",
    sequence: [],
    played: [],
    last: null,
    passed: [],
    showIndex: 0,
    winner: null,
    message: "Choose cards for the dealer’s crib.",
    round: (prior?.round ?? 0) + 1,
  };
}
function award(s: Cribbage, seat: number, points: number) {
  if (!points || s.winner !== null) return;
  s.previous[seat] = s.scores[seat];
  s.scores[seat] = Math.min(121, s.scores[seat] + points);
  if (s.scores[seat] >= 121) {
    s.winner = seat;
    s.phase = "finished";
  }
}
export function discard(s: Cribbage, seat: number, cards: string[]): Cribbage {
  if (
    s.phase !== "discard" ||
    s.kept[seat].length ||
    cards.length !== (s.seats === 2 ? 2 : 1) ||
    new Set(cards).size !== cards.length ||
    cards.some((c) => !s.hands[seat].includes(c))
  )
    return s;
  const n = structuredClone(s);
  n.hands[seat] = n.hands[seat].filter((c) => !cards.includes(c));
  n.kept[seat] = [...n.hands[seat]];
  n.crib.push(...cards);
  if (n.kept.every((h) => h.length === 4)) {
    n.phase = "pegging";
    n.turn = (n.dealer + 1) % n.seats;
    n.message = "Starter revealed. Play without exceeding 31.";
    if (n.starter[0] === "J") {
      award(n, n.dealer, 2);
      n.message = "His heels · dealer scores 2 for the jack starter.";
    }
  }
  return n;
}
export const canPeg = (s: Cribbage, seat: number) =>
  s.hands[seat].filter(
    (c) => value(c) + s.sequence.reduce((n, c) => n + value(c), 0) <= 31,
  );
export function peg(s: Cribbage, card?: string): Cribbage {
  if (
    s.phase !== "pegging" ||
    (card ? !canPeg(s, s.turn).includes(card) : canPeg(s, s.turn).length > 0)
  )
    return s;
  const n = structuredClone(s),
    seat = n.turn;
  if (card) {
    n.hands[seat] = n.hands[seat].filter((c) => c !== card);
    n.sequence.push(card);
    n.played.push({ seat, card });
    n.last = seat;
    const points = pegScore(n.sequence);
    award(n, seat, points);
    n.message = points ? "Pegging · " + points + " points" : "Card played";
  } else {
    n.passed.push(seat);
    n.message = "Go";
  }
  if (n.winner !== null) return n;
  const total = n.sequence.reduce((sum, c) => sum + value(c), 0);
  let next = -1;
  if (total !== 31)
    for (let offset = 1; offset <= n.seats; offset++) {
      const candidate = (seat + offset) % n.seats;
      if (!n.passed.includes(candidate) && canPeg(n, candidate).length) {
        next = candidate;
        break;
      }
    }
  if (next === -1) {
    if (total !== 31 && n.last !== null) {
      award(n, n.last, 1);
      n.message = "Last card / go · 1 point";
    }
    if (n.winner !== null) return n;
    const lead = n.last ?? seat;
    n.sequence = [];
    n.passed = [];
    if (n.hands.every((h) => !h.length)) {
      n.phase = "show";
      n.showIndex = 0;
      n.message = "Count hands, then the dealer’s crib.";
      return n;
    }
    for (let i = 1; i <= n.seats; i++) {
      const candidate = (lead + i) % n.seats;
      if (n.hands[candidate].length) {
        n.turn = candidate;
        break;
      }
    }
  } else n.turn = next;
  return n;
}
export function showHand(s: Cribbage) {
  if (s.phase !== "show") return s;
  const n = structuredClone(s),
    crib = n.showIndex === n.seats,
    seat = crib ? n.dealer : (n.dealer + 1 + n.showIndex) % n.seats;
  const result = handScore(crib ? n.crib : n.kept[seat], n.starter, crib);
  award(n, seat, result.total);
  n.message =
    (crib ? "Dealer’s crib" : "Hand") + " · " + result.total + " points";
  n.showIndex++;
  return n;
}
export function botDiscard(s: Cribbage, seat: number) {
  const h = s.hands[seat];
  let best = -Infinity,
    choice: string[] = [];
  for (let i = 0; i < h.length; i++)
    for (
      let j = s.seats === 2 ? i + 1 : i;
      j < (s.seats === 2 ? h.length : i + 1);
      j++
    ) {
      const out = s.seats === 2 ? [h[i], h[j]] : [h[i]],
        keep = h.filter((c) => !out.includes(c));
      const starters = PLAYING_CARDS.filter((c) => !h.includes(c));
      const points =
        starters.reduce((n, c) => n + handScore(keep, c).total, 0) /
        starters.length;
      if (points > best) {
        best = points;
        choice = out;
      }
    }
  return choice;
}
