import {it,expect} from 'vitest';
import {TestD1} from './helpers/d1';
import {canastaRoom} from '../server/canasta-rooms';
it('keeps every unclaimed foot and opponent hand private in hosted Hand and Foot',async()=>{const db=new TestD1();try{const r=await canastaRoom(db,'guest:test',{op:'create',seats:2,computer:true,variant:'hand-foot'});expect(r.state.variant).toBe('hand-foot');expect(r.state.feet!.flat().every(c=>c==='?')).toBe(true);expect(r.state.hands[1].every(c=>c==='?')).toBe(true);expect(r.state.hands[0].every(c=>c!=='?')).toBe(true);}finally{db.sqlite.close();}});
