import {memberSession} from './member-session';
import {supabase} from '@/integrations/supabase/client';
import {fetchWithSession} from './auth-fetch';
import {TERMS_VERSION,type TermsProof,type MembershipStatus} from './terms';
const KEY='clubhouse-pending-terms';
export function ageDeclinedOnDevice(){try{return sessionStorage.getItem('clubhouse-age-ineligible')==='1';}catch{return false;}}
export function rememberTerms(proof:TermsProof|null){try{if(proof)sessionStorage.setItem(KEY,JSON.stringify(proof));else sessionStorage.removeItem(KEY);}catch{}}
export async function pendingTerms():Promise<TermsProof|null>{
 try{const p=JSON.parse(sessionStorage.getItem(KEY)??'null');if(p?.version===TERMS_VERSION&&/^[a-f0-9]{64}$/.test(p.reviewId))return p;}catch{}
 if(supabase){const {data}=await supabase.auth.getSession();const p=data.session?.user.user_metadata?.clubhouse_terms_review;if(p?.version===TERMS_VERSION&&typeof p.reviewId==='string'&&/^[a-f0-9]{64}$/.test(p.reviewId))return p;}
 return null;
}
export async function reviewTerms(input:Record<string,unknown>){
 const r=await fetch('/api/membership/review',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,version:TERMS_VERSION}),signal:AbortSignal.timeout(15000)}),data=await r.json();
 if(!r.ok)throw new Error(data.error??'Terms review could not be saved. Try again.');return data as TermsProof;
}
export async function membershipRequest(userId:string,proof?:TermsProof):Promise<MembershipStatus>{
 const {data,error}=await memberSession();if(error)throw error;
 if(!data.session||data.session.user.id!==userId)throw new Error('Your account changed. Sign in again.');
 const r=await fetchWithSession('/api/membership',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000),...(proof?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(proof)}:{})},data.session),body=await r.json();
 if(!r.ok){if(['terms_review_required','terms_changed'].includes(body.code))rememberTerms(null);throw new Error(body.error??'Membership could not be checked. Try again.');}
 if(typeof body.accepted!=='boolean'||typeof body.version!=='string')throw new Error('Membership response could not be verified.');
 return body;
}
