import {useRef} from 'react';
import {EconomyRequestError,useEconomyAction} from '@/lib/economy-api';
import {fragmentCashValue} from '@/lib/economy-protocol';
import {useStoreCatalog} from '@/lib/use-store-catalog';
export function FragmentExchange({itemId,userId,available}:{itemId:string;userId:string|null;available:number}){
 const catalog=useStoreCatalog();
 const action=useEconomyAction(userId),pending=useRef<{requestId:string;expectedCash:number;userId:string;itemId:string}|null>(null),item=catalog.items?.find(item=>item.id===itemId);
 if(!userId||available<1)return null;
 if(!item)return <p role="status">{catalog.error || 'Checking fragment exchange value…'} {catalog.error && <button onClick={()=>void catalog.refresh()}>Retry prices</button>}</p>;
 const value=fragmentCashValue(item);
 async function exchange(){if(!userId)return; if(pending.current?.userId!==userId||pending.current.itemId!==itemId)pending.current=null; pending.current??={requestId:crypto.randomUUID(),expectedCash:value,userId,itemId};const result=await action.run({operation:'exchange_fragments',itemId,count:1,requestId:pending.current.requestId,expectedCash:pending.current.expectedCash},result=>{const receipt=result.receipt;if(receipt.type!=='fragment_conversion'||receipt.itemId!==itemId||receipt.fragmentCount!==1||typeof receipt.cash!=='number'||!Number.isSafeInteger(receipt.cash)||receipt.cash<1)throw new Error('The exchange could not be confirmed. Retry the same exchange.');return receipt.alreadyApplied?`Earlier exchange confirmed: ${receipt.cash} CH Cash. No additional exchange was made.`:`One spare fragment exchanged for ${receipt.cash} CH Cash.`;},cause=>{if(cause instanceof EconomyRequestError&&cause.code==='fragment_exchange_price_changed'){pending.current=null;void catalog.refresh();}});if(result)pending.current=null;}
 return <div className="fragment-exchange"><p>{available} unused {available===1?'fragment':'fragments'} available</p><button disabled={action.busy} onClick={()=>void exchange()}>{action.busy?'Exchanging…':pending.current?'Retry fragment exchange':`Exchange 1 fragment · +${value} CH Cash`}</button><small>Your item stays owned and equipped.</small>{action.error&&<p role="alert">{action.error}</p>}{action.notice&&<p role="status">{action.notice}</p>}</div>;
}
