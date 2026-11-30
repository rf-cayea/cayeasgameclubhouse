import {useRef} from 'react';
import {useEconomyAction} from '@/lib/economy-api';
import {ECONOMY_CATALOG,fragmentCashValue} from '@/lib/economy-protocol';
export function FragmentExchange({itemId,userId,available}:{itemId:string;userId:string|null;available:number}){
 const action=useEconomyAction(userId),pending=useRef<string|null>(null),item=ECONOMY_CATALOG.find(item=>item.id===itemId);
 if(!userId||!item||available<1)return null;
 const value=fragmentCashValue(item);
 async function exchange(){pending.current??=crypto.randomUUID();const result=await action.run({operation:'exchange_fragments',itemId,count:1,requestId:pending.current},`One spare fragment exchanged for ${value} CH Cash.`);if(result)pending.current=null;}
 return <div className="fragment-exchange"><p>{available} unused {available===1?'fragment':'fragments'} available</p><button disabled={action.busy} onClick={()=>void exchange()}>{action.busy?'Exchanging…':pending.current?'Retry fragment exchange':`Exchange 1 fragment · +${value} CH Cash`}</button><small>Your item stays owned and equipped.</small>{action.error&&<p role="alert">{action.error}</p>}{action.notice&&<p role="status">{action.notice}</p>}</div>;
}
