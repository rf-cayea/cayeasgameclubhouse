import {CardImageChoices,CardTradePreview} from './CardImageChoices';
import {useState} from 'react';
import {CARD_RARITIES,SEASON_CARDS,type AlbumView,type CardStars,type CollectibleCommand} from '@/lib/collectibles';
import type {useCollectibleActions} from '@/lib/collectibles-api';
import '@/styles/collectible-wild-cards.css';

export function CollectibleWildCards({album,signedIn,actions,refresh}:{album:AlbumView|null;signedIn:boolean;actions:ReturnType<typeof useCollectibleActions>;refresh:()=>unknown}) {
 const [stars,setStars]=useState<CardStars>(1),[source,setSource]=useState(''),[target,setTarget]=useState(''),[review,setReview]=useState<CollectibleCommand|null>(null),[message,setMessage]=useState('');
 const copies=album?.cards??{},balance=album?.wildCards?.[stars]??0;
 const eligible=SEASON_CARDS.filter(card=>card.stars===stars&&(copies[card.id]??0)>=6);
 const missing=SEASON_CARDS.filter(card=>card.stars===stars&&!(copies[card.id]>0));
 const sourceCard=eligible.find(card=>card.id===source),targetCard=missing.find(card=>card.id===target);
 const locked=!signedIn||!album||actions.busy||Boolean(actions.pending);
 async function confirm(){if(!review)return;const result=await actions.run(review);if(result){setMessage(result.receipt.wildAction==='exchange'?`Five extra copies exchanged for one ${CARD_RARITIES[result.receipt.wildStars!]} Wild Card. Your original copy is safe.`:`${SEASON_CARDS.find(card=>card.id===result.receipt.cardId)?.name} added to your album.`);setReview(null);void refresh();}}
 return <section className="ccol-wild" aria-labelledby="wild-cards-title">
  <h2 id="wild-cards-title">Five spares. One new possibility.</h2>
  <p>Have six copies of one collectible? Keep one and turn five extra copies into a Wild Card of that same rarity. Spend it on a card of that rarity you have not collected. No CH Cash required.</p>
  {!signedIn&&<p className="ccol-notice">Sign in to exchange duplicates and use Wild Cards.</p>}
  <div className="ccol-wild-balances" role="group" aria-label="Wild Card rarities">{([1,2,3,4]as const).map(rarity=><button key={rarity} aria-pressed={stars===rarity} onClick={()=>{setStars(rarity);setSource('');setTarget('');setReview(null);}}><span>{'★'.repeat(rarity)} {CARD_RARITIES[rarity]}</span><strong>{album?.wildCards?.[rarity]??0}</strong><small>Wild Cards</small></button>)}</div>
  <div className="ccol-wild-actions">
   <article><h3>Make a {CARD_RARITIES[stars]} Wild Card</h3><p>Five duplicates must come from the same card. Copies held in pending trades are unavailable.</p><label>Card with six or more copies<select aria-label="Card to exchange for a Wild Card" value={source} disabled={locked} onChange={event=>{setSource(event.target.value);setReview(null);}}><option value="">Choose a card</option>{eligible.map(card=><option key={card.id} value={card.id}>{card.name} · {copies[card.id]} copies</option>)}</select></label>
    <CardImageChoices label="Choose duplicate copies by image" cards={eligible} value={source} disabled={locked} onChange={id=>{setSource(id);setReview(null);}}/>{sourceCard&&<p>{copies[sourceCard.id]} copies → {copies[sourceCard.id]-5} copies + 1 {CARD_RARITIES[stars]} Wild Card.</p>}
    {!eligible.length&&<p>No {CARD_RARITIES[stars].toLowerCase()} card has six copies available yet.</p>}
    <button className="btn-gold" disabled={locked||!sourceCard} onClick={()=>setReview({operation:'exchange_wild',cardId:source,requestId:crypto.randomUUID()})}>Review duplicate exchange</button>
   </article>
   <article><h3>Choose an uncollected {CARD_RARITIES[stars]} card</h3><p>One Wild Card unlocks one missing card of exactly the same rarity. You choose which card.</p><label>Missing card<select aria-label="Missing card to unlock with a Wild Card" value={target} disabled={locked||!balance} onChange={event=>{setTarget(event.target.value);setReview(null);}}><option value="">Choose a missing card</option>{missing.map(card=><option key={card.id} value={card.id}>{card.name}</option>)}</select></label>
    <CardImageChoices label="Choose a missing card by image" cards={missing} value={target} disabled={locked||!balance} onChange={id=>{setTarget(id);setReview(null);}}/>{!missing.length&&<p>You have collected every {CARD_RARITIES[stars].toLowerCase()} card. Your Wild Cards stay saved.</p>}
    <button className="btn-gold" disabled={locked||!balance||!targetCard} onClick={()=>setReview({operation:'redeem_wild',cardId:target,requestId:crypto.randomUUID()})}>Review Wild Card purchase</button>
   </article>
  </div>
  {review&&<div className="ccol-notice" role="group" aria-label="Confirm Wild Card action"><CardTradePreview give={review.operation==='exchange_wild'?source:target}/><h3>{review.operation==='exchange_wild'?'Exchange five extra copies?':'Spend one Wild Card?'}</h3><p>{review.operation==='exchange_wild'?`Use five copies of ${sourceCard?.name}. Keep at least one original and receive one ${CARD_RARITIES[stars]} Wild Card.`:`Spend one ${CARD_RARITIES[stars]} Wild Card to unlock ${targetCard?.name}.`}</p><button className="btn-gold" disabled={locked} onClick={()=>void confirm()}>Confirm {review.operation==='exchange_wild'?'exchange':'purchase'}</button><button className="btn-ghost-gold" disabled={actions.busy} onClick={()=>setReview(null)}>Cancel</button></div>}
  {message&&<p className="ccol-notice" role="status">{message}</p>}
 </section>;
}
