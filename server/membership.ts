import {randomBytes} from 'node:crypto';
import type {D1Binding} from './database';
import {RummyError} from '../src/lib/rummy-protocol';
import {TERMS_VERSION,validateAgreement,type MembershipStatus} from '../src/lib/terms';
export const REVIEW_TTL=24*60*60*1000,ACTIVATION_TTL=14*24*60*60*1000;
const reviewId=(v:unknown)=>{if(typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v))throw new RummyError('Open and view the Terms of Use before continuing.',400,'terms_review_required');return v;};
const userId=(principal:string)=>{const id=/^member:([a-f0-9-]{36})$/i.exec(principal)?.[1];if(!id)throw new RummyError('Sign in to activate your membership.',401,'unauthorized');return id.toLowerCase();};
interface Review {id:string;version:string;opened_at:number;viewed_at:number|null;accepted_at:number|null;age_band:'teen'|'adult'|null;parent_permission:number;expires_at:number;claimed_by:string|null}
/** Reviews contain no email, birthday, IP address, password or provider token. */
export class MembershipStore {
 constructor(private readonly db:D1Binding,private readonly now=Date.now){}
 private stmt(sql:string,...args:unknown[]){return this.db.prepare(sql).bind(...args);}
 async status(principal:string):Promise<MembershipStatus>{
  const row=await this.stmt('SELECT viewed_at,accepted_at FROM membership_terms WHERE user_id=? AND version=?',userId(principal),TERMS_VERSION).first<{viewed_at:number;accepted_at:number}>();
  return {version:TERMS_VERSION,accepted:!!row,acceptedAt:row?.accepted_at??null,viewedAt:row?.viewed_at??null};
 }
 async requireAccepted(principal:string){if(!(await this.status(principal)).accepted)throw new RummyError('View and accept the current Terms of Use before using member features. Your saved progress is preserved.',403,'terms_required');}
 async review(input:Record<string,unknown>){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new RummyError('Send a valid form.');
  if(input.version!==TERMS_VERSION)throw new RummyError('The terms changed. Open the current version.',409,'terms_changed');
  if(input.operation==='open'){
   const id=randomBytes(32).toString('hex'),now=this.now();
   await this.db.batch([this.stmt('DELETE FROM membership_reviews WHERE expires_at<?',now),this.stmt('INSERT INTO membership_reviews(id,version,opened_at,expires_at) VALUES(?,?,?,?)',id,TERMS_VERSION,now,now+REVIEW_TTL)]);
   return {reviewId:id,version:TERMS_VERSION};
  }
  const id=reviewId(input.reviewId),row=await this.stmt('SELECT * FROM membership_reviews WHERE id=?',id).first<Review>();
  if(!row||row.version!==TERMS_VERSION||row.expires_at<=this.now()||row.claimed_by)throw new RummyError('This terms review expired or was already used. Open the terms again.',409,'terms_review_required');
  if(input.operation==='ready'){
   if(row.viewed_at===null||row.accepted_at===null||!['teen','adult'].includes(row.age_band??'')||row.age_band==='teen'&&row.parent_permission!==1)throw new RummyError('View and agree to the terms before creating an account.',403,'terms_review_required');
   return {reviewId:id,version:TERMS_VERSION,agreed:true};
  }
  if(input.operation==='viewed'){
   await this.stmt('UPDATE membership_reviews SET viewed_at=coalesce(viewed_at,?) WHERE id=? AND claimed_by IS NULL',this.now(),id).run();
   return {reviewId:id,version:TERMS_VERSION,viewed:true};
  }
  if(input.operation==='agree'){
   let eligibility:ReturnType<typeof validateAgreement>;
   try{eligibility=validateAgreement(input);}catch(e){throw new RummyError((e as Error).message,400,'terms_agreement_required');}
   if(row.viewed_at===null)throw new RummyError('View all of the Terms of Use and acknowledge viewing them first.',400,'terms_review_required');
   // A completed review cannot be changed into a different age or guardian declaration.
   const result=await this.stmt('UPDATE membership_reviews SET accepted_at=coalesce(accepted_at,?),age_band=coalesce(age_band,?),parent_permission=CASE WHEN accepted_at IS NULL THEN ? ELSE parent_permission END,expires_at=? WHERE id=? AND claimed_by IS NULL AND (accepted_at IS NULL OR (age_band=? AND parent_permission=?)) RETURNING id',this.now(),eligibility.ageBand,eligibility.parentPermission?1:0,this.now()+ACTIVATION_TTL,id,eligibility.ageBand,eligibility.parentPermission?1:0).first();
   if(!result)throw new RummyError('Open the terms again to change your declaration.',409,'terms_review_required');
   return {reviewId:id,version:TERMS_VERSION,agreed:true};
  }
  throw new RummyError('Choose a terms-review action.');
 }
 async activate(principal:string,input:Record<string,unknown>):Promise<MembershipStatus>{
  if(!input||typeof input!=='object'||Array.isArray(input))throw new RummyError('Send a valid form.');
  const id=userId(principal),status=await this.status(principal);if(status.accepted)return status;
  const proof=reviewId(input.reviewId);
  if(input.version!==TERMS_VERSION)throw new RummyError('View the current terms before continuing.',409,'terms_changed');
  const row=await this.stmt('SELECT * FROM membership_reviews WHERE id=?',proof).first<Review>();
  if(!row||row.version!==TERMS_VERSION||row.viewed_at===null||row.accepted_at===null||row.expires_at<=this.now()||row.claimed_by&&row.claimed_by!==id||!['adult','teen'].includes(row.age_band??'')||row.age_band==='teen'&&row.parent_permission!==1)throw new RummyError('View and agree to the current terms before joining.',403,'terms_review_required');
  await this.db.batch([
   this.stmt('UPDATE membership_reviews SET claimed_by=? WHERE id=? AND (claimed_by IS NULL OR claimed_by=?)',id,proof,id),
   this.stmt('INSERT INTO command_guards(valid) SELECT CASE WHEN EXISTS(SELECT 1 FROM membership_reviews WHERE id=? AND claimed_by=?) THEN 1 ELSE 0 END',proof,id),
   this.stmt('INSERT OR IGNORE INTO membership_terms(user_id,version,viewed_at,accepted_at,age_band,parent_permission,activated_at) SELECT ?,version,viewed_at,accepted_at,age_band,parent_permission,? FROM membership_reviews WHERE id=? AND claimed_by=?',id,this.now(),proof,id),
  ]);
  return this.status(principal);
 }
}
