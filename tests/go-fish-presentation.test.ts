import {expect,it} from 'vitest';
import {fishNoticeKey} from '../src/lib/go-fish-presentation';
import {fishRequest,fishAnswer,fishDraw,newFish,fishRankName} from '../src/lib/go-fish';
it.each([0,1])('shows a Go Fish response to asker %i, never the player sending it',seat=>{
 const state=newFish();state.turn=seat;state.hands[seat]=['AS'];state.hands[1-seat]=['KH'];state.stock=['2C'];
 const asked=fishRequest(state,seat,'A');expect(fishNoticeKey('TABLE',1,asked,seat)).toBeNull();
 const answered=fishAnswer(asked,1-seat,null);
 expect(fishNoticeKey('TABLE',2,answered,seat)).toBe('TABLE:2');
 expect(fishNoticeKey('TABLE',2,answered,1-seat)).toBeNull();
 expect(fishNoticeKey('TABLE',2,structuredClone(answered),seat)).toBe('TABLE:2');
 const drawn=fishDraw(answered,seat);expect(fishNoticeKey('TABLE',3,drawn,seat)).toBeNull();
});
it('does not notify for a successful catch or a finished match',()=>{
 const state=newFish();state.turn=0;state.hands=[['AS'],['AH','KH']];
 const answered=fishAnswer(fishRequest(state,0,'A'),1,['AH']);
 expect(fishNoticeKey('TABLE',2,answered,0)).toBeNull();
 expect(fishNoticeKey('TABLE',3,{finished:true,request:{asker:0,rank:'A',phase:'draw'}},0)).toBeNull();
 expect(fishRankName('T')).toBe('Tens');
});
