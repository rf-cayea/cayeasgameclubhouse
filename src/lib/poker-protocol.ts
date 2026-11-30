import type { PokerLegal, PokerMove, PokerPot, PokerSeat, PokerVariant } from './poker';
export interface PokerOptions {variant:PokerVariant;jokers:boolean;mode:'computer'|'online';capacity:number;buyIn:number;hands:5|12;difficulty:'easy'|'normal'|'hard';listed:boolean;deck:string;table:string}
export interface PokerCrate {id:string;channel:'computer'|'human';earnedAt:number}
export interface PokerCrateReceipt {id:string;gold:number;itemId:string;fragments:number;unlocked:boolean}
export interface PokerAccountView {member:boolean;gold:number;dailyGold?:{dayKey:string;claimed:boolean;amount:number};activeRoom:string|null;lastRoom:string|null;crates:PokerCrate[];recent:PokerCrateReceipt[];hands:number;matches:number}
export interface PokerRoomView {code:string;revision:number;host:boolean;seat:number;options:PokerOptions;players:{seat:number;name:string;ready:boolean;leaving:boolean}[];game:null|{
 lastMove?:{seat:number;action:string;handNumber:number}|null;phase:'betting'|'draw'|'showdown'|'finished';street:number;turn:number;dealer:number;handNumber:number;handLimit:number;board:string[];
 seats:(Omit<PokerSeat,'hand'>&{hand:(string|null)[]})[];pots:PokerPot[];pot:number;log:string[];legal:PokerLegal;deadline:number;leaving:boolean;
}}
export interface PokerTableSummary {code:string;host:string;variant:PokerVariant;jokers:boolean;humans:number;capacity:number;buyIn:number;hands:number}
export interface PokerResponse {account:PokerAccountView;room:PokerRoomView|null;tables:PokerTableSummary[]}
export type PokerAction = {operation:'claim_daily_gold';dayKey:string}| {operation:'create';name:string;options:PokerOptions}|{operation:'join';code:string;name:string}|{operation:'open_crate';crateId:string}|{operation:'leave'}|{operation:'ready';ready:boolean;revision:number}|{operation:'start'|'next';revision:number}|{operation:'move';revision:number;move:PokerMove};
export type PokerRequest = PokerAction & {requestId:string};
