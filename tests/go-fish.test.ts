import {it,expect} from 'vitest';
import {newFish,fishAsk,fishRank,fishRequest,fishAnswer,fishDraw,type FishState} from '../src/lib/go-fish';
import {fishCommand} from '../server/go-fish';
import {TestD1} from './helpers/d1';
it('finishes legal games with thirteen books and conserves 52 cards',()=>{for(let seed=1;seed<15;seed++){let n=seed;const random=()=>((n=(n*1664525+1013904223)>>>0)/4294967296);let s=newFish(random);for(let i=0;i<5000&&!s.finished;i++){const h=s.hands[s.turn];s=fishAsk(s,s.turn,fishRank(h[Math.floor(random()*h.length)]));expect(s.hands.flat().length+s.stock.length+s.books.flat().length*4).toBe(52);}expect(s.finished).toBe(true);expect(s.books.flat()).toHaveLength(13);expect(Math.max(...s.books.map(b=>b.length))).toBeGreaterThan(6);}});
it('validates rank ownership and hides stock and opponent cards',async()=>{const db=new TestD1();try{const a=await fishCommand(db,'guest:a',{op:'create'});expect(a.hands[1].every(c=>c==='?')).toBe(true);expect(a.stock.every(c=>c==='?')).toBe(true);await expect(fishCommand(db,'guest:b',{op:'read',id:a.id})).rejects.toMatchObject({status:404});await expect(fishCommand(db,'guest:a',{op:'ask',id:a.id,revision:99,rank:'Z'})).rejects.toMatchObject({status:409});expect(()=>fishAsk(newFish(),0,'Z')).toThrow('rank');}finally{db.sqlite.close();}});

import {EconomyStore} from '../server/economy';
import {randomUUID} from 'node:crypto';
import {ECONOMY_CATALOG} from '../src/lib/economy-protocol';
it('credits only Go Fish points, deduplicates wins and earns a crate every five wins',async()=>{const db=new TestD1();try{const store=new EconomyStore(db),principal='member:'+randomUUID(),match=randomUUID();await store.creditGoFish(principal,match);await store.creditGoFish(principal,match);let w=await store.wallet({principal});expect(w.go_fish_points).toBe(40);expect(w.rummy_points).toBe(0);expect(w.dice_points).toBe(0);for(let i=0;i<4;i++)await store.creditGoFish(principal,randomUUID());const v=await store.read({principal});expect(v.stats.goFishWins).toBe(5);expect(v.rewardCrates?.['go-fish'].unopened).toBe(1);expect(v.achievements.filter(a=>a.group==='go-fish'&&a.unlocked).length).toBeGreaterThan(0);const crate=v.rewardCrates!['go-fish'].available[0];expect(crate).toBeTruthy();const opened=await store.command({principal},{operation:'open_reward_crate',collection:'go-fish',crateId:crate.id});expect(opened.receipt.crate?.cash).toBeGreaterThanOrEqual(15);expect(opened.receipt.crate?.cash).toBeLessThanOrEqual(40);expect(opened.receipt.crate?.itemId).toBeTruthy();const again=await store.command({principal},{operation:'open_reward_crate',collection:'go-fish',crateId:crate.id});expect(again.receipt.alreadyApplied).toBe(true);expect(again.wallet.points).toBe(opened.wallet.points);}finally{db.sqlite.close();}});
it('separates Backgammon items from standard dice and poker dice points',()=>{expect(ECONOMY_CATALOG.find(i=>i.id.startsWith('bg-board-'))?.currency).toBe('backgammon_points');expect(ECONOMY_CATALOG.find(i=>i.slot==='poker_dice')).toBeUndefined();});

import {fishRoom} from '../server/go-fish-rooms';
it('online rooms preserve private hands, reject guest bypass and stale moves',async()=>{
 const db=new TestD1();try{
 const host='member:'+randomUUID(),peer='member:'+randomUUID();
 const a=await fishRoom(db,host,{op:'create',computer:false});expect(a.waiting).toBe(true);
 await expect(fishRoom(db,'guest:outsider',{op:'join',code:a.code,computer:true})).rejects.toMatchObject({status:401});
 const b=await fishRoom(db,peer,{op:'join',code:a.code});expect(b.waiting).toBe(false);expect(b.seat).toBe(1);expect(b.state.hands[0].every(c=>c==='?')).toBe(true);expect(b.state.stock.every(c=>c==='?')).toBe(true);
 const current=await fishRoom(db,host,{code:a.code});expect(current.state.hands[0].every(c=>c!=='?')).toBe(true);expect(current.state.hands[1].every(c=>c==='?')).toBe(true);
 await expect(fishRoom(db,host,{op:'ask',code:a.code,revision:0,rank:fishRank(current.state.hands[0][0])})).rejects.toMatchObject({status:409});
 const ended=await fishRoom(db,host,{op:'leave',code:a.code});expect(ended.state.finished).toBe(true);expect(ended.state.winner).toBeNull();
 }finally{db.sqlite.close();}
});
it('computer tables complete without stalling and keep the hand private',async()=>{
 const db=new TestD1();try{let room=await fishRoom(db,'guest:fish',{op:'create',computer:true,level:'hard'});for(let i=0;i<1000&&!room.state.finished;i++){
 const request=room.state.request, hand=room.state.hands[0];
 const input={code:room.code,revision:room.revision};
 if(request?.phase==='answer'){
   expect(request.asker).toBe(1);
   const matches=hand.filter(card=>fishRank(card)===request.rank);
   room=await fishRoom(db,'guest:fish',matches.length?{...input,op:'give',cards:matches}:{...input,op:'go-fish'});
 }else if(request?.phase==='draw'){
   expect(request.asker).toBe(0);
   room=await fishRoom(db,'guest:fish',{...input,op:'draw'});
 }else{
   expect(room.state.turn).toBe(0);expect(hand.length).toBeGreaterThan(0);
   room=await fishRoom(db,'guest:fish',{...input,op:'ask',rank:fishRank(hand[0])});
 }
 }expect(room.state.finished).toBe(true);expect(room.state.books.flat()).toHaveLength(13);expect(room.state.hands[1].every(c=>c==='?')).toBe(true);
 }finally{db.sqlite.close();}
});


it('waits for an explicit answer and only transfers the selected matching cards', () => {
  const original: FishState = { hands: [['KC', 'KS'], ['KD', 'KH', '7H']], stock: ['AH'], books: [[], []], turn: 0, winner: null, finished: false, message: '' };
  const pending = fishRequest(original, 0, 'K');
  expect(pending.hands).toEqual(original.hands);
  expect(pending.request).toEqual({ asker: 0, rank: 'K', phase: 'answer' });
  expect(() => fishAnswer(pending, 0, ['KC'])).toThrow();
  expect(() => fishAnswer(pending, 1, null)).toThrow();
  for (const cards of [['KD'], ['KD', 'KD'], ['KD', '7H']]) {
    expect(() => fishAnswer(pending, 1, cards)).toThrow();
  }
  const transfer = fishAnswer(pending, 1, ['KH', 'KD']);
  expect(transfer.books[0]).toEqual(['K']);
  expect(transfer.hands[1]).toEqual(['7H']);
  expect(transfer.request).toBeUndefined();
  expect(transfer.turn).toBe(0);
});

it('waits for the asker to draw after Go Fish and keeps the turn on a matching draw', () => {
  const original: FishState = { hands: [['8C'], ['7H']], stock: ['3H', '8D'], books: [[], []], turn: 0, winner: null, finished: false, message: '' };
  const pending = fishRequest(original, 0, '8');
  expect(() => fishDraw(pending, 0)).toThrow();
  const told = fishAnswer(pending, 1, null);
  expect(told.stock).toEqual(original.stock);
  expect(() => fishDraw(told, 1)).toThrow();
  const draw = fishDraw(told, 0);
  expect(draw.hands[0]).toEqual(['8C', '8D']);
  expect(draw.stock).toEqual(['3H']);
  expect(draw.turn).toBe(0);
  expect(draw.request).toBeUndefined();
});

it('keeps an online request across reloads and rejects stale, incomplete or repeated transfers', async () => {
  const db = new TestD1();
  try {
    const host = 'member:' + randomUUID(), peer = 'member:' + randomUUID();
    const created = await fishRoom(db, host, { op: 'create', computer: false });
    await fishRoom(db, peer, { op: 'join', code: created.code });
    const stored = JSON.parse(db.sqlite.prepare('SELECT data FROM go_fish_rooms WHERE code=?').get(created.code)!.data as string);
    stored.state = { hands: [['KC','KS'], ['KD','KH','7H']], stock: ['AH'], books: [[], []], turn: 0, winner: null, finished: false, message: '' };
    db.sqlite.prepare('UPDATE go_fish_rooms SET data=? WHERE code=?').run(JSON.stringify(stored), created.code);
    const ask = await fishRoom(db, host, { op: 'ask', code: created.code, revision: stored.revision, rank: 'K' });
    expect(ask.state.hands).toEqual([['KC','KS'], ['?','?','?']]);
    const peerView = await fishRoom(db, peer, { code: created.code });
    expect(peerView.state.request).toEqual({ asker: 0, phase: 'answer', rank: 'K' });
    expect(peerView.state.hands[0]).toEqual(['?','?']);
    await expect(fishRoom(db, peer, { op:'go-fish', code:created.code, revision:ask.revision })).rejects.toMatchObject({status:400});
    const giving = { op:'give', code:created.code, revision:ask.revision, cards:['KD','KH'] };
    const result = await fishRoom(db, peer, giving);
    expect(result.state.books[0]).toEqual(['K']);
    await expect(fishRoom(db, peer, giving)).rejects.toMatchObject({status:409});
  } finally { db.sqlite.close(); }
});
