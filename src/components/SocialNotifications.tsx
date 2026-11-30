import { useEffect, useRef, useState } from 'react';
import { useClubhouseAccount } from '@/lib/clubhouse';
import { useSocialResource, SOCIAL_CHANGED } from '@/lib/social';
import { hubRequest, type SocialInbox } from '@/lib/social-hub';
import { AppWindow } from './AppFlow';
export function SocialPresence() {
 const {user}=useClubhouseAccount();
 useEffect(()=>{
  if(!user)return;const id=user.id;let sending=false;
  const beat=async()=>{if(sending)return;sending=true;try{let visible=true;try{visible=localStorage.getItem(`clubhouse-presence:${id}`)!=='off';}catch{}await hubRequest(id,{operation:'presence',active:document.visibilityState==='visible',visible});}catch{}finally{sending=false;}};
  void beat();const timer=setInterval(()=>void beat(),20000);document.addEventListener('visibilitychange',beat);window.addEventListener('clubhouse-presence-change',beat);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',beat);window.removeEventListener('clubhouse-presence-change',beat);void hubRequest(id,{operation:'presence',active:false,visible:false}).catch(()=>{});};
 },[user?.id]);return null;
}
export function NotificationsBell(){const {user}=useClubhouseAccount();return user?<MemberBell key={user.id} userId={user.id}/>:null;}
function MemberBell({userId}:{userId:string}){
 const inbox=useSocialResource<SocialInbox>('/api/social/hub',userId),[open,setOpen]=useState(()=>new URLSearchParams(location.search).has('inbox')),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[pushOn,setPushOn]=useState(false),[visible,setVisible]=useState(()=>{try{return localStorage.getItem(`clubhouse-presence:${userId}`)!=='off';}catch{return true;}});
 const supported=typeof Notification!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in window;
 const count=inbox.data?.items.filter(n=>!n.read).length??0;
 useEffect(()=>{if(supported)void navigator.serviceWorker.ready.then(async r=>setPushOn(Boolean(await r.pushManager.getSubscription()))).catch(()=>{});},[supported]);
 async function togglePush(){if(busy)return;setBusy(true);setNotice('');try{
  if(!supported)throw new Error('This browser does not support push. On iPhone or iPad, add the PWA to your home screen first. Your inbox still works.');
  const key=inbox.data?.pushKey;if(!key)throw new Error('Push delivery is not configured yet. Your notification inbox is available.');
  const registration=await navigator.serviceWorker.ready,previous=await registration.pushManager.getSubscription();
  if(previous){await hubRequest(userId,{operation:'unsubscribe',endpoint:previous.endpoint});await previous.unsubscribe();setPushOn(false);setNotice('PWA notifications are off on this device.');return;}
  if(await Notification.requestPermission()!=='granted')throw new Error('Notifications were not enabled. You can change permission in browser settings.');
  const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
  try{await hubRequest(userId,{operation:'subscribe',endpoint:subscription.endpoint});}catch(e){await subscription.unsubscribe();throw e;}
  setPushOn(true);setNotice('PWA notifications enabled for invitations and @mentions.');
 }catch(e){setNotice(e instanceof Error?e.message:'Notifications could not be enabled.');}finally{setBusy(false);}}
 return <><button className="notification-bell" aria-label={`Notifications${count?`, ${count} unread`:''}`} onClick={()=>setOpen(true)} aria-haspopup="dialog"><svg width="19" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6"/></svg>{count>0&&<b>{Math.min(count,99)}</b>}</button>{open&&<AppWindow title="Your notifications" close={()=>setOpen(false)}><div className="notification-settings"><button className="btn-ghost-gold" disabled={busy||!supported} onClick={()=>void togglePush()}>{busy?'Updating…':pushOn?'Turn off PWA notifications':'Enable PWA notifications'}</button><label><input type="checkbox" checked={visible} onChange={e=>{const value=e.target.checked;setVisible(value);try{localStorage.setItem(`clubhouse-presence:${userId}`,value?'on':'off');}catch{}window.dispatchEvent(new Event('clubhouse-presence-change'));}}/> Let friends see when I’m active</label><p>Active status updates while the Clubhouse is open. Closing or leaving the app marks you offline within about a minute.</p><p>PWA alerts are private reminders. Tap an alert to sign in and read your inbox. Delivery depends on device and browser support.</p>{!supported&&<p>Push is not supported here. Your inbox remains available.</p>}</div>{notice&&<p role="status" className="social-notice">{notice}</p>}{inbox.error&&<p role="alert">{inbox.error}<button onClick={()=>void inbox.refresh()}>Retry</button></p>}<div className="social-heading"><h3>Invites & mentions</h3><button className="social-text-button" onClick={()=>void hubRequest(userId,{operation:'read'}).then(()=>{void inbox.refresh();window.dispatchEvent(new Event(SOCIAL_CHANGED));}).catch(()=>setNotice('Could not mark notifications read.'))}>Mark all read</button></div><div className="notification-list">{inbox.data?.items.length?inbox.data.items.map(item=><a key={item.id} href={item.href.startsWith('/')&&!item.href.startsWith('//')?item.href:'/friends'} data-unread={!item.read}><span>{item.kind==='invite'?'♧':'@'}</span><div><strong>{item.title}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></div><b>↗</b></a>):<p>Your game invitations and @mentions will appear here.</p>}</div></AppWindow>}</>;
}
