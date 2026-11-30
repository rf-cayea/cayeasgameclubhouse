export interface MahjongDesign {
  id: string;
  name: string;
  slot: string;
  price: number;
  paper: string;
  edge: string;
  ink: string;
  symbols: string[];
}
export const CLASSIC_MAHJONG: MahjongDesign = {
  id: "mahjong-tiles-classic",
  name: "Ivory Chinese",
  slot: "mahjong_tiles",
  price: 0,
  paper: "#fff3d2",
  edge: "#2c7763",
  ink: "#a5222f",
  symbols: [],
};
const themes = [
  ["Cosmic Voyage", "#e9efff", "#283a70", "#34448c", "☀ ☾ ★ ☄ ☉ ♆ ♄"],
  ["Ocean Treasures", "#e3fbfa", "#176b79", "#116078", "🐚 🐠 🐙 🪸 🐬 🦀 🐢"],
  ["Enchanted Forest", "#edf4d8", "#456f3b", "#486337", "🍄 🌲 🍂 🦉 🦊 🐿 🌿"],
  ["Crystal Kingdom", "#f1e7ff", "#6d4d92", "#764a9a", "💎 🔮 ✦ ❖ ◈ ◇ ✧"],
  ["Steampunk Workshop", "#f4e5ca", "#694936", "#714c32", "⚙ ⚒ ⚓ 🗝 🧭 ⏱ 🔩"],
  ["Sweet Shop", "#ffedf5", "#ab6685", "#994269", "🍬 🍭 🧁 🍰 🍩 🍪 🍫"],
  ["Dinosaur Valley", "#e4efd0", "#52754c", "#416a39", "🦕 🦖 🦴 🥚 🌋 🌴 🐾"],
  ["Garden Blooms", "#fce8ee", "#956185", "#9b416f", "🌹 🌻 🌷 🌼 🪻 🌺 🪷"],
  ["Arctic Friends", "#e9f7ff", "#4d809c", "#306b8f", "🐧 🐻‍❄️ 🦭 ❄ 🧊 🐋 🦌"],
  ["Autumn Harvest", "#fff0d4", "#9b6038", "#a5512b", "🎃 🌽 🍎 🍐 🍇 🌰 🍁"],
  ["Egyptian Relics", "#fff1c8", "#92702f", "#7f5725", "𓂀 ☥ 𓆣 ⚱ 🐈 ☀ 🪶"],
  ["Neon Arcade", "#e9e6fc", "#51428b", "#7b3295", "👾 🎮 🕹 🎲 🧩 🎯 🏆"],
  ["Royal Heraldry", "#f5e7ee", "#753c56", "#8a3354", "♛ ♜ ♞ ⚜ 🛡 ⚔ ♚"],
  ["Safari Adventure", "#f5edcc", "#76743b", "#6b6829", "🦁 🐘 🦒 🦓 🦏 🐆 🐒"],
  ["Music Studio", "#e8e9f5", "#505a87", "#3c4c86", "♫ ♬ ♩ 🎹 🎷 🎺 🎸"],
  ["Cozy Cats", "#faeadc", "#9a7356", "#936042", "🐈 🐾 🧶 🐟 🐱 🛋 🥛"],
  ["Woodland Birds", "#e8f2dd", "#637a49", "#4f713b", "🦜 🦚 🦩 🦢 🐦 🪶 🪺"],
  ["Robot City", "#e5eff5", "#4a6d87", "#345b82", "🤖 🛸 🚀 🛰 🔋 💡 🧲"],
  ["Pirate Cove", "#f6e6ca", "#826243", "#715332", "🏴‍☠️ ⚓ 🗺 🧭 🗝 💰 ⛵"],
  ["Winter Holiday", "#eef4f0", "#47776a", "#b34553", "🎄 🎁 🔔 ⛄ ❄ 🕯 ⭐"],
] as const;
export const MAHJONG_SETS: MahjongDesign[] = themes.map(
  ([name, paper, edge, ink, icons], i) => ({
    id: "mahjong-tiles-" + (i + 1),
    name,
    slot: "mahjong_tiles",
    price: 500,
    paper,
    edge,
    ink,
    symbols: icons.split(" "),
  }),
);
