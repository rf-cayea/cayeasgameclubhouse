export const CH_CASH_DESCRIPTION = 'CH Cash stands for Clubhouse Cash. It’s free in-game currency with no real-money value.';

export function updateLegacyCashLabel(label: string) {
  return label.replace(/\b(?:CH Cash|Clubhouse Cash|Cash)\b/g, 'CH Cash');
}
