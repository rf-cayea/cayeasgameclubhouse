import { PLAYING_CARDS } from "./playing-decks";
export const SOLITAIRE_MODES = {
  klondike: "Klondike",
  freecell: "FreeCell",
  pyramid: "Pyramid",
  tripeaks: "TriPeaks",
} as const;
export type SolitaireMode = keyof typeof SOLITAIRE_MODES;
export interface SolitaireState {
  mode: SolitaireMode;
  draw: 1 | 3;
  tableau: string[][];
  hidden: number[];
  stock: string[];
  waste: string[];
  foundations: string[][];
  cells: (string | null)[];
  layout: (string | null)[];
  redeals: number;
  moves: number;
  won: boolean;
}
export type Place = {
  zone: "tableau" | "foundation" | "cell" | "waste";
  index: number;
  offset?: number;
};
export type SolitaireAction =
  | { type: "draw" }
  | { type: "move"; from: Place; to: Place }
  | { type: "remove"; indices: number[] };
export const rank = (card: string) => "A23456789TJQK".indexOf(card[0]) + 1;
const suit = (card: string) => card[1];
const red = (card: string) => "HD".includes(suit(card));
export function newSolitaire(
  mode: SolitaireMode,
  draw: 1 | 3 = 1,
  random = Math.random,
): SolitaireState {
  const deck = [...PLAYING_CARDS];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const s: SolitaireState = {
    mode,
    draw,
    tableau: [],
    hidden: [],
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    cells: [null, null, null, null],
    layout: [],
    redeals: 0,
    moves: 0,
    won: false,
  };
  if (mode === "klondike")
    for (let i = 0; i < 7; i++) {
      s.tableau.push(deck.splice(0, i + 1));
      s.hidden.push(i);
    }
  else if (mode === "freecell") {
    s.tableau = Array.from({ length: 8 }, () => []);
    s.hidden = Array(8).fill(0);
    deck.splice(0).forEach((c, i) => s.tableau[i % 8].push(c));
  } else {
    s.layout = deck.splice(0, 28);
    if (mode === "tripeaks") s.waste.push(deck.pop()!);
  }
  s.stock = deck;
  return s;
}
export function children(mode: SolitaireMode, index: number): number[] {
  if (mode === "pyramid") {
    let row = 0;
    while (index >= ((row + 1) * (row + 2)) / 2) row++;
    return row === 6 ? [] : [index + row + 1, index + row + 2];
  }
  if (index < 3) return [3 + index * 2, 4 + index * 2];
  if (index < 9) {
    const p = index - 3;
    return [
      9 + Math.floor(p / 2) * 3 + (p % 2),
      10 + Math.floor(p / 2) * 3 + (p % 2),
    ];
  }
  if (index < 18) return [18 + index - 9, 19 + index - 9];
  return [];
}
export const exposed = (s: SolitaireState, i: number) =>
  Number.isInteger(i) &&
  i >= 0 &&
  i < 28 &&
  !!s.layout[i] &&
  children(s.mode, i).every((j) => s.layout[j] === null);
export function sourceCards(s: SolitaireState, p: Place): string[] {
  if (p.zone === "waste") return s.waste.length ? [s.waste.at(-1)!] : [];
  if (p.zone === "cell") return s.cells[p.index] ? [s.cells[p.index]!] : [];
  if (p.zone === "foundation") {
    const pile = s.foundations[p.index];
    return pile?.length ? [pile.at(-1)!] : [];
  }
  const pile = s.tableau[p.index];
  if (!pile) return [];
  const offset = p.offset ?? pile.length - 1;
  if (
    !Number.isInteger(offset) ||
    offset < s.hidden[p.index] ||
    offset >= pile.length
  )
    return [];
  const cards = pile.slice(offset);
  return cards.every(
    (c, i) =>
      !i ||
      (rank(cards[i - 1]) === rank(c) + 1 && red(cards[i - 1]) !== red(c)),
  )
    ? cards
    : [];
}
export function moveSolitaire(
  state: SolitaireState,
  action: SolitaireAction,
): SolitaireState | null {
  if (state.won) return null;
  const s = structuredClone(state);
  if (action.type === "draw") {
    if (s.mode === "freecell") return null;
    if (s.stock.length) {
      for (
        let n = 0;
        n < (s.mode === "klondike" ? s.draw : 1) && s.stock.length;
        n++
      )
        s.waste.push(s.stock.pop()!);
    } else if (
      s.mode !== "tripeaks" &&
      s.waste.length &&
      (s.mode === "klondike" || s.redeals < 2)
    ) {
      s.stock = s.waste.reverse();
      s.waste = [];
      s.redeals++;
    } else return null;
  } else if (action.type === "remove") {
    if (s.mode !== "pyramid" && s.mode !== "tripeaks") return null;
    const ids = action.indices;
    if (new Set(ids).size !== ids.length) return null;
    const cards = ids.map((i) =>
      i === -1 ? s.waste.at(-1) : exposed(s, i) ? s.layout[i] : null,
    );
    if (cards.some((c) => !c)) return null;
    if (s.mode === "tripeaks") {
      if (ids.length !== 1 || ids[0] < 0 || !s.waste.length) return null;
      const diff = Math.abs(rank(cards[0]!) - rank(s.waste.at(-1)!));
      if (diff !== 1 && diff !== 12) return null;
      s.waste.push(cards[0]!);
      s.layout[ids[0]] = null;
    } else {
      if (!(
        (ids.length === 1 && rank(cards[0]!) === 13) ||
        (ids.length === 2 && cards.reduce((n, c) => n + rank(c!), 0) === 13)
      ))
        return null;
      for (const i of ids)
        if (i === -1) s.waste.pop();
        else s.layout[i] = null;
    }
    s.won = s.layout.every((c) => c === null);
  } else {
    if (s.mode !== "klondike" && s.mode !== "freecell") return null;
    const { from, to } = action;
    if (from.zone === to.zone && from.index === to.index) return null;
    const cards = sourceCards(s, from);
    if (!cards.length) return null;
    if (to.zone === "foundation") {
      const pile = s.foundations[to.index];
      if (
        !pile ||
        cards.length !== 1 ||
        "SHDC".indexOf(suit(cards[0])) !== to.index ||
        rank(cards[0]) !== pile.length + 1
      )
        return null;
      pile.push(cards[0]);
    } else if (to.zone === "cell") {
      if (
        s.mode !== "freecell" ||
        to.index < 0 ||
        to.index > 3 ||
        s.cells[to.index] ||
        cards.length !== 1
      )
        return null;
      s.cells[to.index] = cards[0];
    } else if (to.zone === "tableau") {
      const pile = s.tableau[to.index];
      if (!pile) return null;
      if (pile.length) {
        if (
          red(pile.at(-1)!) === red(cards[0]) ||
          rank(pile.at(-1)!) !== rank(cards[0]) + 1
        )
          return null;
      } else if (s.mode === "klondike" && rank(cards[0]) !== 13) return null;
      if (s.mode === "freecell") {
        const emptyColumns = s.tableau.filter(
            (p, i) => !p.length && i !== to.index,
          ).length,
          capacity = (s.cells.filter((c) => !c).length + 1) * 2 ** emptyColumns;
        if (cards.length > capacity) return null;
      }
      pile.push(...cards);
    } else return null;
    if (from.zone === "tableau") {
      s.tableau[from.index].splice(
        from.offset ?? s.tableau[from.index].length - cards.length,
      );
      s.hidden[from.index] = Math.min(
        s.hidden[from.index],
        Math.max(0, s.tableau[from.index].length - 1),
      );
    } else if (from.zone === "waste") s.waste.pop();
    else if (from.zone === "cell") s.cells[from.index] = null;
    else s.foundations[from.index].pop();
    s.won = s.foundations.reduce((n, p) => n + p.length, 0) === 52;
  }
  s.moves++;
  return s;
}
export function solitaireHint(s: SolitaireState): SolitaireAction | null {
  if (s.won) return null;
  if (s.mode === "pyramid" || s.mode === "tripeaks") {
    const ids = Array.from({ length: 28 }, (_, i) => i).filter((i) =>
      exposed(s, i),
    );
    if (s.mode === "pyramid" && s.waste.length) ids.push(-1);
    for (const i of ids) {
      const one: SolitaireAction = { type: "remove", indices: [i] };
      if (moveSolitaire(s, one)) return one;
      for (const j of ids) {
        if (j <= i) continue;
        const pair: SolitaireAction = { type: "remove", indices: [i, j] };
        if (moveSolitaire(s, pair)) return pair;
      }
    }
  } else {
    const sources: Place[] = [
      { zone: "waste", index: 0 },
      ...s.cells.map((_, index) => ({ zone: "cell" as const, index })),
      ...s.tableau.flatMap((p, index) =>
        p.map((_, offset) => ({ zone: "tableau" as const, index, offset })),
      ),
    ];
    const targets: Place[] = [
      ...s.foundations.map((_, index) => ({
        zone: "foundation" as const,
        index,
      })),
      ...s.tableau.map((_, index) => ({ zone: "tableau" as const, index })),
      ...s.cells.map((_, index) => ({ zone: "cell" as const, index })),
    ];
    for (const from of sources)
      for (const to of targets) {
        if (
          from.zone === "tableau" &&
          from.offset === 0 &&
          to.zone === "tableau" &&
          !s.tableau[to.index].length
        )
          continue;
        const action: SolitaireAction = { type: "move", from, to };
        if (moveSolitaire(s, action)) return action;
      }
  }
  const draw: SolitaireAction = { type: "draw" };
  return moveSolitaire(s, draw) ? draw : null;
}
export function allSolitaireCards(s: SolitaireState) {
  return [
    ...s.stock,
    ...s.waste,
    ...s.tableau.flat(),
    ...s.foundations.flat(),
    ...s.cells.filter((c): c is string => !!c),
    ...s.layout.filter((c): c is string => !!c),
  ];
}
