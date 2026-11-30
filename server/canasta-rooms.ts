import { randomBytes, randomInt } from 'node:crypto';
import { dealCanasta,playCanasta,botCanasta,type Canasta,type CanastaLevel,type CanastaAction } from '../src/lib/canasta';
import type {D1Binding} from './database';
import {EconomyStore} from './economy';
import {RummyError} from '../src/lib/rummy-protocol';
export interface CanastaRoom {code:string;revision:number;seat:number;count:number;waiting:boolean;computer:boolean;level:CanastaLevel;state:Canasta}
interface Stored {code:string;revision:number;members:string[];state:Canasta;waiting:boolean;computer:boolean;level:CanastaLevel;publicUntil:number}
export const CANASTA_SCHEMA='CREATE TABLE IF NOT EXISTS canasta_rooms(code TEXT PRIMARY KEY,revision INTEGER NOT NULL,data TEXT NOT NULL)';
export async function canastaRoom(db:D1Binding,principal:string,input:Record<string,unknown>):Promise<CanastaRoom>{
 await db.prepare(CANASTA_SCHEMA).run();
 const requirePartnerships=async()=>{
  if(!principal.startsWith('member:'))throw new RummyError('Sign in and unlock Canasta Partnerships in the Store.',403);
  const wallet=await new EconomyStore(db).ensureMember({principal});
  if(!wallet.owned.includes('canasta-partnerships'))throw new RummyError('Four-player Canasta requires the permanent Canasta Partnerships store unlock for every player.',403);
 };
 let code=String(input.code??'').toUpperCase();
 if(input.op==='create'){
  code=randomBytes(4).toString('hex').toUpperCase();const seats=input.seats===2?2:4,computer=input.computer===true;
  if(seats===4)await requirePartnerships();
  const level:CanastaLevel=input.level==='easy'||input.level==='hard'?input.level:'normal';
  const r:Stored={code,level,revision:0,members:computer?[principal,...Array.from({length:seats-1},(_,i)=>'computer:'+i)]:[principal],state:dealCanasta(seats,undefined,()=>randomInt(0x1000000)/0x1000000,input.variant==='samba'?'samba':input.variant==='hand-foot'?'hand-foot':'classic'),waiting:!computer,computer,publicUntil:input.public===true&&!computer?Date.now()+120000:0};
  await db.prepare('INSERT INTO canasta_rooms VALUES(?,0,?)').bind(code,JSON.stringify(r)).run();
 }
 if(!/^[A-F0-9]{8}$/.test(code))throw new RummyError('Enter an eight-character table code.');
 const row=await db.prepare('SELECT data FROM canasta_rooms WHERE code=?').bind(code).first<{data:string}>();
 if(!row)throw new RummyError('Canasta table not found.',404);
 const r=JSON.parse(row.data) as Stored,previous=r.revision;let seat=r.members.indexOf(principal);
 if(input.op==='join'&&seat<0&&r.waiting&&r.members.length<r.state.seats&&!r.state.ended){
  if(r.state.seats===4)await requirePartnerships();
  const memberId=(p:string)=>p.startsWith('member:')?p.slice(7):null,id=memberId(principal);
  if(id){const blocked=await db.prepare('SELECT 1 blocked FROM social_blocks WHERE (blocker_id=? AND blocked_id IN (SELECT value FROM json_each(?))) OR (blocked_id=? AND blocker_id IN (SELECT value FROM json_each(?))) LIMIT 1').bind(id,JSON.stringify(r.members.map(memberId).filter(Boolean)),id,JSON.stringify(r.members.map(memberId).filter(Boolean))).first();if(blocked)throw new RummyError('This table is unavailable.',403);}
  seat=r.members.length;r.members.push(principal);r.waiting=r.members.length<r.state.seats;r.revision++;
 }
 if(seat<0)throw new RummyError('This private table is full or closed.',403);
 const op=String(input.op??'read');
 try{
  if(['draw','take','meld','discard','go_out','next'].includes(op)){
   if(input.revision!==r.revision||r.waiting||r.state.ended)throw new RummyError('Refresh the table before playing.',409);
   if(op!=='next'&&seat!==r.state.turn)throw new RummyError('Wait for your turn.',409);
   if((op==='meld'||op==='take'||op==='go_out')&&!Array.isArray(input.melds))throw new RummyError('Choose cards to meld.');
   r.state=playCanasta(r.state,{...input,op} as CanastaAction);r.revision++;
  }
  if(op==='tick'&&r.computer&&!r.waiting&&r.state.turn!==0&&['draw','meld'].includes(r.state.phase)){
   r.state=botCanasta(r.state,r.level);r.revision++;
  }
 }catch(e){if(e instanceof RummyError)throw e;throw new RummyError(e instanceof Error?e.message:'That move is unavailable.');}
 if((op==='end'||op==='leave')&&r.state.phase!=='finished'){
  if(r.waiting&&seat>0){r.members.splice(seat,1);r.revision++;}
  else{r.state.ended=true;r.state.phase='finished';r.state.message='Game ended';r.waiting=false;r.publicUntil=0;r.revision++;}
 }
 if(op==='heartbeat'&&seat===0&&r.waiting&&r.publicUntil){r.publicUntil=Date.now()+120000;r.revision++;}
 if(r.revision!==previous){const updated=await db.prepare('UPDATE canasta_rooms SET revision=?,data=? WHERE code=? AND revision=? RETURNING code').bind(r.revision,JSON.stringify(r),code,previous).first();if(!updated)throw new RummyError('Another player acted. Refresh the table.',409);}
 if(r.state.winner!==null&&!r.state.ended)await new EconomyStore(db).settleBilliards(principal,{code:r.code,computer:r.computer,level:r.level,seat,state:{winner:r.state.winner,message:r.state.message,shots:r.state.round}},r.members,'canasta');
 const state=structuredClone(r.state);
 // Opponents' cards and future draws never leave the authoritative server.
 state.hands=state.hands.map((h,p)=>p===seat&&!r.waiting?h:h.map(()=>'?'));
 state.stock=state.stock.map(()=>'?');if(state.feet)state.feet=state.feet.map(h=>h.map(()=>'?'));
 return {code,revision:r.revision,seat,count:r.members.length,waiting:r.waiting,computer:r.computer,level:r.level,state};
}
