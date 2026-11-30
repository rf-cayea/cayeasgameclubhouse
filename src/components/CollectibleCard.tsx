import {useExperience,artworkUrl} from '@/lib/experience';
import '@/styles/collectibles.css';
import { CARD_RARITIES, type CollectibleCard as Card } from '../lib/collectibles';

export function CollectibleCard({card,count,onClick,large=false,selected,disabled=false}:{card:Card;count?:number;onClick?:()=>void;large?:boolean;selected?:boolean;disabled?:boolean}) {
 useExperience();
 return <button type="button" className={`ccol-card ${large?'ccol-large':''}`} aria-pressed={selected} disabled={disabled} data-stars={card.stars} data-owned={count===undefined||count>0} data-card-id={card.id} onClick={onClick} aria-label={`${card.name}, ${card.stars} star ${CARD_RARITIES[card.stars]}${count!==undefined?`, ${count} owned`:''}`}>
  <span className="ccol-engraving" aria-hidden="true">{[0,1,2,3].map(corner=><span key={corner}/>)}</span>
  <span className="ccol-card-head">CAYEA’S COLLECTIBLES</span>
  <span className="ccol-art" role="img" aria-label={card.name} style={{backgroundImage:`url("${artworkUrl(card.art)}")`,backgroundSize:card.singleImage?'cover':undefined,backgroundPosition:card.singleImage?'center':`${card.panel%3*50}% ${Math.floor(card.panel/3)*100}%`}}/>
  <span className="ccol-name">{card.name}</span>
  <span className="ccol-card-edition"><span>Harvest &amp; Hearth</span><span>{String(card.number).padStart(2,'0')} / 100</span></span>
  <span className="ccol-card-foot"><span className="ccol-stars" aria-hidden="true">{'★'.repeat(card.stars)}</span><span>{CARD_RARITIES[card.stars]}</span></span>
  {count!==undefined&&<span className="ccol-count">{count===0?'Not collected':count===1?'Collected':`${count} copies`}</span>}
 </button>;
}
