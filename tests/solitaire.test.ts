import { it, expect } from "vitest";
import {
  newSolitaire,
  moveSolitaire,
  exposed,
  children,
  solitaireHint,
  allSolitaireCards,
  type SolitaireMode,
} from "../src/lib/solitaire";
const modes: SolitaireMode[] = ["klondike", "freecell", "pyramid", "tripeaks"];
it.each(modes)("%s deals exactly one unique 52-card deck", (mode) => {
  const s = newSolitaire(mode, 1, () => 0.3),
    cards = allSolitaireCards(s);
  expect(cards).toHaveLength(52);
  expect(new Set(cards).size).toBe(52);
  if (mode === "klondike") {
    expect(s.tableau.map((p) => p.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(s.hidden).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(s.stock).toHaveLength(24);
  }
  if (mode === "freecell") {
    expect(s.tableau.map((p) => p.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
    expect(s.stock).toHaveLength(0);
  }
  if (mode === "pyramid") expect(s.stock).toHaveLength(24);
  if (mode === "tripeaks") {
    expect(s.stock).toHaveLength(23);
    expect(s.waste).toHaveLength(1);
  }
});
it("draws three, exposes only the last waste card, and recycles in the original order", () => {
  let s = newSolitaire("klondike", 3);
  s.stock = ["AS", "2H", "3D", "4C"];
  s.waste = [];
  s = moveSolitaire(s, { type: "draw" })!;
  expect(s.waste).toEqual(["4C", "3D", "2H"]);
  expect(s.stock).toEqual(["AS"]);
  s = moveSolitaire(s, { type: "draw" })!;
  s = moveSolitaire(s, { type: "draw" })!;
  expect(s.stock).toEqual(["AS", "2H", "3D", "4C"]);
  expect(s.waste).toEqual([]);
});
it("enforces alternating sequences, King-only empty columns and automatic turning", () => {
  const s = newSolitaire("klondike");
  s.tableau = [["2C", "KH"], [], ["9S", "8H", "7C"], ["TH"]];
  s.hidden = [1, 0, 0, 0];
  expect(
    moveSolitaire(s, {
      type: "move",
      from: { zone: "tableau", index: 0, offset: 0 },
      to: { zone: "tableau", index: 1 },
    }),
  ).toBeNull();
  const flipped = moveSolitaire(s, {
    type: "move",
    from: { zone: "tableau", index: 0, offset: 1 },
    to: { zone: "tableau", index: 1 },
  })!;
  expect(flipped.tableau[0]).toEqual(["2C"]);
  expect(flipped.hidden[0]).toBe(0);
  expect(
    moveSolitaire(s, {
      type: "move",
      from: { zone: "tableau", index: 2, offset: 0 },
      to: { zone: "tableau", index: 1 },
    }),
  ).toBeNull();
  expect(
    moveSolitaire(s, {
      type: "move",
      from: { zone: "tableau", index: 2, offset: 0 },
      to: { zone: "tableau", index: 3 },
    })!.tableau[3],
  ).toEqual(["TH", "9S", "8H", "7C"]);
});
it("uses suit foundations in rank order and detects a complete game", () => {
  const s = newSolitaire("freecell");
  s.tableau = [["KS"], [], [], [], [], [], [], []];
  s.hidden = Array(8).fill(0);
  s.foundations = [..."SHDC"].map((suit) =>
    [..."A23456789TJQK"].map((r) => r + suit),
  );
  s.foundations[0].pop();
  expect(
    moveSolitaire(s, {
      type: "move",
      from: { zone: "tableau", index: 0 },
      to: { zone: "foundation", index: 1 },
    }),
  ).toBeNull();
  expect(
    moveSolitaire(s, {
      type: "move",
      from: { zone: "tableau", index: 0 },
      to: { zone: "foundation", index: 0 },
    })!.won,
  ).toBe(true);
});
it("limits FreeCell sequence transfers using empty cells and auxiliary columns", () => {
  const s = newSolitaire("freecell");
  s.tableau = [
    ["KH", "QS", "JH"],
    [],
    ["2C"],
    ["2D"],
    ["2H"],
    ["2S"],
    ["3C"],
    ["3D"],
  ];
  s.hidden = Array(8).fill(0);
  s.cells = ["AS", "AH", "AD", "AC"];
  const move = {
    type: "move" as const,
    from: { zone: "tableau" as const, index: 0, offset: 0 },
    to: { zone: "tableau" as const, index: 1 },
  };
  expect(moveSolitaire(s, move)).toBeNull();
  s.cells[0] = null;
  expect(moveSolitaire(s, move)).toBeNull();
  s.cells[1] = null;
  expect(moveSolitaire(s, move)).not.toBeNull();
  s.cells = ["AS", "AH", "AD", "AC"];
  s.tableau[2] = [];
  expect(moveSolitaire(s, move)).toBeNull();
  s.tableau[3] = [];
  expect(moveSolitaire(s, move)).not.toBeNull();
});
it("requires exposed Pyramid pairs totaling 13, clears Kings alone and limits redeals", () => {
  const s = newSolitaire("pyramid");
  s.layout = Array(28).fill(null);
  s.layout[0] = "KH";
  s.layout[1] = "AS";
  s.layout[2] = "QC";
  expect(exposed(s, 0)).toBe(false);
  expect(moveSolitaire(s, { type: "remove", indices: [0] })).toBeNull();
  const cleared = moveSolitaire(s, { type: "remove", indices: [1, 2] })!;
  expect(exposed(cleared, 0)).toBe(true);
  expect(moveSolitaire(cleared, { type: "remove", indices: [0] })!.won).toBe(
    true,
  );
  s.stock = [];
  s.waste = ["2S"];
  s.redeals = 2;
  expect(moveSolitaire(s, { type: "draw" })).toBeNull();
  expect(moveSolitaire(s, { type: "remove", indices: [1, 1] })).toBeNull();
});
it("allows Pyramid pairs with waste and blocks cards covered at the start of the move", () => {
  const s = newSolitaire("pyramid");
  s.layout = Array(28).fill(null);
  s.layout[0] = "AS";
  s.layout[1] = "QC";
  s.waste = ["KD"];
  expect(moveSolitaire(s, { type: "remove", indices: [0, 1] })).toBeNull();
  s.waste = ["AS"];
  expect(
    moveSolitaire(s, { type: "remove", indices: [1, -1] })!.layout[1],
  ).toBeNull();
});
it("builds three TriPeaks with a shared base and wraps Ace to King", () => {
  const s = newSolitaire("tripeaks");
  expect(s.layout.map((_, i) => i).filter((i) => exposed(s, i))).toEqual(
    Array.from({ length: 10 }, (_, i) => 18 + i),
  );
  expect(children("tripeaks", 0)).toEqual([3, 4]);
  expect(children("tripeaks", 17)).toEqual([26, 27]);
  s.layout = Array(28).fill(null);
  s.layout[0] = "KH";
  s.waste = ["AS"];
  s.stock = [];
  expect(moveSolitaire(s, { type: "remove", indices: [0] })!.won).toBe(true);
  expect(moveSolitaire(s, { type: "draw" })).toBeNull();
});
it.each(modes)(
  "%s offers only valid hints and keeps every remaining card unique",
  (mode) => {
    let n = 1847;
    const rng = () => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    let s = newSolitaire(mode, 1, rng);
    for (let i = 0; i < 120; i++) {
      const action = solitaireHint(s);
      if (!action) break;
      const next = moveSolitaire(s, action);
      expect(next).not.toBeNull();
      s = next!;
      const cards = allSolitaireCards(s);
      expect(new Set(cards).size).toBe(cards.length);
      if (mode !== "pyramid") expect(cards).toHaveLength(52);
    }
  },
);
