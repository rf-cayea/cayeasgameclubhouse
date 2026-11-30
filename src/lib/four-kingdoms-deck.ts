/** Exact windows into the five supplied sheets; source artwork stays unchanged. */
export const FOUR_KINGDOMS_DECK_ID = 'card-deck-fantasy-four-kingdoms';
export const FOUR_KINGDOMS_SHEETS = {
 S: 'spades.png', H: 'hearts.jpg', D: 'diamonds.png', C: 'clubs.png', X: 'jokers.png',
} as const;
export function fourKingdomsFace(card: string) {
 if (card === 'X1' || card === 'X2') return { sheet: FOUR_KINGDOMS_SHEETS.X, x: card === 'X1' ? 66 : 783, y: 7, width: 690, height: 1007 };
 if (!/^[A23456789TJQK][SHDC]$/.test(card)) return null;
 const suit = card[1] as 'S'|'H'|'D'|'C', rank = 'A23456789TJQK'.indexOf(card[0]);
 const courtColumns = {S:[4,225,443,662,917,1208,1532],H:[4,225,443,662,900,1206,1532],D:[4,225,443,662,921,1212,1532],C:[4,225,443,662,919,1210,1532]};
 const columns = rank < 7 ? [4,225,443,662,880,1098,1318,1532] : courtColumns[suit];
 const column = rank < 7 ? rank : rank - 7, y = rank < 7 ? 217 : 575;
 const bottom = rank < 7 ? 566 : rank < 10 ? 1006 : suit === 'H' ? 946 : 974;
 return { sheet: FOUR_KINGDOMS_SHEETS[suit], x: columns[column] + 3, y, width: columns[column + 1] - columns[column] - 6, height: bottom - y };
}
export const fourKingdomsSheetUrl = (sheet: string) => `/media/decks/fantasy-four-kingdoms/${sheet}`;
