import { CH_CASH_DESCRIPTION } from '@/lib/ch-cash';
import {MancalaCollection} from '@/components/MancalaCollection';
import { AppIcon, AppWindow } from '@/components/AppFlow';
import { FreeToPlayDemo } from '@/components/FreeToPlayDemo';
import { ownsCardTable } from '@/lib/card-table-themes';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createFileRoute, Link, useLocation } from '@tanstack/react-router';
import { HubNav } from '@/components/HubNav';
import { SpadesPartnershipUnlock } from '@/components/SpadesPartnershipUnlock';
import { RummyCollection, useRummyAppearance } from '@/components/RummyCollection';
import { StorePurchaseControls } from '@/components/StorePurchaseControls';
import { RUMMY_DESIGNS } from '@/lib/rummy-cosmetics';
import { CLASSIC_DECK, CLASSIC_VENUE, SPADES_DECKS, SPADES_VENUES } from '@/lib/spades-cosmetics';
import { useClubhouse } from '@/lib/clubhouse';

const BilliardsCollection = lazy(() => import('@/components/BilliardsCollection').then(module => ({ default: module.BilliardsCollection })));
const CarromCollection = lazy(() => import('@/components/CarromCollection').then(module => ({ default: module.CarromCollection })));
const CollectibleBoosterShop = lazy(() => import('@/components/CollectibleBoosterShop').then(module => ({ default: module.CollectibleBoosterShop })));
const FragmentShop = lazy(() => import('@/components/FragmentShop').then(module => ({ default: module.FragmentShop })));
const BackgammonCollection = lazy(() => import('@/components/BackgammonCollection').then(module => ({ default: module.BackgammonCollection })));
const DominoSkinCollection = lazy(() => import('@/components/DominoSkinCollection').then(module => ({ default: module.DominoSkinCollection })));
const FarkleDiceCollection = lazy(() => import('@/components/FarkleDiceCollection').then(module => ({ default: module.FarkleDiceCollection })));
const ProfileArtStore = lazy(() => import('@/components/ProfileArtStore').then(module => ({ default: module.ProfileArtStore })));
const CustomProfileImage = lazy(() => import('@/components/CustomProfileImage').then(module => ({ default: module.CustomProfileImage })));
const WalletCredits = lazy(() => import('@/components/WalletCredits').then(module => ({ default: module.WalletCredits })));
const FaithSkinStore = lazy(() => import('@/components/FaithSkinStore').then(module => ({ default: module.FaithSkinStore })));
const SpadesCollection = lazy(() => import('@/components/SpadesCollection').then(module => ({ default: module.SpadesCollection })));

const CATEGORIES = [
 {id:'mancala',label:'Mancala',icon:'◌'},
 {id:'boosters',label:'Card boosters',icon:'★'},
 {id:'fragments',label:'Fragments',icon:'◆'},
  {id:'billiards',label:'Billiards',icon:'⑧'},
  {id:'carrom',label:'Carrom',icon:'◉'},
  {id:'backgammon',label:'Backgammon',icon:'◈'},
  { id:'tables', label:'Tables', icon:'♣' }, { id:'decks', label:'Decks', icon:'♠' },
  { id:'dice', label:'Shared D6 dice', icon:'⚄' }, { id:'dominoes', label:'Dominoes', icon:'▥' }, { id:'faith', label:'Faith 3', icon:'✦' }, { id:'modes', label:'Game modes', icon:'🃏' },
  { id:'profile-art', label:'Profile artwork', icon:'✦' },
  { id:'frames', label:'Frames', icon:'◇' },
  { id:'wallet', label:'Wallet', icon:'◉' },
] as const;
type Category = typeof CATEGORIES[number]['id'];
type CardGame = 'rummy' | 'spades';
export const Route = createFileRoute('/store')({
  validateSearch: (search: Record<string,unknown>): { category?: Category; game?: CardGame } => ({
    category: CATEGORIES.some(item => item.id === search.category) ? search.category as Category : undefined,
    game: search.game === 'spades' || search.game === 'rummy' ? search.game : undefined,
  }),
  head: () => ({ meta: [{ title: "Clubhouse Store — Cayea's Game Clubhouse" }] }), component: StorePage,
});
function legacyCategory(hash: string): Category {
  if (hash.includes('faith')) return 'faith';
  if (hash.includes('poker-community') || hash.includes('poker-jokers') || hash.includes('partnership') || hash.includes('joker') || hash.includes('farkle') || hash.includes('five-dice')) return 'modes';
  if (hash.includes('profile')) return 'frames';
  return 'tables';
}
function StorePage() {
  const { user, wallet, ready, error, applyWallet } = useClubhouse();
  const search = Route.useSearch(), location = useLocation(), navigate = Route.useNavigate();
  const category = search.category ?? legacyCategory(location.hash), game = search.game ?? 'rummy';
  const cardCategory = category === 'tables' || category === 'decks';
  const collection = useRummyAppearance(user?.id ?? null, '', cardCategory && game === 'rummy');
  const [departmentOpen,setDepartmentOpen]=useState(false),[previewOpen,setPreviewOpen]=useState(false);
  const [query, setQuery] = useState(''), [ownedOnly, setOwnedOnly] = useState(false), [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(() => window.matchMedia('(max-width: 640px)').matches ? 2 : 4);
  const browser = useRef<HTMLElement>(null);
  useEffect(() => { const media = window.matchMedia('(max-width: 640px)'), resize = () => { setPageSize(media.matches ? 2 : 4); setPage(0); }; media.addEventListener('change', resize); return () => media.removeEventListener('change', resize); }, []);
  useEffect(() => { setQuery(''); setOwnedOnly(false); setPage(0); }, [category, game, user?.id]);
  const slot = category === 'decks' ? 'deck' : 'table';
  const allItems = game === 'rummy'
    ? RUMMY_DESIGNS.filter(item => item.slot === slot).map(item => ({ id:item.id, name:item.name, included:!item.purchaseOnly && item.wins === 0, owned:collection.data.owned.includes(item.id) }))
    : (slot === 'table' ? [CLASSIC_VENUE, ...SPADES_VENUES] : [CLASSIC_DECK, ...SPADES_DECKS]).map(item => ({ id:item.id, name:item.name, included:item.price === 0, owned:item.price === 0 || Boolean(slot === 'table' ? ownsCardTable(wallet?.owned ?? [], item.id) : wallet?.owned.includes(item.id)) }));
  const filtered = allItems.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase()) && (!ownedOnly || item.owned)).sort((a,b) => Number(b.included) - Number(a.included));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize)), currentPage = Math.min(page, pages - 1), shown = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  function choose(next: Category, nextGame = game) {
    void navigate({ search: { category:next, game:nextGame }, hash:'', resetScroll:false }).then(()=>browser.current?.scrollIntoView({block:'start'}));
    setDepartmentOpen(false);
  }
  function changePage(next: number) { setPage(next); browser.current?.scrollIntoView({ block:'start' }); }
  const title = CATEGORIES.find(item => item.id === category)!.label;
  return <><HubNav/><main className="store-shell"><header className="store-heading"><div><p className="gaming-eyebrow">THE CLUBHOUSE COLLECTION</p><h1>Make it <em>yours.</em></h1><p>{CH_CASH_DESCRIPTION} Use it or earned game points to unlock items.</p></div>{user && wallet && <button className="store-wallet-link" onClick={() => choose('wallet')}><span>CH Cash</span><strong>{wallet.points.toLocaleString()}</strong><span>Points &amp; conversion →</span></button>}</header>
    <div className="store-editorial"><div><span aria-hidden="true">♠ ♥ ♣ ♦</span><strong>Your table. Your signature.</strong><small>Unlock with game points or CH Cash</small></div><button className="secondary-button" onClick={()=>setPreviewOpen(true)}>Preview styles ↗</button></div><div className="store-department-bar"><button className="department-trigger" onClick={()=>setDepartmentOpen(true)} aria-haspopup="dialog"><span>SHOP DEPARTMENT</span><strong>{title} <b aria-hidden="true">⌄</b></strong></button><div className="store-quick-links">{(['decks','tables','dice','boosters'] as Category[]).map(id=><button key={id} aria-pressed={category===id} onClick={()=>choose(id)}>{CATEGORIES.find(i=>i.id===id)!.label}</button>)}</div></div>
    {previewOpen&&<AppWindow title="Preview your style" close={()=>setPreviewOpen(false)}><FreeToPlayDemo store/></AppWindow>}{departmentOpen&&<AppWindow title="Shop departments" close={()=>setDepartmentOpen(false)}><p className="app-intro">Choose a collection. Every purchase uses earned currency.</p><nav className="store-categories" aria-label="Store categories">{CATEGORIES.map(item => <Link key={item.id} to="/store" search={{ category:item.id, game }} hash="" resetScroll={false} aria-current={category === item.id ? 'page' : undefined} onClick={() => {setDepartmentOpen(false);browser.current?.scrollIntoView({block:'start'});}}><span aria-hidden="true"><AppIcon name={item.id}/></span>{item.label}</Link>)}</nav></AppWindow>}
    {error && <p role="alert" className="store-error">{error}</p>}
    <section ref={browser} id="store-browse" className="store-browse" aria-labelledby="store-category-title"><header className="store-category-heading"><h2 id="store-category-title">{cardCategory ? category === 'decks' ? 'Shared card decks' : 'Shared card tables' : title}</h2>{cardCategory && <div className="store-game-switch" role="group" aria-label="Card game">{(['rummy','spades'] as const).map(value => <button key={value} aria-pressed={game === value} onClick={() => choose(category,value)}>{value === 'rummy' ? 'Rummy+' : 'Spades'}</button>)}</div>}</header>
      <Suspense fallback={<p role="status">Loading {title.toLowerCase()}…</p>}>
      {category==='mancala'?<MancalaCollection/>:category==='billiards'?<BilliardsCollection key={user?.id??'guest'} store/>:category==='boosters'?<CollectibleBoosterShop/>:category==='fragments'?<FragmentShop/>:category==='carrom'?<CarromCollection key={user?.id??'guest'} store/>:category==='backgammon'?<BackgammonCollection store/>:cardCategory ? <><details className="store-pricing"><summary>Prices & compatible games</summary><p className="store-price-note">{category === 'tables' ? 'Shared table surfaces work in Rummy+, Spades, Crazy 8’s, Hearts and Poker+. Buy once using compatible game points or CH Cash, or earn select surfaces through Rummy+ wins. See each verified price below.' : 'Each shared deck shows its verified game-points and CH Cash prices below. Buy once for all compatible 52-card games. Includes 52 cards + 2 jokers. Use your decks in Rummy+, Spades, Crazy 8’s, Hearts, Poker+, Cribbage, Canasta, Go Fish and Card Solitaire. Each game uses only the cards its rules require.'}{user && wallet && <span>{game === 'rummy' ? wallet.rummy_points : wallet.spades_points} {game === 'rummy' ? 'Rummy+' : 'Spades'} points · {wallet.points} CH Cash</span>}</p></details>
        <div className="store-filters"><label><span className="sr-only">Search {title.toLowerCase()}</span><input type="search" aria-label={`Search ${title.toLowerCase()}`} placeholder={`Search ${title.toLowerCase()}…`} value={query} onChange={event => { setQuery(event.target.value); setPage(0); }}/></label><label><input type="checkbox" checked={ownedOnly} onChange={event => { setOwnedOnly(event.target.checked); setPage(0); }}/> Owned only</label></div>
        <div className="store-pagination" aria-label="Product pages"><button className="btn-ghost-gold" aria-label="Previous products" disabled={currentPage === 0} onClick={() => changePage(currentPage-1)}>← Previous</button><p role="status">{filtered.length ? `${currentPage*pageSize+1}–${Math.min((currentPage+1)*pageSize,filtered.length)} of ${filtered.length}` : 'No matches'}</p><button className="btn-ghost-gold" aria-label="Next products" disabled={currentPage+1 >= pages} onClick={() => changePage(currentPage+1)}>Next →</button></div>
        <div className="store-product-panel" key={`${game}:${slot}`}>{shown.length ? game === 'rummy' ? <RummyCollection compact slots={[slot]} itemIds={shown.map(item=>item.id)} collection={collection}/> : <SpadesCollection compact kind={slot} itemIds={shown.map(item=>item.id)}/> : <p className="store-empty">No matching {title.toLowerCase()}.<button className="text-gold underline" onClick={() => { setQuery(''); setOwnedOnly(false); }}>Show every design</button></p>}</div>
        <Link to={game === 'rummy' ? '/games/rummy' : '/games/spades'} className="btn-ghost-gold store-play-link">Play {game === 'rummy' ? 'Rummy+' : 'Spades'} →</Link>
      </> : category === 'faith' ? <FaithSkinStore key={user?.id ?? 'guest'} userId={user?.id ?? null} wallet={wallet} ready={ready} onEquipped={applyWallet}/>
      : category === 'dominoes' ? <DominoSkinCollection key={user?.id??'guest'} userId={user?.id??null} wallet={wallet} onEquipped={applyWallet}/>
      : category === 'dice' ? <FarkleDiceCollection key={user?.id??'guest'} userId={user?.id??null} wallet={wallet} onEquipped={applyWallet}/>
      : category === 'profile-art' ? <ProfileArtStore/>
      : category === 'frames' ? <CustomProfileImage/>
      : category === 'modes' ? <div className="store-modes"><section className="card-hub" id="canasta-partnerships"><div className="text-4xl" aria-hidden="true">♦ ♣</div><h3 className="mt-3 font-display text-2xl text-gold">Canasta · Four-player partnerships</h3><p>Permanently unlock classic 2 vs 2 Canasta, against Easy, Normal or Hard computers and at private or public online tables. Every online participant needs this unlock. Two-player Canasta is free in all three computer difficulties and online.</p><StorePurchaseControls itemId="canasta-partnerships" userId={user?.id ?? null} wallet={wallet}/><Link to="/games/canasta" className="mt-4 inline-block text-gold underline">Play Canasta →</Link></section><section className="card-hub" id="poker-community"><div className="text-4xl" aria-hidden="true">♥ ♠</div><h3 className="mt-3 font-display text-2xl text-gold">Poker+ · Hold’em &amp; Omaha</h3><p className="mt-3 text-muted-foreground">One permanent unlock for both Texas Hold’em and Omaha, against computers or at online Gold buy-in tables. Every online player needs the bundle. Classic Poker, Five-card Draw and 7-card Stud are included.</p><StorePurchaseControls itemId="poker-community" userId={user?.id ?? null} wallet={wallet}/><Link to="/games/poker" className="mt-4 inline-block text-gold underline">Play Poker+ →</Link></section><section className="card-hub" id="poker-jokers"><div className="text-4xl" aria-hidden="true">🃏</div><h3 className="mt-3 font-display text-2xl text-gold">Poker+ · Joker Mode</h3><p className="mt-3 text-muted-foreground">Add two fully wild jokers to any owned Poker+ variant. House rule: five of a kind beats a straight flush. Every player at a joker table needs this unlock.</p><StorePurchaseControls itemId="poker-jokers" userId={user?.id ?? null} wallet={wallet}/></section><section className="card-hub" id="rummy-jokers" aria-labelledby="joker-title"><div className="text-4xl" aria-hidden="true">🃏</div><h3 id="joker-title" className="mt-3 font-display text-2xl text-gold">Joker Mode</h3><p className="mt-3 text-muted-foreground">Permanently unlock wild jokers for Rummy+ computer, pass-and-play, and online tables you host.</p><StorePurchaseControls itemId="rummy-jokers" userId={user?.id ?? null} wallet={wallet}/></section><SpadesPartnershipUnlock/><section className="card-hub" id="farkle-party" aria-labelledby="farkle-party-title"><div className="text-4xl" aria-hidden="true">🎲</div><h3 id="farkle-party-title" className="mt-3 font-display text-2xl text-gold">Farkle · 3–4 players</h3><p className="mt-3 text-muted-foreground">Permanently unlock three- and four-player online Farkle tables for Classic and Fast Match. Every participant needs this unlock. Computer games and two-player online games are free.</p><StorePurchaseControls itemId="farkle-party" userId={user?.id ?? null} wallet={wallet}/><Link to="/games/farkle" className="mt-4 inline-block text-gold underline">Play Farkle →</Link></section><section className="card-hub" id="five-dice-party" aria-labelledby="dice-party-title"><div className="text-4xl" aria-hidden="true">🎲</div><h3 id="dice-party-title" className="mt-3 font-display text-2xl text-gold">Quintsee · 3–4 players</h3><p className="mt-3 text-muted-foreground">Permanently unlock online tables for three or four real players. Every participant needs this unlock. Two-player online matches and all computer difficulties stay free.</p><StorePurchaseControls itemId="five-dice-party" userId={user?.id ?? null} wallet={wallet}/><Link to="/games/quintsee" className="mt-4 inline-block text-gold underline">Play Quintsee →</Link></section></div>
      : user ? wallet ? <WalletCredits key={user.id} userId={user.id} wallet={wallet}/> : <p role="status">{error ? "Your balance is temporarily unavailable." : "Loading your balance…"}</p> : <div className="card-hub"><p>Sign in to see your points and convert them to CH Cash.</p><Link className="btn-gold mt-3 inline-block" to="/auth">Sign in</Link></div>}
      </Suspense>
    </section></main></>;
}
