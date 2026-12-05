import { collectionBundle } from '@/lib/collection-bundles';
import { isSharedDeck } from '@/lib/playing-decks';
import { ownsCardTable } from '@/lib/card-table-themes';
import { useClubhouse } from '@/lib/clubhouse';
import { useEffect, useRef, useState, useId } from 'react';
import { Link } from '@tanstack/react-router';
import { ECONOMY_CATALOG, POINT_FIELDS, isSharedTable, storePointSources, type PointGame, type StorePayment, type EconomyWallet } from '@/lib/economy-protocol';
import { purchaseStoreItem } from '@/lib/store';
import { useStoreCatalog } from '@/lib/use-store-catalog';
import { EconomyRequestError, notifyEconomy } from '@/lib/economy-api';

const labels = {backgammon_points:'Backgammon points',farkle_points:'Farkle points',crown_court_points:'Crown & Court points',crown_chance_points:'Crown & Chance points',crazy_eights_points:'Crazy 8s points',hearts_points:'Hearts points',canasta_points:'Canasta points',solitaire_points:'Solitaire points',mancala_points:'Mancala points',billiards_points:'Billiards points',go_fish_points:'Go Fish points',poker_dice_points:'Poker Dice points',cribbage_points:'Cribbage points',mahjong_points:'Mahjong points', points: 'CH Cash', f3_points: 'Faith 3 points', gems_points: '3 Gems points', rummy_points: 'Rummy+ points', spades_points: 'Spades points', carrom_points: 'Carrom points', dice_points: 'Dice points', domino_points: 'Dominoes points' };
export function StorePurchaseControls({ itemId, userId, wallet, owned = false, preferredGame = 'rummy', onPurchased }: { itemId: string; userId: string | null; wallet: EconomyWallet | null; owned?: boolean; preferredGame?: 'rummy' | 'spades'; onPurchased?: () => void }) {
  const { applyWallet } = useClubhouse();
  const catalog = useStoreCatalog();
  const local = ECONOMY_CATALOG.find(item => item.id === itemId), id = useId();
  const verified = catalog.items?.find(item => item.id === itemId && item.currency === local?.currency && item.slot === local?.slot);
  const item = verified ?? local;
  const [pointGame, setPointGame] = useState<PointGame>(preferredGame);
  const [payment, setPayment] = useState<StorePayment | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [purchasedBy, setPurchasedBy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const dialog = useRef<HTMLDialogElement>(null), active = useRef(false), actor = useRef(userId), pending = useRef(false), epoch = useRef(0);
  actor.current = userId;
  useEffect(() => { active.current = true; ++epoch.current; pending.current = false; setPayment(null); setError(''); setNotice(''); setBusy(false); setPurchasedBy(null); return () => { active.current = false; ++epoch.current; }; }, [userId, itemId]);
  useEffect(() => { const node = dialog.current; if (payment) node?.showModal(); return () => node?.close(); }, [payment]);
  if (!item) return null;
  const sources = storePointSources(item); const selectedGame=sources.includes(pointGame)?pointGame:sources[0]??pointGame;
  const bundle = collectionBundle(itemId);
  const collected = Boolean(bundle && wallet && bundle.items.every(id=>wallet.owned.includes(id))) || owned || Boolean(wallet && (isSharedTable(item) ? ownsCardTable(wallet.owned, itemId) : wallet.owned.includes(itemId))) || Boolean(userId && purchasedBy === userId);
  const gameCurrency = sources.length ? POINT_FIELDS[selectedGame] : item.currency;
  const currency = payment === 'cash' ? 'points' : gameCurrency, price = payment === 'cash' ? item.cashPrice : item.price;
  async function buy() {
    if (!verified || !userId || !wallet || !payment || pending.current || collected) return;
    const buyer = userId, version = epoch.current;
    pending.current = true; setBusy(true); setError('');
    try {
      const result = await purchaseStoreItem(itemId, buyer, payment, sources.length ? selectedGame : undefined, verified);
      applyWallet(buyer, result.wallet);
      notifyEconomy();
      if (!active.current || actor.current !== buyer || epoch.current !== version) return;
      setPurchasedBy(buyer); setPayment(null);
      setNotice(result.already_owned ? 'You already own this item. No additional currency was charged.' : `Item unlocked permanently. ${result.price} ${labels[result.currency]} charged.`);
      onPurchased?.();
    } catch (cause) { if (active.current && actor.current === buyer && epoch.current === version) { setError(cause instanceof Error ? cause.message : 'The purchase could not be confirmed. Refresh your wallet.'); if (cause instanceof EconomyRequestError && cause.code === 'store_price_changed') { setPayment(null); void catalog.refresh(); } } notifyEconomy(); }
    finally { if (epoch.current === version) { pending.current = false; if (active.current) setBusy(false); } }
  }
  return <div className="store-purchase-controls" data-store-item={itemId}>
    {verified ? <p className="mt-3 text-sm font-bold text-gold">{item.currency === 'points' ? `${item.cashPrice} CH Cash` : `${item.price} ${sources.length ? 'game points' : labels[item.currency]} or ${item.cashPrice} CH Cash`}</p> : <p role="status">{catalog.error || (catalog.items ? 'This item is not currently available.' : 'Checking store prices…')} {catalog.error && <button onClick={() => void catalog.refresh()}>Retry prices</button>}</p>}
    {sources.length > 0 && !collected && userId && <label className="mt-3 block text-sm">Use points from<select aria-label={isSharedDeck(item.id) ? 'Deck points source' : item.slot?.endsWith('_table') ? 'Table points source' : 'Profile image points source'} className="rummy-input mt-2" value={selectedGame} disabled={busy || Boolean(payment)} onChange={event => setPointGame(event.target.value as PointGame)}>{sources.map(game => <option key={game} value={game}>{labels[POINT_FIELDS[game]]} · {wallet?.[POINT_FIELDS[game]] ?? 0}</option>)}</select></label>}
    {collected ? <p className="mt-2 text-sm" role="status">Owned permanently</p> : !userId ? <Link className="btn-ghost-gold mt-3" to="/auth">Sign in to collect</Link> : !verified ? null : <div className="mt-3 flex flex-wrap gap-2">{item.currency !== 'points' && <button type="button" className="btn-ghost-gold text-xs" disabled={busy || !wallet || wallet[gameCurrency] < item.price} onClick={() => { setError(''); setPayment('game'); }}>Buy · {item.price} points</button>}<button type="button" className="btn-gold text-xs" disabled={busy || !wallet || wallet.points < item.cashPrice} onClick={() => { setError(''); setPayment('cash'); }}>Buy · {item.cashPrice} CH Cash</button></div>}
    {!collected && userId && !wallet && <p className="mt-2 text-sm text-muted-foreground">Waiting for your reward balance.</p>}
    {verified && !collected && userId && wallet && wallet.points < item.cashPrice && (item.currency === 'points' || wallet[gameCurrency] < item.price) &&
      <p className="mt-2 text-sm text-muted-foreground">Your balance is too low for this purchase.</p>}
    {notice && <p role="status">{notice}</p>}
    {error && !payment && <p role="alert" className="mt-3 text-destructive">{error}</p>}
    {payment && <dialog ref={dialog} className="spades-dialog" aria-labelledby={id} onCancel={event => { if (busy) event.preventDefault(); else setPayment(null); }}><h2 id={id} className="font-display text-2xl text-gold">Collect {item.name}?</h2><p className="mt-4">Spend {price} {labels[currency]} for a permanent unlock.</p>{collectionBundle(item.id) && <p className="mt-2 text-sm">Unlocks all {bundle?.items.length} matching pieces. Bundle price is fixed, including when you already own some of the sets.</p>}{isSharedDeck(item.id) && <p className="mt-2 text-sm">Buy once for all compatible 52-card games, including Rummy+ and Spades. Includes two joker faces; game rules decide when jokers are used.</p>}<p className="mt-2 text-sm">Balance after purchase: {(wallet?.[currency] ?? 0) - price} {labels[currency]}.</p><div className="mt-5 flex flex-wrap gap-3"><button type="button" className="btn-gold" disabled={busy || !wallet || wallet[currency] < price} onClick={() => void buy()}>{busy ? 'Collecting…' : 'Confirm purchase'}</button><button type="button" className="btn-ghost-gold" disabled={busy} onClick={() => setPayment(null)}>Cancel</button></div>{error && <p role="alert" className="mt-3 text-destructive">{error}</p>}</dialog>}
  </div>;
}
