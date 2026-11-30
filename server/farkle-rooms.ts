import {RANKED_WIN_SQL,rankedWinRows} from './leaderboards';
import {DAILY_COMPLETION_SQL,dailyCompletionRows} from './daily-completions';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { D1Binding, D1Statement } from './database';
import type { Identity } from './rooms';
import { RummyError } from '../src/lib/rummy-protocol';
import { containsProfanity } from '../src/lib/moderation';
import { memberId, type RewardView } from '../src/lib/rummy-rewards';
import { CARD_WIN_POINTS } from '../src/lib/reward-rates';
import { FARKLE_PARTY, FARKLE_TARGET, FARKLE_FAST_TARGET, applyFarkleMove, farkleBotMove, newFarkle, parseFarkleMove, type FarkleState } from '../src/lib/farkle';
import type { FarkleCommand, FarkleOptions, FarkleRoomView } from '../src/lib/farkle-protocol';
import { farkleRewardTier, farkleWinner, type FarkleMatchReward } from '../src/lib/farkle-rewards';

interface Member { id: string; principal: string; name: string; ready: boolean; seat: number }
interface Room { dailyTracking?:boolean; cratePolicy?:number; code: string; matchId: string; owner: string; options: FarkleOptions; members: Member[]; state: FarkleState | null; revision: number; status: FarkleRoomView['status']; createdAt: number; updatedAt: number }
interface StoredRequest { payload: string; response: string }
export interface FarkleCommandResult { view: FarkleRoomView; changed: boolean }
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const CODE = /^[A-F0-9]{8}$/;
const rand = () => randomInt(0,0x100000000)/0x100000000;
const own = (object: Record<string,unknown>, names: string[]) => Object.keys(object).length===names.length&&names.every(name=>Object.hasOwn(object,name));
function nameFor(input: unknown) {
  if(typeof input!=='string')throw new RummyError('Enter a friendly player name.');
  const name=input.normalize('NFKC').trim().replace(/\s+/g,' ');
  if(name.length<2||name.length>24||/[\p{C}<>]/u.test(name)||containsProfanity(name))throw new RummyError('Use a friendly name with 2–24 characters.');
  return name;
}
function settings(input: unknown): FarkleOptions {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new RummyError('Choose Farkle table settings.');
  const value=input as Record<string,unknown>;
  if((!own(value,['mode','seats','level'])&&!own(value,['mode','seats','level','target']))||value.target!==undefined&&value.target!==FARKLE_TARGET&&value.target!==FARKLE_FAST_TARGET||typeof value.mode!=='string'||!['bot','online','solo'].includes(value.mode)||typeof value.seats!=='number'||![1,2,3,4].includes(value.seats)||typeof value.level!=='string'||!['easy','normal','hard'].includes(value.level)||value.mode==='bot'&&value.seats!==2||value.mode==='solo'&&value.seats!==1||value.mode==='online'&&value.seats<2)throw new RummyError('Choose a two-player computer game or a two-, three-, or four-player online table.');
  return {mode:value.mode as FarkleOptions['mode'],seats:value.seats as FarkleOptions['seats'],level:value.level as FarkleOptions['level'],...(value.target!==undefined?{target:value.target as 5000|10000}:{})};
}
function commandFor(input: unknown): FarkleCommand {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new RummyError('Choose a Farkle action.');
  const value=input as Record<string,unknown>;
  if(typeof value.requestId!=='string'||!UUID.test(value.requestId))throw new RummyError('A unique action ID is required.');
  const requestId=value.requestId.toLowerCase();
  if(value.operation==='create'&&own(value,['operation','name','options','requestId']))return {operation:'create',name:nameFor(value.name),options:settings(value.options),requestId};
  if(typeof value.code!=='string'||!CODE.test(value.code))throw new RummyError('Enter an eight-character room code.');
  const code=value.code;
  if(value.operation==='join'&&own(value,['operation','code','name','requestId']))return {operation:'join',code,name:nameFor(value.name),requestId};
  if(value.operation==='ready'&&own(value,['operation','code','ready','requestId'])&&typeof value.ready==='boolean')return {operation:'ready',code,ready:value.ready,requestId};
  if(value.operation==='leave'&&own(value,['operation','code','requestId']))return {operation:'leave',code,requestId};
  if(!Number.isSafeInteger(value.revision)||Number(value.revision)<1)throw new RummyError('Refresh the table before this action.',409,'stale');
  const revision=Number(value.revision);
  if(value.operation==='start'&&own(value,['operation','code','revision','requestId']))return {operation:'start',code,revision,requestId};
  if(value.operation==='move'&&own(value,['operation','code','revision','move','requestId'])) {
    const move=parseFarkleMove(value.move);if(move)return {operation:'move',code,revision,move,requestId};
  }
  throw new RummyError('That Farkle action is invalid.');
}
function pump(state: FarkleState, random = rand) {
  // Bound the computer turn even with repeated hot dice.
  for(let moves=0;moves<240&&state.phase==='play'&&state.players[state.turn]!.bot;moves++) {
    const player=state.players[state.turn]!,move=farkleBotMove(state,state.turn,player.level??'normal',random);
    const next=move&&applyFarkleMove(state,state.turn,move,random);
    if(!next)throw new Error('Farkle computer could not choose a legal action.');
    state=next;
  }
  if(state.phase==='play'&&state.players[state.turn]!.bot)throw new Error('Farkle computer exceeded its turn limit.');
  return state;
}
/** One asynchronous implementation serves both SQLite and hosted D1. Every
 * random roll and command receipt commits in the same revision-guarded batch. */
export class FarkleRoomStore {
  constructor(readonly binding: D1Binding,private readonly now=Date.now,private readonly random=rand) {}
  private stmt(sql:string,...values:unknown[]) {return this.binding.prepare(sql).bind(...values);}
  private first<T=Record<string,unknown>>(sql:string,...values:unknown[]) {return this.stmt(sql,...values).first<T>();}
  private async load(code:string):Promise<Room> {
    if(!CODE.test(code))throw new RummyError('Enter an eight-character room code.');
    const row=await this.first<{data:string}>('SELECT data FROM farkle_rooms WHERE code=?',code);
    if(!row)throw new RummyError('Farkle table not found.',404,'not_found');
    return JSON.parse(row.data) as Room;
  }
  private member(room:Room,principal:string) {
    const value=room.members.find(member=>member.principal===principal);
    if(!value)throw new RummyError('You are not a player at this Farkle table.',403,'not_a_player');
    return value;
  }
  private async partyAccess(principal:string,options:FarkleOptions,owned?:readonly string[]) {
    if(options.seats<3)return;
    const id=memberId(principal);
    const denied=()=>new RummyError('Unlock Farkle Party in the Store for 750 Farkle points or 578 CH Cash first. Every player at a three- or four-player table needs this permanent unlock.',403,'farkle_party_locked');
    if(!id||owned!==undefined&&(!Array.isArray(owned)||!owned.includes(FARKLE_PARTY.id)))throw denied();
    // Long-lived event streams pass their opening identity. Re-read durable
    // ownership so a later entitlement revocation ends that stream as well.
    const row=await this.first<{owned:string}>('SELECT owned FROM economy_wallets WHERE user_id=?',id);
    let collection:unknown;try {collection=JSON.parse(row?.owned??'[]');}catch {collection=[];}
    if(!Array.isArray(collection)||!collection.includes(FARKLE_PARTY.id))throw denied();
  }
  private start(room:Room) {
    const players=room.members.slice().sort((a,b)=>a.seat-b.seat).map(member=>({id:member.id,name:member.name,bot:false}));
    if(room.options.mode==='bot')players.push({id:randomUUID(),name:`${room.options.level[0]!.toUpperCase()+room.options.level.slice(1)} Computer`,bot:true,...{level:room.options.level}});
    room.state=pump(newFarkle(players,room.options.target??FARKLE_TARGET),this.random);room.status='playing';
  }
  private evidence(room:Room):FarkleMatchReward|null {
    const state=room.state;
    if(room.options.mode==='solo'||room.status!=='finished'||!state||state.winners.length!==1)return null;
    const winner=state.winners[0]!,players=state.players.map(player=>({user_id:player.bot?null:memberId(room.members.find(member=>member.id===player.id)?.principal??''),bot:player.bot,level:player.bot?player.level??'normal':null}));
    if(players[winner]!.bot||!players[winner]!.user_id)return null;
    const humans=players.filter(player=>!player.bot);
    if(humans.some(player=>!player.user_id)||new Set(humans.map(player=>player.user_id)).size!==humans.length)return null;
    if(room.options.mode==='online'&&(players.some(player=>player.bot)||humans.length!==room.options.seats))return null;
    if(room.options.mode==='bot'&&(humans.length!==1||players.length!==2))return null;
    const result:FarkleMatchReward={version:1,match_id:room.matchId,...(room.options.target!==undefined?{target:room.options.target}:{}),mode:room.options.mode,players,winner,scores:[...state.scores],completed_at:new Date(this.now()).toISOString()};
    return farkleRewardTier(result.mode,result.players)&&farkleWinner(result)?result:null;
  }
  private async reward(room:Room,principal:string):Promise<RewardView> {
    const none=(message:string):RewardView=>({status:'ineligible',tier:null,amount:0,message});
    if(room.options.mode==='solo')return none('Solo practice: reach the target at your own pace. Competitive win rewards require an opponent.');
    const id=memberId(principal);
    if(!id)return none('Guest games are free to play. Sign in before starting a game to earn Farkle points.');
    if(room.status==='abandoned')return none('This match ended without a reward.');
    const eligible=room.options.mode==='bot'||room.members.length===room.options.seats&&room.members.every(member=>memberId(member.principal));
    if(!eligible)return none('Online reward games require every player to be signed in.');
    const tier=room.options.mode==='bot'?room.options.level:'humans',amount=CARD_WIN_POINTS[tier];
    if(room.status==='finished') {
    const evidence=this.evidence(room);
      if(!evidence)return none(room.state?.winners.length!==1?'The match is a tie. No win points are awarded.':'Only an eligible human winner earns Farkle points.');
      if(evidence.players[evidence.winner!]!.user_id!==id)return none('Only the match winner earns Farkle points.');
      const source=`farkle:win:${room.matchId}`,paid=await this.first<{amount:number}>('SELECT amount FROM economy_ledger WHERE user_id=? AND source=?',id,source);
      return paid?{status:'credited',tier,amount:paid.amount,source,message:`${paid.amount} Farkle points credited to your wallet. Check Rewards for dice crates.`}:{status:'pending',tier,amount,source,message:`Match won! ${amount} Farkle points are being saved.`};
    }
    return {status:'eligible',tier,amount,message:`Win the full ${(room.options.target??FARKLE_TARGET).toLocaleString()}-point match to earn ${amount} Farkle points. Crates: 6 real-player wins or 9 computer wins.`};
  }
  private async view(room:Room,principal:string):Promise<FarkleRoomView> {
    const me=this.member(room,principal);
    return {code:room.code,revision:room.revision,owner:room.owner===principal,status:room.status,options:{...room.options},mySeat:me.seat,
      players:Array.from({length:room.options.seats},(_,seat)=>{
        const member=room.members.find(member=>member.seat===seat),player=room.state?.players[seat];
        return {id:player?.id??member?.id??`seat-${seat}`,name:player?.name??member?.name??'Open seat',bot:player?.bot??false,ready:member?.ready??Boolean(player?.bot),you:me.seat===seat,occupied:Boolean(member||player)};
      }),state:room.state,reward:await this.reward(room,principal)};
  }
  async get(code:string,principal:string,owned?:readonly string[]) {
    const room=await this.load(code);this.member(room,principal);await this.partyAccess(principal,room.options,owned);return this.view(room,principal);
  }
  private prior(principal:string,requestId:string) {return this.first<StoredRequest>('SELECT payload,response FROM farkle_requests WHERE principal=? AND request_id=?',principal,requestId);}
  private async repeated(identity:Identity,command:FarkleCommand,payload:string,prior:StoredRequest):Promise<FarkleCommandResult> {
    if(prior.payload!==payload)throw new RummyError('That action ID already belongs to another action.',409,'request_reused');
    const saved=JSON.parse(prior.response) as FarkleCommandResult;
    if(command.operation==='leave')return {...saved,changed:false};
    return {view:await this.get(saved.view.code,identity.principal,identity.owned),changed:false};
  }
  async command(identity:Identity,input:unknown,attempts=4):Promise<FarkleCommandResult> {
    const command=commandFor(input),payload=JSON.stringify(command),prior=await this.prior(identity.principal,command.requestId);
    if(prior)return this.repeated(identity,command,payload,prior);
    let room:Room,oldRevision:number,leaving:FarkleRoomView|null=null;
    if(command.operation==='create') {
      await this.partyAccess(identity.principal,command.options,identity.owned);
      const active=await this.first<{n:number}>("SELECT count(*) AS n FROM farkle_rooms WHERE json_extract(data,'$.updatedAt')>?",this.now()-86400000);
      if(Number(active?.n??0)>=5000)throw new RummyError('Farkle is busy. Please try again later.',503);
      let code:string;do {code=randomBytes(4).toString('hex').toUpperCase();}while(await this.first('SELECT code FROM farkle_rooms WHERE code=?',code));
      oldRevision=0;room={code,dailyTracking:true,cratePolicy:2,matchId:randomUUID(),owner:identity.principal,options:command.options,members:[{id:randomUUID(),principal:identity.principal,name:command.name,seat:0,ready:true}],state:null,revision:1,status:'waiting',createdAt:this.now(),updatedAt:this.now()};
      if(command.options.mode!=='online')this.start(room);
    } else {
      room=await this.load(command.code);oldRevision=room.revision;
      if(command.operation!=='leave')await this.partyAccess(identity.principal,room.options,identity.owned);
      if(command.operation==='join') {
        const present=room.members.find(member=>member.principal===identity.principal);
        if(!present) {
          if(room.options.mode!=='online'||room.status!=='waiting')throw new RummyError('This table is no longer accepting players.',409,'table_closed');
          if(room.members.length>=room.options.seats)throw new RummyError('This table is full.',409,'table_full');
          const seat=Array.from({length:room.options.seats},(_,seat)=>seat).find(seat=>!room.members.some(member=>member.seat===seat))!;
          room.members.push({id:randomUUID(),principal:identity.principal,name:command.name,seat,ready:false});
        }
      } else {
        const me=this.member(room,identity.principal);
        if(command.operation==='ready') {
          if(room.status!=='waiting')throw new RummyError('This match has already started.',409,'table_closed');
          me.ready=command.ready;
        } else if(command.operation==='start') {
          if(room.owner!==identity.principal)throw new RummyError('Only the table host can start.',403,'not_host');
          if(room.status!=='waiting'||command.revision!==room.revision)throw new RummyError('The table changed. Refresh before starting.',409,'stale');
          if(room.members.length!==room.options.seats||!room.members.every(member=>member.ready))throw new RummyError('Fill every seat and have every player ready up first.',409,'not_ready');
          if(room.options.seats>2)for(const member of room.members)await this.partyAccess(member.principal,room.options);
          // Fill contiguous seats after lobby departures before creating the state.
          room.members.sort((a,b)=>a.seat-b.seat).forEach((member,seat)=>member.seat=seat);
          this.start(room);
        } else if(command.operation==='move') {
          if(room.status!=='playing'||!room.state)throw new RummyError('This match is not in progress.',409,'table_closed');
          if(command.revision!==room.revision)throw new RummyError('The table changed. Refresh before playing.',409,'stale');
          const next=applyFarkleMove(room.state,me.seat,command.move,this.random);
          if(!next)throw new RummyError('That action is not legal on this turn.',409,'illegal_move');
          room.state=pump(next,this.random);if(room.state.phase==='finished')room.status='finished';
        } else if(command.operation==='leave') {
          // A member can always leave, even if an entitlement was revoked.
          // The acknowledgement contains no fresh table state or other seats.
          leaving={code:room.code,revision:room.revision,owner:false,status:'abandoned',options:{...room.options},mySeat:me.seat,players:[],state:null,reward:{status:'ineligible',tier:null,amount:0,message:'You left this Farkle table.'}};
          if(room.status==='waiting') {
            room.members=room.members.filter(member=>member.principal!==identity.principal);
            if(!room.members.length)room.status='abandoned';
            else if(room.owner===identity.principal)room.owner=room.members[0]!.principal;
          } else if(room.status==='playing')room.status='abandoned';
        }
      }
      room.revision++;room.updatedAt=this.now();
    }
    const result:FarkleCommandResult={view:leaving?{...leaving,revision:room.revision}:await this.view(room,identity.principal),changed:true};
    const statements:D1Statement[]=[this.stmt("INSERT INTO command_guards(valid) SELECT CASE WHEN COALESCE((SELECT json_extract(data,'$.revision') FROM farkle_rooms WHERE code=?),0)=? THEN 1 ELSE 0 END",room.code,oldRevision),
      this.stmt('INSERT INTO farkle_rooms(code,data) VALUES(?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data',room.code,JSON.stringify(room)),
      this.stmt('INSERT INTO farkle_requests(principal,request_id,payload,response,created_at) VALUES(?,?,?,?,?)',identity.principal,command.requestId,payload,JSON.stringify(result),this.now())];
    for(const row of dailyCompletionRows('farkle',room.matchId,room.options.mode==='solo'?'bot':room.options.mode,Boolean(room.options.mode!=='solo'&&room.dailyTracking&&room.status==='finished'),room.members,this.now()))statements.push(this.stmt(DAILY_COMPLETION_SQL,...row));
    const evidence=this.evidence(room);
    if(room.dailyTracking&&evidence&&evidence.winner!==null)for(const row of rankedWinRows('farkle',room.matchId,room.options.mode==='solo'?'bot':room.options.mode,[evidence.players[evidence.winner]!.user_id],this.now()))statements.push(this.stmt(RANKED_WIN_SQL,...row));
    if(evidence)statements.push(this.stmt('INSERT OR IGNORE INTO farkle_rewards(match_id,room_code,payload,created_at) VALUES(?,?,?,?)',room.matchId,room.code,JSON.stringify(evidence),this.now()));
    statements.push(this.stmt('DELETE FROM command_guards'));
    try {await this.binding.batch(statements);}catch(error) {
      const duplicate=await this.prior(identity.principal,command.requestId);
      if(duplicate)return this.repeated(identity,command,payload,duplicate);
      if(/room_revision_matches|CHECK constraint failed.*command_guards/.test(String(error))){
        if(command.operation==='leave'&&attempts>1)return this.command(identity,input,attempts-1);
        throw new RummyError('The table changed. Refresh before playing.',409,'stale');
      }
      throw error;
    }
    return result;
  }
}
