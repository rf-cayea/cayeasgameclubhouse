import {randomInt, randomUUID} from 'node:crypto';
import {newFish, fishRequest, fishAnswer, fishDraw, fishRank, type FishState} from '../src/lib/go-fish';
import type {D1Binding} from './database';
import {EconomyStore} from './economy';
import {RummyError} from '../src/lib/rummy-protocol';

export type FishLevel='easy'|'normal'|'hard';
export interface FishRoom {code:string;revision:number;seat:number;count:number;waiting:boolean;computer:boolean;level:FishLevel;state:FishState}
interface Stored {code:string;revision:number;members:string[];state:FishState;waiting:boolean;computer:boolean;level:FishLevel}
export const FISH_ROOM_SCHEMA='CREATE TABLE IF NOT EXISTS go_fish_rooms(code TEXT PRIMARY KEY,revision INTEGER NOT NULL,data TEXT NOT NULL)';

function advanceComputer(state: FishState, level: FishLevel): FishState {
  if (state.finished) return state;
  const request = state.request;
  if (request?.phase === 'answer' && request.asker === 0) {
    const matches = state.hands[1].filter(card => fishRank(card) === request.rank);
    state = fishAnswer(state, 1, matches.length ? matches : null);
  } else if (request?.phase === 'draw' && request.asker === 1) {
    state = fishDraw(state, 1);
  }
  if (state.finished || state.request || state.turn !== 1) return state;
  const counts = new Map<string, number>();
  for (const card of state.hands[1]) {
    const rank = fishRank(card);
    counts.set(rank, (counts.get(rank) ?? 0) + 1);
  }
  const ranks = [...counts.keys()], strongest = Math.max(...counts.values());
  const pairs = ranks.filter(rank => (counts.get(rank) ?? 0) > 1);
  const choices = level === 'hard' ? ranks.filter(rank => counts.get(rank) === strongest)
    : level === 'normal' && pairs.length && randomInt(100) < 65 ? pairs : ranks;
  return fishRequest(state, 1, choices[randomInt(choices.length)]);
}

export async function fishRoom(db:D1Binding,principal:string,input:Record<string,unknown>):Promise<FishRoom>{
  await db.prepare(FISH_ROOM_SCHEMA).run();
  if(['create','join'].includes(String(input.op))&&input.computer!==true&&!principal.startsWith('member:'))throw new RummyError('Sign in to create or join online Go Fish tables.',401);
  let code=String(input.code??'').toUpperCase();
  if(input.op==='create'){
    code=randomUUID().slice(0,8).toUpperCase();
    const computer=input.computer===true,level:FishLevel=input.level==='easy'||input.level==='hard'?input.level:'normal';
    const room:Stored={code,revision:0,members:computer?[principal,'computer:1']:[principal],state:newFish(()=>randomInt(0x1000000)/0x1000000),waiting:!computer,computer,level};
    await db.prepare('INSERT INTO go_fish_rooms VALUES(?,0,?)').bind(code,JSON.stringify(room)).run();
  }
  if(!/^[A-F0-9]{8}$/.test(code))throw new RummyError('Enter an eight-character table code.');
  const row=await db.prepare('SELECT data FROM go_fish_rooms WHERE code=?').bind(code).first<{data:string}>();
  if(!row)throw new RummyError('Go Fish table not found.',404);
  const room=JSON.parse(row.data) as Stored,previous=room.revision;
  let seat=room.members.indexOf(principal);
  if(input.op==='join'&&seat<0&&room.waiting&&room.members.length<2&&!room.state.finished){seat=room.members.length;room.members.push(principal);room.waiting=false;room.revision++;}
  if(!room.computer&&!principal.startsWith('member:'))throw new RummyError('Sign in to join this online Go Fish table.',401);
  if(seat<0)throw new RummyError('This Go Fish table is full or closed.',403);
  const op=String(input.op??'read');
  if (op === 'ask' || op === 'give' || op === 'go-fish' || op === 'draw') {
    if (room.waiting || room.state.finished || input.revision !== room.revision) {
      throw new RummyError('Refresh the table before making another move.', 409);
    }
    try {
      if (op === 'ask') room.state = fishRequest(room.state, seat, String(input.rank));
      if (op === 'give') {
        if (!Array.isArray(input.cards) || input.cards.length > 3 || input.cards.some(card => typeof card !== 'string')) {
          throw new Error('Select the matching cards in your hand.');
        }
        room.state = fishAnswer(room.state, seat, input.cards);
      }
      if (op === 'go-fish') room.state = fishAnswer(room.state, seat, null);
      if (op === 'draw') room.state = fishDraw(room.state, seat);
      if (room.computer) room.state = advanceComputer(room.state, room.level);
    } catch (error) {
      throw new RummyError(error instanceof Error ? error.message : 'That Go Fish move is unavailable.');
    }
    room.revision++;
  }
  if(op==='leave'&&!room.state.finished){room.state.finished=true;room.state.winner=null;delete room.state.request;room.state.message='A player left the table. This match does not earn rewards.';room.waiting=false;room.revision++;}
  if(room.revision!==previous){
    const saved=await db.prepare('UPDATE go_fish_rooms SET revision=?,data=? WHERE code=? AND revision=? RETURNING code').bind(room.revision,JSON.stringify(room),code,previous).first();
    if(!saved)throw new RummyError('Another player acted. Refresh the table.',409);
  }
  if(room.state.finished&&room.state.winner!==null){
    const matchId=room.code.toLowerCase().padEnd(32,'0').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
    await new EconomyStore(db).settleGoFish(principal,matchId,room.state.winner,room.computer,room.level,room.members);
  }
  const state=structuredClone(room.state);
  state.hands=state.hands.map((hand,index)=>index===seat&&!room.waiting?hand:hand.map(()=>'?'));
  state.stock=state.stock.map(()=>'?');
  return{code,revision:room.revision,seat,count:room.members.length,waiting:room.waiting,computer:room.computer,level:room.level,state};
}
