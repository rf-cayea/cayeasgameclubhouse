import {afterEach,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {EconomyStore} from '../server/economy';
import {TestD1} from './helpers/d1';
import {ECONOMY_CATALOG,fragmentCashValue} from '../src/lib/economy-protocol';
const userId='00000000-0000-4000-8000-000000000001',actor={principal:`member:${userId}`},itemId='card-deck-four-nations';
const databases:TestD1[]=[];afterEach(()=>databases.splice(0).forEach(db=>db.sqlite.close()));
async function setup(owned=true,purchased=true,count=3){
 const db=new TestD1();databases.push(db);const store=new EconomyStore(db,()=>1000,()=>0);
 await store.ensureMember(actor,{wallet:{points:100,lifetime_points:100,owned:owned?[itemId]:[],equipped:{}},awards:[]});
 const insert=(source:string,kind:string,detail:unknown)=>db.sqlite.prepare("INSERT INTO economy_ledger(id,user_id,source,kind,currency,amount,cash,label,detail,created_at) VALUES(?,?,?,?,'points',0,0,'fixture',?,100)").run(randomUUID(),userId,source,kind,JSON.stringify(detail));
 if(purchased)insert(`purchase:${itemId}`,'purchase',{});
 insert('login-fragment:test','reward',{fragmentItem:itemId,fragmentCount:count});
 const exchange=(count=1,requestId=randomUUID())=>store.command(actor,{operation:'exchange_fragments',itemId,count,requestId});
 return{db,store,exchange};
}
it('exchanges purchased-item fragments exactly once without changing ownership or lifetime totals',async()=>{
 const {store,exchange}=await setup();const before=await store.wallet(actor),request=randomUUID();
 const results=await Promise.all([exchange(2,request),exchange(2,request)]);
 expect(results.map(x=>x.receipt.alreadyApplied).sort()).toEqual([false,true]);
 const rate=fragmentCashValue(ECONOMY_CATALOG.find(x=>x.id===itemId)!);
 expect(await store.wallet(actor)).toMatchObject({points:before.points+2*rate,lifetime_points:before.lifetime_points,owned:before.owned,equipped:before.equipped});
 await expect(exchange(1,request)).rejects.toMatchObject({code:'request_reused'});
 const view=await store.read(actor);expect(view.rewardCrates!.cards.fragments[itemId]).toBe(1);
 expect(view.rewardCrates!.dice.fragments[itemId]).toBe(1);
 await exchange();await expect(exchange()).rejects.toMatchObject({code:'insufficient_fragments'});
});
it('reserves fragments used for an unlock and rejects unowned items',async()=>{
 const unlocked=await setup(true,false,4);await unlocked.exchange();await expect(unlocked.exchange()).rejects.toMatchObject({code:'insufficient_fragments'});
 const unowned=await setup(false,false,2);await expect(unowned.exchange()).rejects.toMatchObject({code:'not_owned'});
});
it('does not allow concurrent exchanges to overspend the fragment balance',async()=>{
 const {exchange}=await setup(true,true,1);const results=await Promise.allSettled([exchange(),exchange()]);expect(results.filter(x=>x.status==='fulfilled')).toHaveLength(1);
});
