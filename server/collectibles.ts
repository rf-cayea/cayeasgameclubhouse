import {LOGIN_REWARDS,loginDayKey} from '../src/lib/login-rewards';
import {randomInt,randomUUID} from 'node:crypto';
import type {D1Binding,D1Statement} from './database';
import {RummyError} from '../src/lib/rummy-protocol';
import {memberId} from '../src/lib/rummy-rewards';
import {SEASON_CARDS,SEASON_ID,JACKPOT_CASH,DUPLICATE_PRICES,BOOSTER_PRICES,BOOSTER_NEW_CARD_CHANCE,achievementCardBonus,type AlbumState,type AlbumView,type CardStars,type CollectibleCard,type CardReceipt,type CardTrade,type TradeGallery} from '../src/lib/collectibles';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const card=(id:unknown)=>SEASON_CARDS.find(c=>c.id===id);
const empty=():AlbumState=>({cards:{},packs:[],crates:0,ultraMisses:0,recent:[]});
interface Row{user_id:string;data:string;revision:number}
interface Wallet{user_id:string;points:number;lifetime_points:number;revision:number}
interface Snapshot{album:Row;state:AlbumState;wallet:Wallet}
interface Plan{statements?:D1Statement[];state?:AlbumState;cash?:number;lifetime?:number;receipt:CardReceipt}
export class CollectiblesStore{
 constructor(readonly db:D1Binding,private now=Date.now,private random=(n:number)=>randomInt(n)){}
 private stmt(sql:string,...args:unknown[]){return this.db.prepare(sql).bind(...args);}
 private first<T>(sql:string,...args:unknown[]){return this.stmt(sql,...args).first<T>();}
 private async rows<T>(sql:string,...args:unknown[]):Promise<T[]>{const row=await this.first<{data:string}>(sql,...args);return JSON.parse(row?.data??'[]')??[];}
 private auth(actor:{principal:string}){const id=memberId(actor.principal);if(!id)throw new RummyError('Sign in to collect cards.',401);return id;}
 private async snapshot(id:string):Promise<Snapshot>{const wallet=await this.first<Wallet>('SELECT user_id,points,lifetime_points,revision FROM economy_wallets WHERE user_id=?',id);if(!wallet)throw new RummyError('Open your Clubhouse wallet first.',409);await this.stmt('INSERT OR IGNORE INTO collectible_albums(user_id,data,revision) VALUES(?,?,0)',id,JSON.stringify(empty())).run();const album=(await this.first<Row>('SELECT * FROM collectible_albums WHERE user_id=?',id))!;return{wallet,album,state:JSON.parse(album.data)};}
 private guard(s:Snapshot){return[this.stmt('INSERT INTO command_guards(valid) SELECT CASE WHEN (SELECT revision FROM collectible_albums WHERE user_id=?)=? AND (SELECT revision FROM economy_wallets WHERE user_id=?)=? THEN 1 ELSE 0 END',s.wallet.user_id,s.album.revision,s.wallet.user_id,s.wallet.revision)];}
 private updateAlbum(s:Snapshot,state:AlbumState){return this.stmt('UPDATE collectible_albums SET data=?,revision=revision+1 WHERE user_id=?',JSON.stringify(state),s.wallet.user_id);}
 private ledger(id:string,source:string,kind:string,amount:number,label:string,receipt:CardReceipt){return this.stmt('INSERT INTO economy_ledger(id,user_id,source,kind,currency,amount,cash,label,detail,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',randomUUID(),id,source,kind,'points',amount,0,label,JSON.stringify(receipt),this.now());}
 private async prior(id:string,source:string):Promise<CardReceipt|null>{const row=await this.first<{detail:string}>('SELECT detail FROM economy_ledger WHERE user_id=? AND source=?',id,source);return row?JSON.parse(row.detail):null;}
 private async transact(id:string,source:string,work:(s:Snapshot)=>Promise<Plan>):Promise<CardReceipt>{for(let attempt=0;attempt<8;attempt++){const prior=await this.prior(id,source);if(prior)return{...prior,alreadyApplied:true};const s=await this.snapshot(id),p=await work(s),cash=p.cash??0;if(!Number.isSafeInteger(cash)||s.wallet.points+cash<0||s.wallet.points+cash>2000000000||s.wallet.lifetime_points+(p.lifetime??0)>2000000000)throw new RummyError('Not enough CH Cash, or the wallet limit was reached.',409);try{await this.db.batch([...this.guard(s),...(p.state?[this.updateAlbum(s,p.state)]:[]),this.stmt('UPDATE economy_wallets SET points=points+?,lifetime_points=lifetime_points+?,revision=revision+1,updated_at=? WHERE user_id=?',cash,p.lifetime??0,this.now(),id),...(p.statements??[]),this.ledger(id,source,cash<0?'purchase':'reward',cash,'Cayea’s Collectibles',p.receipt),this.stmt('DELETE FROM command_guards')]);return p.receipt;}catch(e){if(/command_guards|room_revision_matches|UNIQUE constraint failed.*source/.test(String(e)))continue;throw e;}}throw new RummyError('Your collection changed. Retry this same action.',409);}
 private pack(state:AlbumState,stars:CardStars,source:string){const pack={id:randomUUID(),stars,source,createdAt:this.now()};state.packs.push(pack);return pack;}
 private draw(state:AlbumState,stars:CardStars){const pool=SEASON_CARDS.filter(c=>c.stars===stars),missing=pool.filter(c=>!state.cards[c.id]);const available=missing.length&&this.random(100)<70?missing:pool,c=available[this.random(available.length)]!;state.cards[c.id]=(state.cards[c.id]??0)+1;return c.id;}
 private boosterCard(pool: CollectibleCard[], minimum: CardStars) {
   const weights = minimum === 4 ? [0,0,0,100] : minimum === 3 ? [0,0,85,15] : minimum === 2 ? [0,65,28,7] : [60,27,10,3];
   const tiers = weights.map((weight, index) => ({ weight, cards: pool.filter(card => card.stars === index + 1) }))
     .filter(tier => tier.weight && tier.cards.length);
   let roll = this.random(tiers.reduce((total, tier) => total + tier.weight, 0));
   for (const tier of tiers) {
     roll -= tier.weight;
     if (roll < 0) return tier.cards[this.random(tier.cards.length)]!;
   }
   throw new Error('No eligible booster cards.');
 }

 private drawBooster(state: AlbumState, minimum: CardStars) {
   const owned = SEASON_CARDS.filter(card => state.cards[card.id] > 0);
   const missing = SEASON_CARDS.filter(card => !state.cards[card.id]);
   const eligibleOwned = owned.filter(card => card.stars >= minimum);
   const eligibleMissing = missing.filter(card => card.stars >= minimum);
   let newSlot = -1;
   if (!eligibleOwned.length) newSlot = 0;
   else if (missing.length && this.random(100) < BOOSTER_NEW_CARD_CHANCE) {
     newSlot = eligibleMissing.length ? this.random(3) : 1 + this.random(2);
   }

   return [0, 1, 2].map(slot => {
     const isNew = slot === newSlot;
     const pool = slot === 0 ? (isNew ? eligibleMissing : eligibleOwned) : (isNew ? missing : owned);
     const card = this.boosterCard(pool, slot === 0 ? minimum : 1);
     if (isNew) owned.push(card);
     state.cards[card.id] = (state.cards[card.id] ?? 0) + 1;
     return card.id;
   });
 }
 /** Called inside the existing crate's wallet-guarded batch, so retries never grant twice. */
 async cratePlan(id:string,crateId:string){
  const s=await this.snapshot(id),state=s.state,game=crateId.split(':')[0];
  state.crates++;state.crateCounts??={};
  const prior=await this.first<{n:number}>("SELECT count(*) n FROM economy_ledger WHERE user_id=? AND source LIKE ?",id,`collectible-crate:${game}:%`);
  const count=(state.crateCounts[game]??Number(prior?.n??0))+1;state.crateCounts[game]=count;
  const source=`${game} crate ${count}`;
  this.pack(state,this.random(100)<75?1:2,source);
  if(count%3===0)this.pack(state,this.random(100)<75?3:4,source+' · third-crate bonus');
  return[this.stmt('INSERT INTO command_guards(valid) SELECT CASE WHEN (SELECT revision FROM collectible_albums WHERE user_id=?)=? THEN 1 ELSE 0 END',id,s.album.revision),this.updateAlbum(s,state),this.ledger(id,`collectible-crate:${crateId}`,'reward',0,'Collectible booster progress',{alreadyApplied:false})];
 }

 private async bonuses(id:string){const rows=await this.rows<{source:string}>("SELECT json_group_array(json_object('source',source)) data FROM economy_ledger WHERE user_id=? AND source LIKE 'badge:%'",id);for(const row of rows){const achievement=row.source.slice(6),bonus=achievementCardBonus(achievement);if(!bonus)continue;await this.transact(id,`collectible-achievement:${SEASON_ID}:${achievement}`,async({state})=>{const receipt:CardReceipt={alreadyApplied:false};if(bonus.pack)receipt.packId=this.pack(state,bonus.pack,`Achievement · ${achievement}`).id;if(bonus.card)receipt.cards=[this.draw(state,bonus.card)];return{state,receipt};});}}
 async tradeGallery(actor:{principal:string},recipient:unknown):Promise<TradeGallery>{
  const id=this.auth(actor);if(typeof recipient!=='string'||!/^@?[a-z0-9_]{3,24}$/i.test(recipient))throw new RummyError('Enter another player’s gamer name.');
  const player=await this.first<{user_id:string;gamer_name:string}>('SELECT user_id,gamer_name FROM social_profiles WHERE name_key=? AND name_flagged=0',recipient.replace(/^@/,'').toLowerCase());
  if(!player||player.user_id===id)throw new RummyError('Choose another available player.',404);await this.checkTradeAccess(id,player.user_id);
  const viewer=await this.snapshot(id),row=await this.first<Row>('SELECT * FROM collectible_albums WHERE user_id=?',player.user_id),target:AlbumState=row?JSON.parse(row.data):empty();
  return {playerId:player.user_id,name:player.gamer_name,cards:SEASON_CARDS.filter(card=>(target.cards[card.id]??0)>0).map(card=>({cardId:card.id,copies:target.cards[card.id]!,requestable:!viewer.state.cards[card.id]&&target.cards[card.id]!>=2,swaps:SEASON_CARDS.filter(offer=>offer.stars===card.stars&&(viewer.state.cards[offer.id]??0)>=2&&!target.cards[offer.id]).map(offer=>offer.id)}))};
 }
 async loginPlan(id:string,dayKey:string,day:number){
  const source=`collectible-login:${dayKey}`,prior=await this.prior(id,source);if(prior)return{statements:[] as D1Statement[],packId:prior.packId};
  const snapshot=await this.snapshot(id),stars=LOGIN_REWARDS[day-1]!.boosterStars,pack=this.pack(snapshot.state,stars,`Login Day ${day} · ${dayKey}`);
  return{packId:pack.id,statements:[this.stmt('INSERT INTO command_guards(valid) SELECT CASE WHEN (SELECT revision FROM collectible_albums WHERE user_id=?)=? THEN 1 ELSE 0 END',id,snapshot.album.revision),this.updateAlbum(snapshot,snapshot.state),this.ledger(id,source,'reward',0,'Daily login booster',{alreadyApplied:false,packId:pack.id})]};
 }
 private async reconcileLoginAndJackpot(id:string){
  const dayKey=loginDayKey(this.now()),login=await this.first<{detail:string}>('SELECT detail FROM economy_ledger WHERE user_id=? AND source=?',id,`login-crate:${dayKey}`);
  const day=login?JSON.parse(login.detail)?.loginCrate?.day:null;
  if(Number.isInteger(day)&&day>=1&&day<=7)await this.transact(id,`collectible-login:${dayKey}`,async({state})=>({state,receipt:{alreadyApplied:false,packId:this.pack(state,LOGIN_REWARDS[day-1]!.boosterStars,`Login Day ${day} · ${dayKey}`).id}}));
  const base=`collectible-jackpot:${SEASON_ID}`;
  const previousJackpot=await this.prior(id,base);
  if(previousJackpot&&(previousJackpot.cash??0)<JACKPOT_CASH)await this.transact(id,`collectible-jackpot-topup:${SEASON_ID}:${JACKPOT_CASH}`,async()=>{
   const paid=await this.first<{amount:number}>('SELECT coalesce(sum(amount),0) amount FROM economy_ledger WHERE user_id=? AND (source=? OR source LIKE ?)',id,base,`collectible-jackpot-topup:${SEASON_ID}:%`),cash=Math.max(0,JACKPOT_CASH-Number(paid?.amount??0));
   return{cash,lifetime:cash,receipt:{alreadyApplied:cash===0,cash}};
  });
 }
 async read(actor:{principal:string}):Promise<AlbumView>{const id=this.auth(actor);await this.bonuses(id);await this.reconcileLoginAndJackpot(id);const{state}=await this.snapshot(id);const trades=await this.rows<CardTrade>(`SELECT json_group_array(json_object('id',t.id,'kind',t.kind,'seller',t.seller,'buyer',t.buyer,'sellerName',coalesce(s.gamer_name,'Clubhouse player'),'buyerName',coalesce(b.gamer_name,'Clubhouse player'),'give',t.give_card,'want',t.want_card,'price',t.price,'status',t.status,'createdAt',t.created_at)) data FROM (SELECT * FROM collectible_trades WHERE seller=? OR buyer=? ORDER BY created_at DESC LIMIT 100)t LEFT JOIN social_profiles s ON s.user_id=t.seller LEFT JOIN social_profiles b ON b.user_id=t.buyer`,id,id);const unique=SEASON_CARDS.filter(c=>state.cards[c.id]>0).length;return{...state,unique,complete:unique===SEASON_CARDS.length,jackpotClaimed:Boolean(await this.prior(id,`collectible-jackpot:${SEASON_ID}`)),trades};}
 async command(actor:{principal:string},input:unknown):Promise<CardReceipt>{const id=this.auth(actor);if(!input||typeof input!=='object'||Array.isArray(input))throw new RummyError('Choose a collectible action.');const v=input as Record<string,unknown>;
 if(v.operation==='exchange_wild'||v.operation==='redeem_wild'){
  const selected=card(v.cardId),operation=v.operation;
  if(!selected||typeof v.requestId!=='string'||!UUID.test(v.requestId))throw new RummyError('Choose a collectible card and valid action ID.');
  const action=operation==='exchange_wild'?'exchange':'redeem';
  const receipt=await this.transact(id,`collectible-wild:${v.requestId.toLowerCase()}`,async({state})=>{
   const owned=state.cards[selected.id]??0;state.wildCards??={};const balance=state.wildCards[selected.stars]??0;
   if(action==='exchange'){
    if(owned<6)throw new RummyError('You need six copies of this card. Keep one and exchange the other five.',409);
    if(balance>=2000000000)throw new RummyError('Your Wild Card balance has reached its limit.',409);
    state.cards[selected.id]=owned-5;state.wildCards[selected.stars]=balance+1;
   }else{
    if(owned>0)throw new RummyError('Wild Cards can only unlock cards you have not collected.',409);
    if(balance<1)throw new RummyError('You need a Wild Card of this exact rarity.',409);
    state.wildCards[selected.stars]=balance-1;state.cards[selected.id]=1;
   }
   return{state,receipt:{alreadyApplied:false,wildAction:action,cardId:selected.id,wildStars:selected.stars,...(action==='redeem'?{cards:[selected.id]}:{})}};
  });
  if(receipt.wildAction!==action||receipt.cardId!==selected.id)throw new RummyError('This action ID was already used for a different Wild Card action.',409);
  return receipt;
 }
 if(v.operation==='buy_booster'){if(![1,2,3,4].includes(Number(v.stars))||typeof v.stars!=='number'||typeof v.requestId!=='string'||!UUID.test(v.requestId))throw new RummyError('Choose a booster rarity.');const stars=v.stars as CardStars;return this.transact(id,`collectible-buy:${v.requestId.toLowerCase()}`,async({state})=>{const price=BOOSTER_PRICES[stars];if(v.expectedPrice!==undefined&&v.expectedPrice!==price)throw new RummyError('The booster price changed. Reload the Store before purchasing.',409,'store_price_changed');return{state,cash:-price,receipt:{alreadyApplied:false,packId:this.pack(state,stars,'Store').id}};});}
 if(v.operation==='open_booster'){if(typeof v.packId!=='string'||!UUID.test(v.packId))throw new RummyError('Choose an earned booster.');const packId=v.packId;return this.transact(id,`collectible-open:${packId}`,async({state})=>{const pack=state.packs.find(p=>p.id===packId);if(!pack)throw new RummyError('That booster is not in your collection.',404);const cards=this.drawBooster(state,pack.stars);state.packs=state.packs.filter(p=>p.id!==packId);state.recent=[{id:packId,cards,stars:pack.stars},...state.recent].slice(0,8);return{state,receipt:{alreadyApplied:false,cards,packId}};});}
 if(v.operation==='claim_jackpot')return this.transact(id,`collectible-jackpot:${SEASON_ID}`,async({state})=>{if(!SEASON_CARDS.every(c=>state.cards[c.id]>0))throw new RummyError(`Collect all ${SEASON_CARDS.length} cards to claim the jackpot.`,409);return{cash:JACKPOT_CASH,lifetime:JACKPOT_CASH,receipt:{alreadyApplied:false,cash:JACKPOT_CASH}};});
 if(v.operation==='request_trade'){
  if(Object.keys(v).some(key=>!['operation','recipient','want','give','requestId'].includes(key))||typeof v.requestId!=='string'||!UUID.test(v.requestId)||typeof v.recipient!=='string')throw new RummyError('Choose a player and a missing card.');
  const want=card(v.want),give=v.give?card(v.give):null;if(!want||v.give&&!give||give&&(give.stars!==want.stars||give.id===want.id))throw new RummyError('Choose a missing card and optional same-rarity duplicate.');
  const owner=await this.first<{user_id:string}>('SELECT user_id FROM social_profiles WHERE name_key=? AND name_flagged=0',v.recipient.replace(/^@/,'').toLowerCase());if(!owner||owner.user_id===id)throw new RummyError('Choose another available player.',404);await this.checkTradeAccess(id,owner.user_id);
  const receipt=await this.transact(id,`collectible-request:${v.requestId.toLowerCase()}`,async({state})=>{
   if(state.cards[want.id])throw new RummyError('You can only request cards you have not collected.',409);
   const target=await this.snapshot(owner.user_id);if((target.state.cards[want.id]??0)<2)throw new RummyError('This player has no spare copy available.',409);
   if(give&&((state.cards[give.id]??0)<2||target.state.cards[give.id]))throw new RummyError('Offer a same-rarity duplicate that this player has not collected.',409);
   const count=await this.first<{n:number}>("SELECT count(*) n FROM collectible_trades WHERE seller=? AND status='pending'",id);if(Number(count?.n??0)>=50)throw new RummyError('Finish or cancel an existing request first.',409);
   const existing=await this.first('SELECT id FROM collectible_trades WHERE seller=? AND buyer=? AND status=? AND kind IN (?,?) AND (give_card=? OR want_card=?)',id,owner.user_id,'pending','smart_swap','smart_cash',want.id,want.id);if(existing)throw new RummyError('You already have a pending request for this card.',409);
   const tradeId=randomUUID();if(give)state.cards[give.id]!--;
   return{state,statements:[this.stmt('INSERT INTO collectible_trades(id,kind,seller,buyer,give_card,want_card,price,status,created_at) VALUES(?,?,?,?,?,?,?,?,?)',tradeId,give?'smart_swap':'smart_cash',id,owner.user_id,give?.id??want.id,give?want.id:null,give?0:DUPLICATE_PRICES[want.stars],'pending',this.now())],receipt:{alreadyApplied:false,tradeId,cardId:want.id,giveCard:give?.id??null,targetPlayer:owner.user_id}};
  });
  if(receipt.cardId!==want.id||receipt.giveCard!==(give?.id??null)||receipt.targetPlayer!==owner.user_id)throw new RummyError('This request ID belongs to a different trade.',409);return receipt;
 }
 if(v.operation==='offer_trade'){if(typeof v.requestId!=='string'||!UUID.test(v.requestId)||typeof v.recipient!=='string')throw new RummyError('Choose a player and duplicate card.');const give=card(v.give),want=v.want?card(v.want):null;if(!give||v.want&&!want||want&&(want.stars!==give.stars||want.id===give.id))throw new RummyError('Swaps require two different cards of the same rarity.');const buyer=await this.first<{user_id:string}>('SELECT user_id FROM social_profiles WHERE name_key=?',v.recipient.replace(/^@/,'').toLowerCase());if(!buyer||buyer.user_id===id)throw new RummyError('Choose another player’s gamer name.');await this.checkTradeAccess(id,buyer.user_id);await this.snapshot(buyer.user_id);return this.transact(id,`collectible-offer:${v.requestId}`,async({state})=>{if((state.cards[give.id]??0)<2)throw new RummyError('Only duplicate cards can be traded.',409);const target=await this.snapshot(buyer.user_id);if(target.state.cards[give.id]||want&&state.cards[want.id])throw new RummyError('Trades can only fill cards a player has not collected.',409);const count=await this.first<{n:number}>("SELECT count(*) n FROM collectible_trades WHERE seller=? AND status='pending'",id);if(Number(count?.n??0)>=50)throw new RummyError('Finish or cancel an existing offer first.',409);state.cards[give.id]!--;const tradeId=randomUUID();return{state,statements:[this.stmt('INSERT INTO collectible_trades(id,seller,buyer,give_card,want_card,price,status,created_at) VALUES(?,?,?,?,?,?,?,?)',tradeId,id,buyer.user_id,give.id,want?.id??null,want?0:DUPLICATE_PRICES[give.stars],'pending',this.now())],receipt:{alreadyApplied:false,tradeId}};});}
 if(['accept_trade','cancel_trade','decline_trade'].includes(String(v.operation))&&typeof v.tradeId==='string'&&UUID.test(v.tradeId))return this.settleTrade(id,v.tradeId,String(v.operation));
 throw new RummyError('Choose a valid collectible action.');}
 private async checkTradeAccess(a:string,b:string){if(await this.first('SELECT 1 FROM social_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)',a,b,b,a))throw new RummyError('This player is unavailable.',403);}
 private async settleTrade(id:string,tradeId:string,operation:string):Promise<CardReceipt>{
  for(let attempt=0;attempt<8;attempt++){
   const t=await this.first<{id:string;kind:string;seller:string;buyer:string;give_card:string;want_card:string|null;price:number;status:string}>('SELECT * FROM collectible_trades WHERE id=?',tradeId);
   if(!t||![t.seller,t.buyer].includes(id))throw new RummyError('Offer not found.',404);
   if(operation==='accept_trade'&&id!==t.buyer||operation==='decline_trade'&&id!==t.buyer||operation==='cancel_trade'&&id!==t.seller)throw new RummyError('This is not your trade action.',403);
   const status=operation==='accept_trade'?'accepted':operation==='cancel_trade'?'cancelled':'declined';
   if(t.status!=='pending'){if(t.status===status)return{alreadyApplied:true,tradeId};throw new RummyError('This offer has already closed.',409);}
   if(status==='accepted')await this.checkTradeAccess(t.seller,t.buyer);
   const seller=await this.snapshot(t.seller),buyer=await this.snapshot(t.buyer);let sellerCash=0,buyerCash=0;
   if(status==='accepted'){
    if(t.kind==='smart_cash'){
     if(seller.state.cards[t.give_card])throw new RummyError('The requester already collected this card. Decline this request.',409);
     if((buyer.state.cards[t.give_card]??0)<2)throw new RummyError('You no longer have a spare copy of this card.',409);
     if(seller.wallet.points<t.price||buyer.wallet.points+t.price>2000000000)throw new RummyError('This request cannot be funded with the current CH Cash balances.',409);
     buyer.state.cards[t.give_card]!--;seller.state.cards[t.give_card]=1;sellerCash=-t.price;buyerCash=t.price;
    }else{
     if(buyer.state.cards[t.give_card]||t.want_card&&seller.state.cards[t.want_card])throw new RummyError('This trade no longer fills missing cards. Decline or cancel it.',409);
     if(t.want_card){if((buyer.state.cards[t.want_card]??0)<2)throw new RummyError('You need a duplicate of the requested card.',409);buyer.state.cards[t.want_card]!--;seller.state.cards[t.want_card]=1;}
     else{if(buyer.wallet.points<t.price||seller.wallet.points+t.price>2000000000)throw new RummyError('The trade cannot be funded with the current CH Cash balances.',409);sellerCash=t.price;buyerCash=-t.price;}
     buyer.state.cards[t.give_card]=1;
    }
   }else if(t.kind!=='smart_cash')seller.state.cards[t.give_card]=(seller.state.cards[t.give_card]??0)+1;
   try{
    await this.db.batch([...this.guard(seller),...this.guard(buyer),this.stmt("INSERT INTO command_guards(valid) SELECT CASE WHEN (SELECT status FROM collectible_trades WHERE id=?)='pending' THEN 1 ELSE 0 END",tradeId),this.updateAlbum(seller,seller.state),this.updateAlbum(buyer,buyer.state),this.stmt('UPDATE economy_wallets SET points=points+?,revision=revision+1,updated_at=? WHERE user_id=?',sellerCash,this.now(),t.seller),this.stmt('UPDATE economy_wallets SET points=points+?,revision=revision+1,updated_at=? WHERE user_id=?',buyerCash,this.now(),t.buyer),this.stmt('UPDATE collectible_trades SET status=? WHERE id=?',status,tradeId),this.ledger(t.seller,`collectible-trade:${tradeId}:${status}`,'purchase',sellerCash,'Collectible card trade',{alreadyApplied:false,tradeId}),this.ledger(t.buyer,`collectible-trade:${tradeId}:${status}`,'purchase',buyerCash,'Collectible card trade',{alreadyApplied:false,tradeId}),this.stmt('DELETE FROM command_guards')]);
    return{alreadyApplied:false,tradeId};
   }catch(error){if(/command_guards|room_revision_matches|UNIQUE constraint failed.*source/.test(String(error)))continue;throw error;}
  }
  throw new RummyError('The offer changed. Refresh and retry.',409);
 }
}
