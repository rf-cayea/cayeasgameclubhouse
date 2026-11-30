export interface MancalaDesign {
  id: string;
  name: string;
  slot: string;
  price: number;
  kind: "gem" | "marble";
  base: string;
  light: string;
  dark: string;
  pattern: number;
}
export const CLASSIC_MANCALA: MancalaDesign = {
  id: "mancala-pieces-classic",
  name: "River Glass",
  slot: "mancala_pieces",
  price: 0,
  kind: "marble",
  base: "#69b9b0",
  light: "#e7fff0",
  dark: "#1b5b60",
  pattern: 0,
};
const gems = [
  ["Ruby Hearts", "#bc3157", "#ffc7d9", "#59142b"],
  ["Emerald Grove", "#309871", "#c9f7ba", "#164835"],
  ["Sapphire Stars", "#3b60ce", "#cce4ff", "#172b69"],
  ["Amethyst Crown", "#9156c1", "#f3cfff", "#422365"],
  ["Citrine Sun", "#d7a02b", "#fff1ad", "#775217"],
  ["Rose Quartz", "#e6a1bd", "#ffeef3", "#9c5675"],
  ["Aquamarine Tide", "#67c8da", "#e1ffff", "#267889"],
  ["Jade Dynasty", "#74b58e", "#e1f4c3", "#335e47"],
  ["Amber Honey", "#cb7729", "#ffe49e", "#743c14"],
  ["Moonstone Glow", "#bec9e3", "#fffce6", "#687394"],
  ["Obsidian Night", "#474252", "#bfafcb", "#171820"],
  ["Opal Aurora", "#76b9b9", "#fff2ce", "#5e6088"],
  ["Garnet Flame", "#933b4a", "#f4b49b", "#481a27"],
  ["Peridot Leaf", "#a4be39", "#f4ffb2", "#52651b"],
  ["Turquoise Sky", "#40abae", "#bff5e6", "#205462"],
] as const;
const marbles = [
  ["Ocean Swirl", "#2779af", "#bdeeff", "#153d71"],
  ["Galaxy Glass", "#61558c", "#e4c9ff", "#252645"],
  ["Candy Ribbon", "#e378a0", "#fff0da", "#9b4469"],
  ["Solar Flare", "#e49b3d", "#fff0ac", "#9a4926"],
  ["Forest Moss", "#5c915c", "#d5e5a3", "#294c37"],
  ["Arctic Frost", "#9cd2df", "#ffffff", "#608ba6"],
  ["Rainbow Confetti", "#b38fce", "#ffe7a8", "#5f76a5"],
  ["Copper Spiral", "#b17855", "#ffe3b0", "#5c3429"],
  ["Midnight Pearl", "#576476", "#eff9ff", "#1c2839"],
  ["Cherry Blossom", "#c97c96", "#ffe5ef", "#6a3e64"],
  ["Lava Core", "#bf503d", "#ffd594", "#492b36"],
  ["Seafoam Wave", "#73c8ad", "#edfff2", "#387f80"],
  ["Golden Tiger", "#b69348", "#fff4c7", "#5e4428"],
  ["Peacock Eye", "#4f9a9b", "#d4ec9b", "#393f74"],
  ["Moonlight Silk", "#a9a5c1", "#ffffff", "#59607c"],
] as const;
export const MANCALA_PIECES: MancalaDesign[] = [
  ...gems.map(([name, base, light, dark], i) => ({
    id: "mancala-gem-" + (i + 1),
    name,
    base,
    light,
    dark,
    slot: "mancala_pieces",
    price: 300,
    kind: "gem" as const,
    pattern: i % 5,
  })),
  ...marbles.map(([name, base, light, dark], i) => ({
    id: "mancala-marble-" + (i + 1),
    name,
    base,
    light,
    dark,
    slot: "mancala_pieces",
    price: 250,
    kind: "marble" as const,
    pattern: i % 5,
  })),
];

export interface MancalaBoardDesign {
  id: string;
  name: string;
  slot: "mancala_board";
  kind: "board";
  price: number;
  base: string;
  light: string;
  dark: string;
  accent: string;
  pattern: number;
}
export const CLASSIC_MANCALA_BOARD: MancalaBoardDesign = {
  id: "mancala-board-classic",
  name: "Carved Walnut",
  slot: "mancala_board",
  kind: "board",
  price: 0,
  base: "#79543c",
  light: "#a8875c",
  dark: "#38271f",
  accent: "#e2c08a",
  pattern: 0,
};
const boardPalettes = [
  ["Royal Rosewood", "#6f2938", "#ba6b72", "#301d27", "#ecc19c", 0],
  ["Ebony Filigree", "#252934", "#67727b", "#11171e", "#e8c779", 2],
  ["Maple Sunburst", "#b98544", "#ecd29a", "#623c24", "#fff0b4", 0],
  ["Jade Temple", "#33796d", "#9bc6a2", "#183e3a", "#eed69a", 1],
  ["Sapphire Palace", "#2c4c82", "#8ab8dc", "#182847", "#f3d3a3", 2],
  ["Amethyst Cathedral", "#694a83", "#c6a4d9", "#31263e", "#ebd1f3", 1],
  ["Copper Clockwork", "#915a3c", "#e0ab77", "#402c2a", "#f6d398", 2],
  ["Ocean Pearl", "#2a7d90", "#b4e5df", "#153b51", "#eff2ce", 3],
  ["Crimson Dragon", "#8d3335", "#d88062", "#3e202b", "#f2ce82", 3],
  ["Ivory Marble", "#c3beb2", "#fff4dd", "#6c6a73", "#695b88", 1],
  ["Midnight Galaxy", "#302e60", "#7772a9", "#121d35", "#c7dfff", 4],
  ["Emerald Garden", "#32603e", "#93ac75", "#1b352e", "#e7ce8c", 3],
  ["Silver Art Deco", "#657580", "#d9e6e8", "#283440", "#eef4ff", 2],
  ["Amber Honeycomb", "#a06e29", "#e6bc6b", "#533d27", "#ffe7a0", 2],
  ["Aurora Crystal", "#427d86", "#a8d6cc", "#333453", "#f1ccf3", 4],
] as const;
export const MANCALA_BOARDS: MancalaBoardDesign[] = boardPalettes.map(
  ([name, base, light, dark, accent, pattern], i) => ({
    id: "mancala-board-" + (i + 1),
    name,
    slot: "mancala_board",
    kind: "board",
    price: 500 + (i % 3) * 50,
    base,
    light,
    dark,
    accent,
    pattern,
  }),
);
export const MANCALA_COLLECTIBLES = [...MANCALA_PIECES, ...MANCALA_BOARDS];
