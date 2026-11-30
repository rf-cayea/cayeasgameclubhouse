import { createClient } from '@supabase/supabase-js';
import type { D1Binding } from './database';
import type { SocialIdentity } from './social';
import { SocialStore } from './social';
import { memberId } from '../src/lib/rummy-rewards';
import { RummyError } from '../src/lib/rummy-protocol';
export interface SocialHubEnv { SUPABASE_URL?: string; SUPABASE_PUBLISHABLE_KEY?: string; SUPABASE_ANON_KEY?: string; VAPID_PUBLIC_KEY?: string; VAPID_PRIVATE_JWK?: string }
const b64 = (value:Uint8Array)=>btoa(String.fromCharCode(...value)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const pushEndpoint=(value:unknown)=>{if(typeof value!=='string'||value.length>2048)return null;try{const u=new URL(value);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname)||u.hostname.endsWith('.notify.windows.com')||u.hostname.endsWith('.push.apple.com')||u.hostname.endsWith('.push.microsoft.com'))?u.href:null;}catch{return null;}};
export class SocialHub {
 constructor(readonly db:D1Binding){}
 async notify(user:string,sender:string,kind:string,title:string,href:string,dedupe:string){
  if(user===sender)return;
  await this.db.prepare(`INSERT OR IGNORE INTO social_notifications(id,user_id,sender_id,kind,title,href,created_at) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM social_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?))`).bind(`${dedupe}:${user}`,user,sender,kind,title.slice(0,160),href,Date.now(),user,sender,sender,user).run();
 }
 async read(actor:SocialIdentity,env:SocialHubEnv){const id=memberId(actor.principal);if(!id)throw new RummyError('Sign in for your notifications.',401);
 const row=await this.db.prepare(`SELECT json_group_array(json_object('id',id,'title',title,'kind',kind,'href',href,'createdAt',created_at,'read',read_at IS NOT NULL)) data FROM (SELECT n.* FROM social_notifications n WHERE user_id=? AND NOT EXISTS(SELECT 1 FROM social_blocks WHERE (blocker_id=? AND blocked_id=n.sender_id) OR (blocked_id=? AND blocker_id=n.sender_id)) ORDER BY created_at DESC LIMIT 40)`).bind(id,id,id).first<{data:string}>();
 const presence=await this.db.prepare('SELECT visible FROM social_presence WHERE user_id=?').bind(id).first<{visible:number}>();
 return {items:JSON.parse(row?.data||'[]'),visible:presence?.visible!==0,pushKey:env.VAPID_PUBLIC_KEY||null};
 }
 async command(actor:SocialIdentity,input:unknown,env:SocialHubEnv,authorization?:string|null){const id=memberId(actor.principal);if(!id)throw new RummyError('Sign in for social features.',401);if(!input||typeof input!=='object')throw new RummyError('Choose a social action.');const v=input as Record<string,unknown>;
 if(v.operation==='presence'){const visible=v.visible!==false;await this.db.prepare('INSERT INTO social_presence(user_id,seen_at,visible) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET seen_at=excluded.seen_at,visible=excluded.visible').bind(id,v.active===false?0:Date.now(),visible?1:0).run();return {ok:true};}
 if(v.operation==='read'){await this.db.prepare('UPDATE social_notifications SET read_at=? WHERE user_id=? AND read_at IS NULL').bind(Date.now(),id).run();return {ok:true};}
 if(v.operation==='subscribe'){const endpoint=pushEndpoint(v.endpoint);if(!endpoint||!env.VAPID_PUBLIC_KEY||!env.VAPID_PRIVATE_JWK)throw new RummyError('Push notifications are unavailable on this device.',503);await this.db.prepare('INSERT INTO social_push_subscriptions VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,created_at=excluded.created_at').bind(endpoint,id,Date.now()).run();return {ok:true};}
 if(v.operation==='unsubscribe'){const endpoint=pushEndpoint(v.endpoint);if(endpoint)await this.db.prepare('DELETE FROM social_push_subscriptions WHERE endpoint=? AND user_id=?').bind(endpoint,id).run();return {ok:true};}
 if(v.operation==='mention'){
  if(!['chat','post'].includes(String(v.source))||typeof v.id!=='string'||v.id.length>80)throw new RummyError('Choose a chat message.');
  const key=env.SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_ANON_KEY;if(!env.SUPABASE_URL||!key||!authorization?.startsWith('Bearer '))throw new RummyError('Chat mentions need a member session.',401);
  const client=createClient(env.SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:authorization}}});
  const result=await client.from(v.source==='chat'?'clubhouse_chat':'clubhouse_posts').select('id,user_id,body,created_at').eq('id',v.id).maybeSingle();
  const message=result.data;if(result.error||!message||message.user_id!==id||Date.now()-Date.parse(message.created_at)>600000)throw new RummyError('Message could not be verified.',403);
  const tags=[...new Set((String(message.body).match(/(?<![A-Za-z0-9_])@([A-Za-z0-9_]{3,24})\b/g)||[]).map(t=>t.slice(1).toLowerCase()))].slice(0,5);
  const own=await new SocialStore(this.db).ensureProfile(actor);
  for(const tag of tags){const player=await this.db.prepare('SELECT user_id FROM social_profiles WHERE name_key=? AND name_flagged=0').bind(tag).first<{user_id:string}>();if(player)await this.notify(player.user_id,id,'mention',`@${own.gamerName} mentioned you`, `/clubhouse?view=${v.source==='chat'?'chat':'posts'}#message-${message.id}`,`mention:${v.source}:${message.id}`);}
  return {ok:true};
 }
 throw new RummyError('Unknown social action.');
 }
 /** A content-free Web Push wakes the installed PWA without exposing chat text. */
 async push(user:string,env:SocialHubEnv,origin:string){if(!env.VAPID_PRIVATE_JWK||!env.VAPID_PUBLIC_KEY)return;
 const rows=await this.db.prepare('SELECT json_group_array(endpoint) data FROM (SELECT endpoint FROM social_push_subscriptions WHERE user_id=? LIMIT 8)').bind(user).first<{data:string}>();
 const key=await crypto.subtle.importKey('jwk',JSON.parse(env.VAPID_PRIVATE_JWK),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 for(const endpoint of JSON.parse(rows?.data||'[]') as string[]){const safe=pushEndpoint(endpoint);if(!safe)continue;try{const enc=new TextEncoder(),head=b64(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'}))),body=b64(enc.encode(JSON.stringify({aud:new URL(safe).origin,exp:Math.floor(Date.now()/1000)+3600,sub:origin}))),unsigned=`${head}.${body}`,signature=b64(new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(unsigned))));const response=await fetch(safe,{method:'POST',redirect:'error',headers:{Authorization:`vapid t=${unsigned}.${signature}, k=${env.VAPID_PUBLIC_KEY}`,TTL:'300',Urgency:'normal'},signal:AbortSignal.timeout(8000)});if(response.status===404||response.status===410)await this.db.prepare('DELETE FROM social_push_subscriptions WHERE endpoint=?').bind(safe).run();}catch{/* The inbox remains available if delivery fails. */}}
 }
}
