/* Cayea's Game Clubhouse PWA: cache only the offline screen and public branding.
   Account responses, authenticated pages and game commands always use the network. */
const CACHE = 'cayea-pwa-shell-v2';
const SHELL = ['/offline.html','/branding/clubhouse-logo-128.webp','/branding/icon-192.png','/branding/icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('cayea-pwa-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => { if (event.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.includes('signin') || url.pathname.includes('signout') || url.pathname.includes('callback')) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match('/offline.html').then(response => response || new Response('You are offline. Reconnect to play.', {status:503,headers:{'Content-Type':'text/plain'}}))));
  } else if (SHELL.includes(url.pathname)) {
    event.respondWith(fetch(event.request).catch(() => caches.match(url.pathname)));
  }
});

self.addEventListener('push', event => {
 event.waitUntil(self.registration.showNotification('Cayea’s Game Clubhouse', {body:'You have a new game invitation or @mention. Tap to open your inbox.',icon:'/branding/icon-192.png',badge:'/branding/favicon-32.png',tag:'clubhouse-social',data:{href:'/friends?inbox=1'}}));
});
self.addEventListener('notificationclick', event => {
 event.notification.close();
 const href=new URL('/friends?inbox=1',self.location.origin).href;
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{for(const client of clients){if(new URL(client.url).origin===self.location.origin){await client.navigate(href);return client.focus();}}return self.clients.openWindow(href);}));
});
