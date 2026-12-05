import { isSharedDeck } from './playing-decks';
import { ownsCardTable } from './card-table-themes';
import { economyRequest } from './economy-api';
import { ECONOMY_CATALOG, POINT_FIELDS, isSharedTable, storePointSources, type Currency, type EconomyCatalogItem, type EconomyCommandResult, type EconomyWallet, type StorePayment, type PointGame } from './economy-protocol';
import { SPADES_PARTNERSHIPS } from './spades-perks';

export const JOKER_MODE = ECONOMY_CATALOG.find(item => item.id === 'rummy-jokers')!;
export interface StoreItem { id: string; name: string; price: number; currency: 'rummy_points'; cashPrice: number }
export interface Purchase { item_id: string; owned: boolean; already_owned: boolean; balance: number; currency: Currency; price: number; wallet: EconomyWallet }
const currencies = new Set<string>(['points', ...Object.values(POINT_FIELDS)]);
export const confirmedWallet = (wallet: EconomyWallet | null | undefined) => Boolean(wallet &&
  ['points', ...Object.values(POINT_FIELDS), 'lifetime_points'].every(field => Number.isSafeInteger(wallet[field as keyof EconomyWallet]) && Number(wallet[field as keyof EconomyWallet]) >= 0) &&
  Array.isArray(wallet.owned) && wallet.owned.every(id => typeof id === 'string') &&
  wallet.equipped && typeof wallet.equipped === 'object' && !Array.isArray(wallet.equipped) &&
  wallet.pending_perks && typeof wallet.pending_perks === 'object' && !Array.isArray(wallet.pending_perks));


/** Catalog browsing is public. Purchases always use the verified member API. */
export async function loadEconomyCatalog(): Promise<EconomyCatalogItem[]> {
  const response = await fetch('/api/economy/catalog', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000) });
  let data: unknown;
  try { data = await response.json(); } catch { throw new Error('Store prices are unavailable. Please try again.'); }
  if (!response.ok || !data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items)) throw new Error('Store prices are unavailable. Please try again.');
  const seen = new Set<string>();
  for (const item of data.items) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || seen.has(item.id) || typeof item.name !== 'string' || !Number.isSafeInteger(item.price) || item.price < 0 || !currencies.has(item.currency) || !Number.isSafeInteger(item.cashPrice) || item.cashPrice < 0 || (item.slot !== null && typeof item.slot !== 'string')) throw new Error('Store prices could not be verified. Please refresh the catalog.');
    seen.add(item.id);
  }
  return data.items as EconomyCatalogItem[];
}

export async function purchaseStoreItem(itemId: string, expectedUserId?: string, payment: StorePayment = 'game', game?: PointGame, quotedItem?: EconomyCatalogItem): Promise<Purchase> {
  const local = ECONOMY_CATALOG.find(value => value.id === itemId);
  const item = quotedItem ?? local;
  if (!item || !local || item.id !== itemId || item.currency !== local.currency || item.slot !== local.slot) throw new Error('Choose an available store item.');
  const source = payment === 'game' ? game : undefined;
  if (source && !storePointSources(item).includes(source)) {
    throw new Error(isSharedDeck(itemId) ? 'Use Rummy+ or Spades points for a shared deck.' : 'Choose a supported game for this unlock.');
  }
  // Confirm the displayed quote before the server can debit the wallet.
  const currency = payment === 'cash' ? 'points' : source ? POINT_FIELDS[source] : item.currency;
  const price = payment === 'cash' ? item.cashPrice : item.price;
  const data = await economyRequest<EconomyCommandResult>({ operation: 'purchase', itemId, payment, expectedPrice: price, ...(source ? { game: source } : {}) }, expectedUserId);
  const receipt = data.receipt, wallet = data.wallet, balance = wallet?.[currency];
  const owned = Array.isArray(wallet?.owned) && (isSharedTable(item) ? ownsCardTable(wallet.owned, itemId) : wallet.owned.includes(itemId));
  if (data.ok !== true || receipt?.type !== 'purchase' || receipt.itemId !== itemId || typeof receipt.alreadyApplied !== 'boolean' ||
    receipt.currency !== currency || typeof receipt.amount !== 'number' || !Number.isSafeInteger(receipt.amount) || receipt.amount < 0 ||
    (receipt.chargedAmount !== undefined && receipt.chargedAmount !== (receipt.alreadyApplied ? 0 : receipt.amount)) ||
    !owned || !confirmedWallet(wallet) || !Number.isSafeInteger(balance) || balance < 0) {
    throw new Error('The purchase could not be confirmed. Refresh your wallet before trying again.');
  }
  return { item_id: itemId, owned: true, already_owned: receipt.alreadyApplied, balance, currency, price: receipt.amount!, wallet };
}

export async function equipStoreItem(slot: string, itemId: string, expectedUserId?: string) {
  const data = await economyRequest<EconomyCommandResult>({ operation: 'equip', slot, itemId }, expectedUserId);
  if (data.ok !== true || data.receipt?.type !== 'equip' || data.receipt.itemId !== itemId || !confirmedWallet(data.wallet) || data.wallet?.equipped?.[slot] !== itemId || (ECONOMY_CATALOG.some(item => item.id === itemId) && !data.wallet.owned.includes(itemId))) throw new Error('The design change could not be confirmed. Refresh your collection.');
  return { item_id: itemId, slot, wallet: data.wallet };
}

export async function loadJokerMode(): Promise<StoreItem> {
  const item = (await loadEconomyCatalog()).find(item => item.id === JOKER_MODE.id);
  if (!item || item.currency !== JOKER_MODE.currency || item.slot !== JOKER_MODE.slot) throw new Error('The Joker Mode catalog entry is unavailable.');
  return item as StoreItem;
}
export async function purchaseJokerMode(expectedUserId?: string): Promise<Purchase> { return purchaseStoreItem(JOKER_MODE.id, expectedUserId); }

export async function loadSpadesPartnerships() {
  const item = (await loadEconomyCatalog()).find(item => item.id === SPADES_PARTNERSHIPS.id);
  if (!item || item.currency !== SPADES_PARTNERSHIPS.currency || item.slot !== null) throw new Error('The Spades Partnerships catalog entry is unavailable.');
  return item;
}
export async function purchaseSpadesPartnerships(expectedUserId?: string): Promise<{ already_owned: boolean; balance: number }> {
  const result = await purchaseStoreItem(SPADES_PARTNERSHIPS.id, expectedUserId);
  return { already_owned: result.already_owned, balance: result.balance };
}
