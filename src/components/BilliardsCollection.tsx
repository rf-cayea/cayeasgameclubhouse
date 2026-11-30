import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useClubhouse } from '@/lib/clubhouse';
import { POOL_TABLES, POOL_CUES, CLASSIC_POOL, CLASSIC_CUE, equippedPool } from '@/lib/billiards-designs';
import { equipStoreItem } from '@/lib/store';
import { notifyEconomy } from '@/lib/economy-api';
import { StorePurchaseControls } from './StorePurchaseControls';
import { BilliardsTable } from './BilliardsTable';
import { PoolCue } from './PoolArtwork';
import { rack } from '@/lib/billiards';
import '@/styles/billiards.css';
const noop=()=>{};
const sample=rack(8);
export function BilliardsCollection({store=false}:{store?:boolean}) {
 const {user,wallet,applyWallet}=useClubhouse();
 const [tab,setTab]=useState(0),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const choices=tab?[CLASSIC_CUE,...POOL_CUES]:[CLASSIC_POOL,...POOL_TABLES];
 const items=choices.filter(d=>store||!d.price||wallet?.owned.includes(d.id));
 const current=Math.min(page,Math.max(0,Math.ceil(items.length/4)-1));
 const selected=equippedPool(wallet),equipped=tab?selected.cueDesign.id:selected.tableDesign.id;
 async function equip(id:string,slot:string){
  if(!user||busy)return;const owner=user.id;setBusy(true);setError('');
  try{const result=await equipStoreItem(slot,id,owner);applyWallet(owner,result.wallet);notifyEconomy();}
  catch(e){setError(e instanceof Error?e.message:'Could not equip design.');}finally{setBusy(false);}
 }
 return <section className="pool-collection">
 <p>Fifteen artisan tables and fifteen matching cues. Carved rails, precious-metal inlays and detailed cue wraps. Cosmetics use earned CH Cash and apply to your view in every Billiards mode.</p>
 <div className="pool-design-tabs"><button className="btn-ghost-gold" aria-pressed={tab===0} onClick={()=>{setTab(0);setPage(0);}}>Tables · 15 designs</button><button className="btn-ghost-gold" aria-pressed={tab===1} onClick={()=>{setTab(1);setPage(0);}}>Pool cues · 15 designs</button></div>
 <div className="pool-design-grid">{items.slice(current*4,current*4+4).map(d=><article key={d.id}>
 <div className={`pool-design-preview ${tab?'is-cue':''}`}>{tab?<svg viewBox="-150 -12 150 24" role="img" aria-label={d.name}><PoolCue design={d}/></svg>:<BilliardsTable tableDesign={d} state={sample} balls={sample.balls} aim={0} active={false} portrait={false} placing={false} showCall={false} pocket={2} power={0} onAim={noop} onPlace={noop} onPocket={noop}/>}</div>
 <h3>{d.name}</h3><p>{d.description}.</p>
 {d.price?store&&<StorePurchaseControls itemId={d.id} userId={user?.id??null} wallet={wallet}/>:<p>Included</p>}
 {user&&(!d.price||wallet?.owned.includes(d.id))&&<button className="btn-ghost-gold" disabled={busy||equipped===d.id} onClick={()=>void equip(d.id,d.slot)}>{equipped===d.id?'Equipped':'Equip'}</button>}
 </article>)}</div>
 {items.length>4&&<div className="pool-design-tabs"><button className="btn-ghost-gold" disabled={!current} onClick={()=>setPage(current-1)}>Previous</button><span>{current+1} / {Math.ceil(items.length/4)}</span><button className="btn-ghost-gold" disabled={(current+1)*4>=items.length} onClick={()=>setPage(current+1)}>Next</button></div>}
 {error&&<p role="alert">{error}</p>}
 <Link className="btn-ghost-gold" to={store?'/games/billiards':'/store'} search={store?{}:{category:'billiards'}}> {store?'Play Billiards':'Shop tables & cues'}</Link>
 </section>;
}
