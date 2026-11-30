import {it,expect} from 'vitest';
import {RoomStore} from '../server/rooms';
import {CloudRoomStore} from '../server/cloud-rooms';
import {TestD1} from './helpers/d1';
import {randomUUID} from 'node:crypto';
const actor={principal:'member:11111111-1111-4111-8111-111111111111',jokers:false};
it.each(['node','d1'] as const)('%s preserves normal Gin and offers verified Quick 50 matches',async backend=>{
 const db=backend==='d1'?new TestD1():null,store=db?new CloudRoomStore(db):new RoomStore(':memory:'),raw=db?.sqlite??(store as RoomStore).db;
 try{
  for(const target of [undefined,100,50]){
   const result=await store.command(actor,{operation:'create',name:'Player',options:{mode:'bot',variant:'gin',seats:2,level:'easy',jokers:false,...(target?{target}:{})}});
   expect(result.view.target).toBe(target??100);
   const room=JSON.parse(String(raw.prepare('SELECT data FROM rooms WHERE code=?').get(result.view.code)!.data));
   Object.assign(room.state,{turn:0,phase:'play',opening:null,scores:[45,0],hands:[['AS','2S','3S','4S','5S','6S','7S','8S','9S','TS','KD'],['KC','QC','JC','9C','8C','7C','6C','5C','4C','3C']],mustUse:null,drewDiscard:null});
   raw.prepare('UPDATE rooms SET data=? WHERE code=?').run(JSON.stringify(room),room.code);
   const command={operation:'move' as const,code:room.code,revision:result.view.revision,requestId:randomUUID(),move:{t:'discard' as const,card:'KD',knock:true}};
   const ended=(await store.command(actor,command)).view;
   expect(ended.players[0].score).toBe(70);
   expect(ended.phase).toBe(target===50?'gameOver':'roundOver');
   if(target===50){
    expect(ended.status).toBe('finished');
    const outbox=raw.prepare('SELECT payload FROM reward_outbox WHERE room_code=?').get(room.code)!;
    expect(JSON.parse(String(outbox.payload)).target).toBe(50);
    await store.command(actor,command);
    expect(raw.prepare('SELECT count(*) n FROM reward_outbox WHERE room_code=?').get(room.code)!.n).toBe(1);
   }else{
    const next=(await store.command(actor,{operation:'move',code:room.code,revision:ended.revision,requestId:randomUUID(),move:{t:'next'}})).view;
    expect(next.target).toBe(100);
   }
  }
  const rival={principal:'member:22222222-2222-4222-8222-222222222222',jokers:false};
  let online=(await store.command(actor,{operation:'create',name:'Player',options:{mode:'online',variant:'gin',seats:2,level:'easy',jokers:false,target:50}})).view;
  expect(online.target).toBe(50);
  await store.command(rival,{operation:'join',code:online.code,name:'Friend'});
  online=(await store.command(rival,{operation:'ready',code:online.code,ready:true})).view;
  online=(await store.command(actor,{operation:'start',code:online.code,revision:online.revision})).view;
  expect(online.target).toBe(50);
  expect((await store.get(online.code,rival.principal)).target).toBe(50);
  for(const [variant,target] of [['gin',25],['gin',500],['classic',50],['r500',50]] as const){
   await expect(Promise.resolve().then(()=>store.command(actor,{operation:'create',name:'Player',options:{mode:'bot',variant,seats:2,level:'easy',jokers:false,target}}))).rejects.toThrow();
  }
 }finally{if(db)db.sqlite.close();else (store as RoomStore).close();}
});
