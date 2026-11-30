import {createHash} from 'node:crypto';
const senderId=(principal:string)=>createHash('sha256').update('clubhouse-emotes:'+principal).digest('hex');
import {gameEmotes,isEmoteGame,type EmoteGame,type EmoteView,type TableEmote} from '../src/lib/game-emotes';
import type {D1Binding} from './database';
import {RummyError} from '../src/lib/rummy-protocol';
const tables={canasta:'canasta_rooms','go-fish':'go_fish_rooms',cribbage:'cribbage_rooms',billiards:'billiards_rooms',mancala:'mancala_rooms',rummy:'rooms',spades:'spades_rooms','five-dice':'five_dice_rooms',farkle:'farkle_rooms','crown-court':'crown_court_rooms','crown-chance':'crown_chance_rooms',dominoes:'domino_rooms',backgammon:'backgammon_rooms',carrom:'carrom_rooms',poker:'poker_rooms','crazy-eights':'classic_card_rooms',hearts:'classic_card_rooms'} as const;
export class GameEmoteStore{
 constructor(private db:D1Binding,private now=Date.now){}
 private async member(principal:string,game:unknown,code:unknown){
  if(!isEmoteGame(game)||!Object.hasOwn(tables,game)||typeof code!=='string'||! /^[A-F0-9]{8}$/i.test(code))throw new RummyError('Choose an active table for this game.');
  const roomCode=code.toUpperCase(),table=tables[game as keyof typeof tables];
  const row=await this.db.prepare(`SELECT data FROM ${table} WHERE code=?`).bind(roomCode).first<{data:string}>();
  if(!row)throw new RummyError('Table not found.',404);
  const room=JSON.parse(row.data) as {status?:string;kind?:string;members?:(string|{principal:string;name:string;withdrawn?:boolean})[];players?:{principal:string;name:string;withdrawn?:boolean}[]};
  if(room.status==='abandoned'||(game==='hearts'||game==='crazy-eights')&&room.kind!==(game==='hearts'?'hearts':'eights'))throw new RummyError('This table is unavailable.',403);
  const members=room.members??room.players??[];
  const member=members.find(player=>typeof player==='string'?player===principal:player.principal===principal&&!player.withdrawn);
  if(!member)throw new RummyError('Only players at this table can use its emotes.',403);
  const players=members.filter(player=>typeof player==='string'?!player.startsWith('computer'):!player.withdrawn).map(player=>{const id=typeof player==='string'?player:player.principal;return{id:senderId(id),name:typeof player==='string'?`Player ${members.indexOf(player)+1}`:player.name.slice(0,32),self:id===principal};});
  return{game,roomCode,players,name:typeof member==='string'?`Player ${members.indexOf(member)+1}`:member.name.slice(0,32)};
 }
 async read(principal:string,game:unknown,code:unknown):Promise<EmoteView>{
  const member=await this.member(principal,game,code);
  const row=await this.db.prepare("SELECT json_group_array(json_object('id',id,'emoteId',emote_id,'principal',principal,'name',name,'createdAt',created_at)) data FROM (SELECT * FROM game_emotes WHERE game=? AND room_code=? AND created_at>? ORDER BY created_at DESC,id DESC LIMIT 8)").bind(member.game,member.roomCode,this.now()-15000).first<{data:string}>();
  return{events:(JSON.parse(row?.data??'[]') as (TableEmote & {principal:string})[]).reverse().map(({principal:author,...event})=>({...event,senderId:senderId(author)})),players:member.players,serverTime:this.now()};
 }
 async send(principal:string,game:unknown,code:unknown,input:unknown){
  const member=await this.member(principal,game,code);
  if(!input||typeof input!=='object'||Array.isArray(input))throw new RummyError('Choose an emote.');
  const value=input as Record<string,unknown>;
  if(typeof value.requestId!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value.requestId)||typeof value.emoteId!=='string'||!gameEmotes(member.game).some(emote=>emote.id===value.emoteId)||Object.keys(value).some(key=>!['requestId','emoteId'].includes(key)))throw new RummyError('Choose one of this game’s seven emotes.');
  const requestId=value.requestId.toLowerCase(),timestamp=this.now();
  await this.db.prepare('INSERT OR IGNORE INTO game_emotes(id,principal,game,room_code,emote_id,name,created_at) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM game_emotes WHERE principal=? AND created_at>?)').bind(requestId,principal,member.game,member.roomCode,value.emoteId,member.name,timestamp,principal,timestamp-3000).run();
  const prior=await this.db.prepare('SELECT principal,game,room_code,emote_id FROM game_emotes WHERE id=?').bind(requestId).first<{principal:string;game:EmoteGame;room_code:string;emote_id:string}>();
  if(!prior)throw new RummyError('Wait three seconds before sending another emote.',429);
  if(prior.principal!==principal||prior.game!==member.game||prior.room_code!==member.roomCode||prior.emote_id!==value.emoteId)throw new RummyError('This emote action ID was already used.',409);
  await this.db.prepare('DELETE FROM game_emotes WHERE created_at<?').bind(timestamp-600000).run();
  return this.read(principal,member.game,member.roomCode);
 }
}
