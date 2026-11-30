import {describe,it,expect} from 'vitest';
import {playerReturnPath} from '../src/lib/player-return';
describe('saved table invitations',()=>{
 const origin='https://cayeasgameclubhouse.site';
 it.each(['rummy','spades','quintsee','farkle','dominoes','backgammon','carrom','billiards','cribbage','mancala','canasta','go-fish','poker','crazy-eights','hearts'])('preserves the %s room after sign-in',game=>{
  expect(playerReturnPath(`/games/${game}?room=aabb1234`,origin)).toBe(`/games/${game}?room=AABB1234`);
 });
 it('rejects external, malformed and unsupported destinations',()=>{
  for(const path of ['https://example.com/games/canasta?room=AABB1234','//example.com/games/canasta?room=AABB1234','/games/canasta?room=bad','/games/unknown?room=AABB1234','/auth?next=/'])expect(playerReturnPath(path,origin)).toBeNull();
 });
});
