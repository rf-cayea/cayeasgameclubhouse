import {useEffect,useRef,useState} from 'react';
import {matchRequest,MatchRequestError} from './matchmaking-api';
import type {PokerAction,PokerRequest,PokerResponse} from './poker-protocol';
const message=(e:unknown)=>e instanceof Error?e.message:'The table could not connect.';
function saved(key:string,value?:PokerRequest|null){try{if(value===undefined)return JSON.parse(sessionStorage.getItem(key)??'null') as PokerRequest|null;if(value)sessionStorage.setItem(key,JSON.stringify(value));else sessionStorage.removeItem(key);}catch{}return null;}
export function usePokerRooms(userId:string|null,ready:boolean){
 const scope=`poker:pending:${userId??'guest'}`,[data,setData]=useState<PokerResponse|null>(null),[error,setError]=useState(''),[connected,setConnected]=useState(false),[pending,setPending]=useState(false),[retry,setRetry]=useState<PokerRequest|null>(()=>saved(scope));
 const epoch=useRef(0),busy=useRef(false),mounted=useRef(true),current=useRef(data);current.current=data;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;++epoch.current;};},[]);
 useEffect(()=>{if(!ready)return;const controller=new AbortController();let timer:number|undefined;
  async function poll(){const generation=epoch.current;try{const value=await matchRequest<PokerResponse>('/api/poker',userId,undefined,controller.signal);if(!controller.signal.aborted&&generation===epoch.current&&!busy.current){setData(previous=>previous?.room&&value.room?.code===previous.room.code&&value.room.revision<previous.room.revision?previous:value);setConnected(true);}}catch(e){if(!controller.signal.aborted&&generation===epoch.current&&!busy.current){setConnected(false);setError(message(e));}}finally{if(!controller.signal.aborted)timer=window.setTimeout(poll,current.current?.room?1100:4500);}}
  void poll();return()=>{controller.abort();window.clearTimeout(timer);};
 },[ready,userId]);
 async function send(action:PokerAction,previous?:PokerRequest){if(busy.current||!connected||retry&&!previous)return false;const payload=previous??{...action,requestId:crypto.randomUUID()};busy.current=true;++epoch.current;setPending(true);setError('');saved(scope,payload);
  try{const result=await matchRequest<PokerResponse>('/api/poker',userId,payload);if(!mounted.current)return false;++epoch.current;setData(result);setRetry(null);saved(scope,null);return true;}
  catch(e){++epoch.current;if(mounted.current){setError(message(e));if(!(e instanceof MatchRequestError)||e.status>=500)setRetry(payload);else{saved(scope,null);setRetry(null);}}return false;}
  finally{busy.current=false;if(mounted.current)setPending(false);}
 }
 return {data,error,connected,pending,retry,send};
}
