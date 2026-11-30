import type { PlayingDeck } from '@/lib/playing-decks';
import { cardLabel } from '@/lib/hand-order';
import { fourKingdomsFace, fourKingdomsSheetUrl } from '@/lib/four-kingdoms-deck';

export function FourKingdomsCard({card, deck, hidden, id}: {card?:string;deck:PlayingDeck;hidden:boolean;id:string}) {
 const face = !hidden && card ? fourKingdomsFace(card) : null;
 return <svg viewBox="0 0 100 140" role="img" aria-label={hidden ? `${deck.name} card back` : cardLabel(card!)} className="card-artwork spades-card-art" data-deck={deck.id} data-deck-theme="four-kingdoms" data-artwork={hidden ? 'four-kingdoms-back' : `four-kingdoms-${card}`} style={{background:deck.paper}}>
  <defs><clipPath id={id}><rect x=".5" y=".5" width="99" height="139" rx="6"/></clipPath>
   <pattern id={id+'-weave'} width="12" height="12" patternUnits="userSpaceOnUse"><path d="M6 0L12 6L6 12L0 6Z" fill="none" stroke="#cba454" strokeWidth=".5"/><circle cx="6" cy="6" r="1" fill="#cba454"/></pattern>
  </defs>
  <g clipPath={`url(#${id})`}>
   {hidden ? <g data-painted-panel="19">
    <rect width="100" height="140" fill="#152b2a"/><rect x="5" y="5" width="90" height="130" rx="5" fill={`url(#${id}-weave)`} stroke="#e0b96c" strokeWidth="2"/>
    {[false,true].map(flip=><g key={String(flip)} transform={flip?'rotate(180 50 70)':undefined}>
     <path d="M10 30V10H30M70 10H90V30M14 25Q14 14 25 14M75 14Q86 14 86 25" fill="none" stroke="#f4d498" strokeWidth="1.5"/>
     <path d="M42 31L40 22L46 26L50 19L54 26L60 22L58 31Z" fill="#e0b96c"/>
    </g>)}
    <path d="M50 42L78 70L50 98L22 70Z" fill="#f9e5b3" stroke="#e0b96c" strokeWidth="3"/>
    <path d="M50 46V94M26 70H74" stroke="#bf9550"/>
    <text x="50" y="65" textAnchor="middle" fill="#17232b" fontSize="20">♠</text>
    <text x="65" y="76" textAnchor="middle" fill="#b32532" fontSize="18">♥</text>
    <text x="50" y="92" textAnchor="middle" fill="#1155bc" fontSize="20">♦</text>
    <text x="35" y="76" textAnchor="middle" fill="#12603d" fontSize="18">♣</text>
   </g> : face && <svg width="100" height="140" viewBox={`${face.x} ${face.y} ${face.width} ${face.height}`} preserveAspectRatio="none" overflow="hidden" aria-hidden="true" data-painted-panel={card}>
    <image href={fourKingdomsSheetUrl(face.sheet)} width="1536" height="1024"/>
   </svg>}
  </g>
 </svg>;
}
