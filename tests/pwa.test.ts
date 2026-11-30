import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const root = new URL('../public/',import.meta.url);
describe('private installable PWA',()=>{
 it('ships standalone metadata and correctly sized clubhouse icons',()=>{
  const manifest=JSON.parse(readFileSync(new URL('site.webmanifest',root),'utf8'));
  expect(manifest.display).toBe('standalone');expect(manifest.scope).toBe('/');expect(manifest.id).toBe('/');
  for(const icon of manifest.icons){const bytes=readFileSync(new URL(icon.src.slice(1),root));expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`).toBe(icon.sizes);}
 });
 it('provides an offline screen without caching authenticated pages or API responses',async()=>{
  const handlers:Record<string,(event:any)=>void>={},stored:string[]=[];
  let match='';
  const caches={open:async()=>({addAll:async(urls:string[])=>stored.push(...urls)}),keys:async()=>[],match:async(path:string)=>{match=path;return new Response('Offline screen');}};
  const self={location:{origin:'https://clubhouse.test'},clients:{claim:async()=>{}},addEventListener:(name:string,fn:(e:any)=>void)=>handlers[name]=fn};
  runInNewContext(readFileSync(new URL('sw.js',root),'utf8'),{self,caches,URL,Response,fetch:async()=>{throw new Error('Offline');}});
  let task:Promise<unknown>|undefined;handlers.install({waitUntil:(p:Promise<unknown>)=>task=p});await task;
  expect(stored).toContain('/offline.html');expect(stored.some(path=>path.startsWith('/api/')||path==='/')).toBe(false);
  let intercepted=false;handlers.fetch({request:{url:'https://clubhouse.test/api/economy',method:'GET',mode:'cors'},respondWith:()=>intercepted=true});expect(intercepted).toBe(false);
  handlers.fetch({request:{url:'https://clubhouse.test/profile',method:'GET',mode:'navigate'},respondWith:(p:Promise<Response>)=>task=p});await task;expect(match).toBe('/offline.html');
 });
});
