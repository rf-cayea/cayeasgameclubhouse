import { createHash } from 'node:crypto';
import type { EconomyStore } from './economy';
import type { Identity } from './rooms';

/** These headers are injected by the Sites access gateway, never by browser code. */
export function siteMember(request: Request) {
  const subject = request.headers.get('oai-authenticated-user-id');
  if (!subject) return null;
  const hex = createHash('sha256').update(`clubhouse:${subject}`).digest('hex');
  const id = `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;
  return { id, provider: 'chatgpt' as const };
}

export async function siteMemberIdentity(request: Request, economy: EconomyStore,authorize?:(principal:string)=>Promise<void>): Promise<Identity | null> {
  const member = siteMember(request);
  if (!member) return null;
  const actor = { principal: `member:${member.id}`, jokers: false };
  if(authorize)await authorize(actor.principal);
  // A new, isolated private preview account. Live wallets are never imported or changed.
  await economy.ensureMember(actor, { wallet: { points: 1000, rummy_points: 130, dice_points: 130, owned: [], equipped: {}, pending_perks: {} }, awards: [] });
  const wallet = await economy.wallet(actor);
  return { ...actor, owned: wallet.owned, jokers: wallet.owned.includes('rummy-jokers') };
}
