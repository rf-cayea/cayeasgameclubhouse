import {MembershipStore} from '../server/membership';
import {TERMS_VERSION} from '../src/lib/terms';
import {ECONOMY_CATALOG} from '../src/lib/economy-protocol';
import {facebookShareMeta} from '../server/facebook-sharing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { build } from 'esbuild';
import { randomUUID } from 'node:crypto';
import { TestD1 } from './helpers/d1';
import { CLASSIC_DECK, CLASSIC_VENUE } from '../src/lib/spades-cosmetics';
import type { RoomView } from '../src/lib/rummy-protocol';
import type { SpadesRoomView } from '../src/lib/spades-protocol';
import type { Environment } from '../worker/index';

let worker: { fetch(request: Request, env: Environment, context: { waitUntil(promise: Promise<unknown>): void }): Promise<Response> };
beforeAll(async () => {
  // Exercise the actual bundled Worker, including its embedded-asset import.
  const result = await build({
    entryPoints: ['worker/index.ts'], bundle: true, write: false, platform: 'browser', format: 'esm', target: 'es2022', external: ['node:crypto'],
    plugins: [{ name: 'test-assets', setup(builder) {
      builder.onResolve({ filter: /^clubhouse:assets$/ }, () => ({ path: 'assets', namespace: 'test-assets' }));
      builder.onLoad({ filter: /.*/, namespace: 'test-assets' }, () => ({ contents: `export default ${JSON.stringify({
        '/assets/plain/transport-test.js': { type: 'application/javascript', data: Buffer.from('window.packagingTest=true;').toString('base64') },
        '/assets/plain/transport-test.css': { type: 'text/css', data: Buffer.from('body{color:green}').toString('base64') },
        '/assets/transport-test.webp': { type: 'image/webp', etag: '"art-v1"', data: Buffer.from([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]).toString('base64') },
        '/index.html': { type: 'text/html', data: Buffer.from('<!doctype html><!--clubhouse-runtime-config--><title>Clubhouse</title><script src="/clubhouse-config.js"></script>').toString('base64') },
      })}`, loader: 'js' }));
    } }],
  });
  expect(result.outputFiles[0].text).not.toContain('node:sqlite');
  const dataUrl = `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`;
  worker = (await import(/* @vite-ignore */ dataUrl)).default;
});
const databases: TestD1[] = [];
const background = new Set<Promise<unknown>>();
afterEach(async () => {
  vi.useRealTimers();
  await Promise.all([...background]); background.clear();
  for (const binding of databases.splice(0)) binding.sqlite.close();
});
function setup(extra: Partial<Environment> = {}) {
  const DB = new TestD1(); databases.push(DB);
  const env = { DB, ...extra };
  const fetch = (path: string, init: RequestInit = {}) => worker.fetch(new Request(`https://clubhouse.test${path}`, init), env, {
    waitUntil(promise) { background.add(promise); },
  });
  const post = (game: 'rummy' | 'spades', cookie: string, command: unknown, headers: Record<string, string> = {}) => fetch(`/api/${game}`, {
    method: 'POST', headers: { Cookie: cookie, Origin: 'https://clubhouse.test', 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(command),
  });
  const guest = async () => {
    const response = await fetch('/api/rummy/session');
    expect(response.status).toBe(200);
    return response.headers.get('set-cookie')!.split(';')[0];
  };
  return { DB, fetch, post, guest };
}
const rummyOptions = { mode: 'online', variant: 'classic', seats: 2, level: 'normal', jokers: false };

describe('Sites Worker request integration', () => {
  it.each(['identity', 'gzip, br'])('serves readable HTML, scripts and CSS through gateways with %s accepted', async acceptEncoding => {
    const { fetch } = setup();
    for (const [path, type, body] of [
      ['/', 'text/html', '<!doctype html><!--clubhouse-runtime-config--><title>Clubhouse</title><script src="/clubhouse-config.js"></script>'],
      ['/games/quintsee', 'text/html', '<!doctype html><!--clubhouse-runtime-config--><title>Clubhouse</title><script src="/clubhouse-config.js"></script>'],
      ['/games/3-gems', 'text/html', '<!doctype html><!--clubhouse-runtime-config--><title>Clubhouse</title><script src="/clubhouse-config.js"></script>'],
      ['/assets/plain/transport-test.js', 'application/javascript', 'window.packagingTest=true;'],
      ['/assets/plain/transport-test.css', 'text/css', 'body{color:green}'],
    ]) {
      const response = await fetch(path, { headers: { 'Accept-Encoding': acceptEncoding } });
      expect(response.headers.get('content-type')).toBe(type);
      expect(response.headers.get('content-encoding')).toBeNull();
      // A gateway can forward the raw body without preserving encoding headers.
      const gatewayResponse = new Response(response.body, { headers: { 'Content-Type': type } });
      expect(await gatewayResponse.text()).toBe(type==='text/html'?await facebookShareMeta(body,new URL(`https://clubhouse.test${path}`)):body);
      const head = await fetch(path, { method: 'HEAD' });
      expect(head.body).toBeNull();
      expect(head.headers.get('content-type')).toBe(type);
      expect(head.headers.get('cache-control')).toBe(path.startsWith('/assets/plain/') ? 'public, max-age=31536000, immutable' : 'no-store');
    }
    expect(new Uint8Array(await (await fetch('/assets/transport-test.webp')).arrayBuffer())).toEqual(new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]));
  });

  it.each(['rummy','spades','five-dice','farkle','dominoes'] as const)('%s Match Making publishes and joins real hosted rooms without revealing hands',async game=>{
    const {fetch,guest}=setup(),host=await guest(),peer=await guest();
    const send=(path:string,cookie:string,body:unknown)=>fetch(path,{method:'POST',headers:{Cookie:cookie,Origin:'https://clubhouse.test','Content-Type':'application/json'},body:JSON.stringify(body)});
    const options=game==='rummy'?rummyOptions:game==='spades'?{mode:'online',variant:'solo',target:100,humans:4,level:'normal',table:CLASSIC_VENUE.id,deck:CLASSIC_DECK.id}:(game==='five-dice'||game==='farkle')?{mode:'online',seats:2,level:'normal'}:{mode:'online',variant:'draw',target:100,level:'normal'};
    const created=await send(`/api/${game}`,host,{operation:'create',name:'Host',options,...(game==='dominoes'||game==='five-dice'||game==='farkle'?{requestId:randomUUID()}:{})});expect(created.status).toBe(200);
    const payload=await created.json() as any,room=payload.view??payload;
    expect((await (await fetch(`/api/${game}/matchmaking`,{headers:{Cookie:peer}})).json() as any).rooms).toEqual([]);
    const listed=await send(`/api/${game}/matchmaking`,host,{operation:'publish',code:room.code});expect(listed.status).toBe(200);expect(await listed.json()).toEqual({listed:true});
    const summary=await (await fetch(`/api/${game}/matchmaking`,{headers:{Cookie:peer}})).json() as any;expect(summary.rooms[0]).toMatchObject({code:room.code,occupied:1});expect(summary.rooms[0]).not.toHaveProperty('hand');
    const joined=await send(`/api/${game}/matchmaking`,peer,{operation:'join',code:room.code,name:'Peer',requestId:randomUUID()});expect(joined.status).toBe(200);const next=await joined.json() as any;expect(next.view??next).toMatchObject({code:room.code,status:'waiting'});
  });

  it('serves default Rummy artwork and rejects forged unlocks and cross-site equips', async () => {
    const { fetch, guest } = setup();
    const cookie = await guest();
    const defaults = await fetch('/api/rummy/appearance', { headers: { Cookie: cookie } });
    expect(defaults.status).toBe(200);
    expect(await defaults.json()).toMatchObject({ member: false, wins: 0, equipped: { background: 'rummy-room-classic', table: 'rummy-table-classic' } });
    const payload = { background: 'rummy-room-library', table: 'rummy-table-burgundy', wins: 100 };
    const forged = await fetch('/api/rummy/appearance', { method: 'POST', headers: { Cookie: cookie, Origin: 'https://clubhouse.test', 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    expect(forged.status).toBe(403);
    expect(await forged.json()).toMatchObject({ code: 'design_locked' });
    expect((await fetch('/api/rummy/appearance', { method: 'POST', headers: { Cookie: cookie, Origin: 'https://other.test', 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })).status).toBe(403);
  });
  it('reuses the HttpOnly guest cookie for both games across requests', async () => {
    const { fetch, DB } = setup();
    const first = await fetch('/api/rummy/session');
    expect(await first.json()).toEqual({ member: false, jokers: false });
    const cookie = first.headers.get('set-cookie')!;
    expect(cookie).toMatch(/^cayea_rummy=[a-f0-9]{64};/);
    expect(cookie).toContain('HttpOnly; Secure; SameSite=Strict');
    const next = await fetch('/api/spades/session', { headers: { Cookie: `other=value; ${cookie.split(';')[0]}` } });
    expect(next.headers.get('set-cookie')).toBeNull();
    expect(await next.json()).toEqual({ member: false, jokers: false });
    expect(DB.sqlite.prepare('SELECT count(*) AS n FROM sessions').get()?.n).toBe(1);
  });
  it('hosts a complete Rummy lobby with private hands and rejects competing moves', async () => {
    const { fetch, post, guest } = setup();
    const alice = await guest(), bob = await guest(), outsider = await guest();
    let response = await post('rummy', alice, { operation: 'create', name: 'Alice', options: rummyOptions });
    expect(response.status).toBe(200);
    let room = await response.json() as RoomView;
    expect((await post('rummy', bob, { operation: 'join', code: room.code, name: 'Bob' })).status).toBe(200);
    room = await (await post('rummy', bob, { operation: 'ready', code: room.code, ready: true })).json() as RoomView;
    room = await (await post('rummy', alice, { operation: 'start', code: room.code, revision: room.revision })).json() as RoomView;
    expect(room.status).toBe('playing');
    const peer = await (await fetch(`/api/rummy/room/${room.code}`, { headers: { Cookie: bob } })).json() as RoomView;
    expect(room.hand).toHaveLength(10); expect(peer.hand).toHaveLength(10);
    expect(peer.hand.some(card => room.hand.includes(card))).toBe(false);
    expect((await fetch(`/api/rummy/room/${room.code}`, { headers: { Cookie: outsider } })).status).toBe(403);
    const command = { operation: 'move', code: room.code, revision: room.revision, move: { t: 'draw', from: 'stock' } };
    const results = await Promise.all([0, 1].map(() => post('rummy', bob, { ...command, requestId: randomUUID() })));
    expect(results.map(value => value.status).sort()).toEqual([200, 409]);
    const after = await (await fetch(`/api/rummy/room/${room.code}`, { headers: { Cookie: bob } })).json() as RoomView;
    expect(after.hand).toHaveLength(11);
  });
  it('hosts a private Spades table and enforces the partnership unlock', async () => {
    const { fetch, post, guest } = setup();
    const alice = await guest(), bob = await guest();
    const options = { mode: 'online', variant: 'solo', target: 500, humans: 2, level: 'normal', table: CLASSIC_VENUE.id, deck: CLASSIC_DECK.id };
    expect((await post('spades', alice, { operation: 'create', name: 'Alice', options: { ...options, variant: 'teams' } })).status).toBe(403);
    let room = await (await post('spades', alice, { operation: 'create', name: 'Alice', options })).json() as SpadesRoomView;
    expect(room.code).toMatch(/^[A-F0-9]{8}$/);
    expect((await post('spades', bob, { operation: 'join', code: room.code, name: 'Bob', seat: 1 })).status).toBe(200);
    room = await (await post('spades', bob, { operation: 'ready', code: room.code, ready: true })).json() as SpadesRoomView;
    room = await (await post('spades', alice, { operation: 'start', code: room.code, revision: room.revision })).json() as SpadesRoomView;
    expect(room.status).toBe('playing'); expect(room.hand).toHaveLength(13);
    const peer = await (await fetch(`/api/spades/room/${room.code}`, { headers: { Cookie: bob } })).json() as SpadesRoomView;
    expect(peer.hand.some(card => room.hand.includes(card))).toBe(false);
    expect(room).not.toHaveProperty('hands');
  });
  it('rejects cross-site, malformed and oversized commands before changing a room', async () => {
    const { fetch, post, guest, DB } = setup();
    const cookie = await guest();
    const command = { operation: 'create', name: 'Alice', options: rummyOptions };
    expect((await post('rummy', cookie, command, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await fetch('/api/rummy', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'text/plain' }, body: '{}' })).status).toBe(415);
    expect((await fetch('/api/rummy', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: '{broken' })).status).toBe(400);
    expect((await fetch('/api/rummy', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'Content-Length': '17000' }, body: '{}' })).status).toBe(413);
    expect((await fetch('/api/rummy', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ padding: 'x'.repeat(17000) }) })).status).toBe(413);
    expect(DB.sqlite.prepare('SELECT count(*) AS n FROM rooms').get()?.n).toBe(0);
  });
  it('closes live-event timers when the reader cancels or request aborts', async () => {
    const { fetch, post, guest } = setup();
    const cookie = await guest();
    const room = await (await post('rummy', cookie, { operation: 'create', name: 'Alice', options: rummyOptions })).json() as RoomView;
    vi.useFakeTimers();
    const response = await fetch(`/api/rummy/room/${room.code}/events`, { headers: { Cookie: cookie } });
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    const reader = response.body!.getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toContain(`"revision":${room.revision}`);
    expect(vi.getTimerCount()).toBe(1);
    await reader.cancel();
    expect(vi.getTimerCount()).toBe(0);
    const controller = new AbortController();
    const abortable = await fetch(`/api/rummy/room/${room.code}/events`, { headers: { Cookie: cookie }, signal: controller.signal });
    const abortReader = abortable.body!.getReader(); await abortReader.read();
    controller.abort();
    expect((await abortReader.read()).done).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('exposes only public Supabase configuration and serves app routes without secrets', async () => {
    const { fetch } = setup({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'public-key', SUPABASE_SERVICE_ROLE_KEY: 'server-secret', CLUBHOUSE_REWARD_KEY: 'reward-secret' });
    const runtime = await fetch('/api/backend/config');
    expect(runtime.headers.get('cache-control')).toBe('no-store');
    expect(await runtime.json()).toEqual({ supabaseUrl: 'https://example.supabase.co', supabaseKey: 'public-key' });
    const response = await fetch('/clubhouse-config.js');
    const text = await response.text();
    expect(text).toContain('https://example.supabase.co'); expect(text).toContain('public-key');
    expect(text).not.toContain('server-secret'); expect(text).not.toContain('reward-secret');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const auth = await fetch('/auth');
    expect(auth.headers.get('cache-control')).toBe('no-store');
    const html = await auth.text();
    expect(html).toContain('<meta name="clubhouse-supabase-url" content="https://example.supabase.co">');
    expect(html).toContain('<meta name="clubhouse-supabase-key" content="public-key">');
    expect(html).not.toContain('/clubhouse-config.js');
    expect(html).not.toContain('server-secret');
    expect(html).not.toContain('reward-secret');
    expect((await fetch('/missing.js')).status).toBe(404);
    expect(await (await fetch('/games/spades', { method: 'HEAD' })).text()).toBe('');
  });
  it('revalidates artwork and treats auth outages as temporary service failures', async () => {
    const { fetch } = setup({ SUPABASE_URL: 'https://accounts.example.test', SUPABASE_PUBLISHABLE_KEY: 'public-key' });
    const image = await fetch('/assets/transport-test.webp');
    expect(image.headers.get('cache-control')).toBe('public, max-age=300');
    expect(image.headers.get('etag')).toBe('"art-v1"');
    const cached = await fetch('/assets/transport-test.webp', { headers: { 'If-None-Match': 'W/"art-v1"' } });
    expect(cached.status).toBe(304);
    expect(cached.body).toBeNull();

    const auth = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ message: 'Auth unavailable' }, { status: 503 }));
    try {
      const response = await fetch('/api/rummy/session', { headers: { Authorization: 'Bearer test-member-session' } });
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ code: 'auth_unavailable' });
    } finally {
      auth.mockRestore();
    }
  });
  it.each(['crown-court', 'crown-chance'])('shows the retirement notice for %s and rejects old game requests', async game => {
    const { fetch } = setup();
    const page = await fetch(`/games/${game}`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('is no longer available');
    for (const suffix of ['/session', '/matchmaking', '/room/ABCDEF12/events']) {
      const response = await fetch(`/api/${game}${suffix}`);
      expect(response.status).toBe(410);
      expect(await response.json()).toMatchObject({ code: 'game_retired' });
    }
    const response = await fetch(`/api/${game}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"operation":"create"}' });
    expect(response.status).toBe(410);
  });
  it('reports missing member configuration while guest play remains available', async () => {
    const { fetch } = setup();
    const member = await fetch('/api/rummy/session', { headers: { Authorization: 'Bearer fake-token' } });
    expect(member.status).toBe(503);
    expect(await member.json()).toMatchObject({ code: 'auth_unavailable' });
    expect((await fetch('/api/rummy/session')).status).toBe(200);
    const config = await (await fetch('/clubhouse-config.js')).text();
    expect(config).toContain('"supabaseUrl":""'); expect(config).toContain('"supabaseKey":""');
  });
});

describe('private Sites account integration', () => {
  it('shares one isolated wallet, profile, collection and friend identity without payment services', async () => {
    const { fetch, DB } = setup();
    const headers = (subject: string) => ({ 'oai-authenticated-user-id': subject });
    const get = (path: string, subject='private-owner') => fetch(path, { headers: headers(subject) });
    const send = (path: string, body: unknown, subject='private-owner') => fetch(path, { method:'POST', headers:{ ...headers(subject), 'Content-Type':'application/json', Origin:'https://clubhouse.test' }, body:JSON.stringify(body) });
    const user = (await (await get('/api/member')).json() as any).user;
    expect(user.id).toMatch(/^[a-f0-9-]{36}$/);
    expect((await (await fetch('/api/member')).json() as any).user).toBeNull();
    await approveTerms(DB,`member:${user.id}`);
    let wallet = (await (await get('/api/economy/wallet')).json() as any).wallet;
    expect(wallet.points).toBe(1000); expect(wallet.rummy_points).toBe(130);
    const saved = await send('/api/social',{operation:'profile',gamerName:'PrivateOwner',bio:'A place for good games.',avatar:'sapphire'});
    expect(saved.status).toBe(200);
    expect((await (await get('/api/social/me')).json() as any).gamerName).toBe('PrivateOwner');
    const convert = await send('/api/economy',{operation:'convert',game:'rummy',amount:130,requestId:randomUUID()});
    expect(convert.status).toBe(200); wallet=(await convert.json() as any).wallet;
    expect(wallet.rummy_points).toBe(0); expect(wallet.points).toBe(1100);
    const buy = await send('/api/economy',{operation:'purchase',itemId:'card-deck-scifi',payment:'cash'});
    expect(buy.status).toBe(200); wallet=(await buy.json() as any).wallet;
    expect(wallet.owned).toContain('card-deck-scifi'); expect(wallet.points).toBe(1100-ECONOMY_CATALOG.find(i=>i.id==='card-deck-scifi')!.cashPrice);
    await send('/api/economy',{operation:'purchase',itemId:'card-deck-scifi',payment:'cash'});
    expect((await (await get('/api/economy/wallet')).json() as any).wallet.points).toBe(1100-ECONOMY_CATALOG.find(i=>i.id==='card-deck-scifi')!.cashPrice);
    const album=await get('/api/collectibles');expect(album.status).toBe(200);
    const peer=(await (await get('/api/member','private-peer')).json() as any).user;
    await approveTerms(DB,`member:${peer.id}`);
    await get('/api/economy/wallet','private-peer');await get('/api/social/me','private-peer');
    expect((await send('/api/social',{operation:'request',targetUserId:peer.id})).status).toBe(200);
    expect((await send('/api/social',{operation:'accept',targetUserId:user.id},'private-peer')).status).toBe(200);
    expect((await (await get('/api/social/friends')).json() as any).friends[0].userId).toBe(peer.id);
    const peerWallet=(await (await get('/api/economy/wallet','private-peer')).json() as any).wallet;
    expect(peerWallet.points).toBe(1000);expect(peerWallet.owned).not.toContain('card-deck-scifi');
    const denied=await fetch('/api/economy',{method:'POST',headers:{...headers('private-owner'),'Content-Type':'application/json',Origin:'https://other.test'},body:JSON.stringify({operation:'purchase',itemId:'card-deck-fantasy',payment:'cash'})});expect(denied.status).toBe(403);
  });
});


describe('configured Supabase identity boundary',()=>{
 it('rejects invalid member tokens even behind the Sites gate',async()=>{
  const {fetch,DB}=setup({SUPABASE_URL:'https://accounts.example.test',SUPABASE_PUBLISHABLE_KEY:'public-key'});
  const remote=vi.spyOn(globalThis,'fetch').mockResolvedValue(Response.json({message:'Invalid JWT'},{status:401}));
  try{const result=await fetch('/api/economy/wallet',{headers:{Authorization:'Bearer invalid-session','oai-authenticated-user-id':'private-owner'}});expect(result.status).toBe(401);expect(DB.sqlite.prepare('SELECT count(*) AS n FROM economy_wallets').get()?.n).toBe(0);}finally{remote.mockRestore();}
 });
 it('uses guest gameplay until the Supabase member signs in',async()=>{
  const {fetch,DB}=setup({SUPABASE_URL:'https://accounts.example.test',SUPABASE_PUBLISHABLE_KEY:'public-key'});
  const session=await fetch('/api/rummy/session',{headers:{'oai-authenticated-user-id':'private-owner'}});expect((await session.json() as any).member).toBe(false);expect(DB.sqlite.prepare('SELECT count(*) AS n FROM economy_wallets').get()?.n).toBe(0);
 });
});

it('shares fixed emotes through authenticated table membership without exposing game data',async()=>{
 const {fetch,post,guest}=setup(),alice=await guest(),bob=await guest(),outsider=await guest();
 const created=await post('rummy',alice,{operation:'create',name:'Alice',options:rummyOptions});
 const room=await created.json() as RoomView;expect(created.status).toBe(200);
 expect((await post('rummy',bob,{operation:'join',name:'Bob',code:room.code})).status).toBe(200);
 const path=`/api/emotes?game=rummy&room=${room.code}`;
 const sent=await fetch(path,{method:'POST',headers:{Cookie:alice,Origin:'https://clubhouse.test','Content-Type':'application/json'},body:JSON.stringify({requestId:randomUUID(),emoteId:'good-game'})});
 expect(sent.status).toBe(200);
 const visible=await fetch(path,{headers:{Cookie:bob}});expect(visible.status).toBe(200);expect(await visible.json()).toMatchObject({events:[{name:'Alice',emoteId:'good-game'}],serverTime:expect.any(Number)});
 expect((await fetch(path,{headers:{Cookie:outsider}})).status).toBe(403);
 expect((await fetch(path,{method:'POST',headers:{Cookie:alice,Origin:'https://foreign.test','Content-Type':'application/json'},body:'{}'})).status).toBe(403);
});

async function approveTerms(db:TestD1,principal:string){const store=new MembershipStore(db),p=await store.review({operation:'open',version:TERMS_VERSION});await store.review({operation:'viewed',...p});await store.review({operation:'agree',...p,ageBand:'adult',agree:true});await store.activate(principal,p);}
it('blocks an unaccepted verified member before importing a wallet and activates only after full terms review',async()=>{
 const id=randomUUID(),{fetch,DB}=setup({SUPABASE_URL:'https://accounts.example.test',SUPABASE_PUBLISHABLE_KEY:'public-key'});
 const remote=vi.spyOn(globalThis,'fetch').mockImplementation(async input=>{const path=new URL(input instanceof Request?input.url:String(input)).pathname;if(path==='/auth/v1/user')return Response.json({id,created_at:'2026-01-01',user_metadata:{terms_accepted:true}});throw new Error('Terms must be checked before profile or wallet requests.');});
 try{
  const headers={Authorization:'Bearer member-token','Content-Type':'application/json',Origin:'https://clubhouse.test'};
  const blocked=await fetch('/api/economy/wallet',{headers});expect(blocked.status).toBe(403);expect(await blocked.json()).toMatchObject({code:'terms_required'});
  expect(DB.sqlite.prepare('SELECT count(*) n FROM economy_wallets').get()!.n).toBe(0);
  expect(await (await fetch('/api/membership',{headers})).json()).toMatchObject({accepted:false});
  const review=async(body:unknown)=>fetch('/api/membership/review',{method:'POST',headers,body:JSON.stringify(body)});
  const p=await (await review({operation:'open',version:TERMS_VERSION})).json();
  expect((await fetch('/api/membership',{method:'POST',headers,body:JSON.stringify(p)})).status).toBe(403);
  expect((await review({operation:'viewed',...p})).status).toBe(200);
  expect((await review({operation:'agree',...p,ageBand:'under13',agree:true})).status).toBe(400);
  expect((await review({operation:'agree',...p,ageBand:'teen',agree:true,parentPermission:true})).status).toBe(200);
  expect((await review({operation:'ready',...p})).status).toBe(200);
  const accepted=await fetch('/api/membership',{method:'POST',headers,body:JSON.stringify(p)});expect(accepted.status).toBe(200);expect(await accepted.json()).toMatchObject({accepted:true,version:TERMS_VERSION});
  expect((await fetch('/api/membership',{method:'POST',headers:{...headers,Origin:'https://bad.test'},body:JSON.stringify(p)})).status).toBe(403);
  expect((await fetch('/terms')).status).toBe(200);expect((await fetch('/privacy')).status).toBe(200);
 }finally{remote.mockRestore();}
});

it('accepts private support only from the verified account email without requiring an active membership',async()=>{
 const id=randomUUID(),{fetch,DB}=setup({SUPABASE_URL:'https://accounts.example.test',SUPABASE_PUBLISHABLE_KEY:'public-key',SUPPORT_FROM_EMAIL:'sender@example.com',BREVO_ABUSE_TEMPLATE_ID:'4'});
 let verified=true;
 const remote=vi.spyOn(globalThis,'fetch').mockImplementation(async input=>{const path=new URL(input instanceof Request?input.url:String(input)).pathname;if(path==='/auth/v1/user')return Response.json({id,email:'member@example.com',email_confirmed_at:verified?'2026-01-01T00:00:00Z':null});throw new Error('Support must not import wallets or send unconfigured email.');});
 try{
  const headers={Authorization:'Bearer member-token','Content-Type':'application/json',Origin:'https://clubhouse.test'},requestId=randomUUID();
  expect((await fetch('/api/support')).status).toBe(401);
  const config=await fetch('/api/support',{headers});expect(await config.json()).toMatchObject({email:'member@example.com',verified:true,emailConfigured:false,recent:[]});
  const send=(email:string)=>fetch('/api/support',{method:'POST',headers,body:JSON.stringify({requestId,email,subject:'account',message:'I need help with my account.'})});
  expect((await send('another@example.com')).status).toBe(403);
  verified=false;expect((await send('member@example.com')).status).toBe(403);verified=true;
  const saved=await send('member@example.com');expect(saved.status).toBe(200);expect(await saved.json()).toMatchObject({id:requestId,status:'queued',acknowledgement:'queued',emailConfigured:false});
  expect((await fetch('/api/support/'+requestId,{headers})).status).toBe(200);
  expect((await fetch('/api/support',{method:'POST',headers:{...headers,Origin:'https://other.test'},body:'{}'})).status).toBe(403);
  expect(DB.sqlite.prepare('SELECT count(*) n FROM membership_terms').get()!.n).toBe(0);
  expect(DB.sqlite.prepare('SELECT account_email FROM support_tickets').get()!.account_email).toBe('member@example.com');
 }finally{remote.mockRestore();}
});
it('starts a hosted solo Farkle table with no computer or extra seat',async()=>{const {fetch,guest}=setup(),cookie=await guest();const r=await fetch('/api/farkle',{method:'POST',headers:{Cookie:cookie,Origin:'https://clubhouse.test','Content-Type':'application/json'},body:JSON.stringify({operation:'create',requestId:randomUUID(),name:'Solo Player',options:{mode:'solo',seats:1,level:'normal',target:5000}})});expect(r.status).toBe(200);const data=await r.json() as any;expect(data.view.status).toBe('playing');expect(data.view.players).toHaveLength(1);expect(data.view.players[0].bot).toBe(false);});
