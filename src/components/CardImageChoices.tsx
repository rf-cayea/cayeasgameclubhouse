import {useState} from 'react';
import {SEASON_CARDS,type CollectibleCard as Card} from '@/lib/collectibles';
import {CollectibleCard} from './CollectibleCard';
export function CardImageChoices({label,cards,value,onChange,disabled=false}:{label:string;cards:readonly Card[];value:string;onChange:(id:string)=>void;disabled?:boolean}){
 const [page,setPage]=useState(0),current=Math.min(page,Math.max(0,Math.ceil(cards.length/6)-1));
 if(!cards.length)return null;
 return <section className="ccol-image-choices" aria-label={label}><h4>{label}</h4><p>Tap a card image to select it.</p><div className="ccol-image-choice-grid">{cards.slice(current*6,current*6+6).map(card=><CollectibleCard key={card.id} card={card} selected={value===card.id} disabled={disabled} onClick={()=>onChange(card.id)}/>)}</div>{cards.length>6&&<div className="ccol-pages"><button type="button" disabled={!current} onClick={()=>setPage(current-1)}>Previous images</button><span>{current+1} / {Math.ceil(cards.length/6)}</span><button type="button" disabled={(current+1)*6>=cards.length} onClick={()=>setPage(current+1)}>Next images</button></div>}</section>;
}
export function CardTradePreview({give,want}:{give?:string|null;want?:string|null}){
 return <div className="ccol-trade-preview" aria-label="Cards in this trade">{[give,want].filter(Boolean).map((id,index)=>{const card=SEASON_CARDS.find(c=>c.id===id);return card?<div key={index}><CollectibleCard card={card}/></div>:null;})}</div>;
}
