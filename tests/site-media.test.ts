import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { siteMedia } from '../server/site-media';
import manifest from '../src/lib/media-manifest.json';
const origin='https://clubhouse.test';
const imageKey='hd/branding/clubhouse-logo-128.webp';
const item=manifest[imageKey];
const payload=readFileSync(new URL('../'+item.path,import.meta.url));
function setup(){const objects=new Map<string,Uint8Array>(),BUCKET={head:async(key:string)=>objects.has(key)?{size:objects.get(key)!.length}:null,get:async(key:string)=>objects.has(key)?{body:objects.get(key)}:null,put:async(key:string,bytes:ArrayBuffer)=>objects.set(key,new Uint8Array(bytes))};return{objects,env:{BUCKET,CLUBHOUSE_ASSET_UPLOAD_TOKEN:'owner-upload-secret'}};}
describe('private release media',()=>{
 it('rejects unauthorized, cross-site and mismatched uploads before storing bytes',async()=>{
  const {env,objects}=setup();
  const request=(headers:Record<string,string>,data:BodyInit=payload)=>new Request(origin+'/api/owner/assets/'+imageKey,{method:'PUT',headers,body:data});
  expect((await siteMedia(request({}),env))!.status).toBe(401);
  expect((await siteMedia(request({'X-Clubhouse-Upload-Token':'owner-upload-secret',Origin:'https://other.test'}),env))!.status).toBe(403);
  expect((await siteMedia(request({'X-Clubhouse-Upload-Token':'owner-upload-secret'},'tampered'),env))!.status).toBe(400);
  expect(objects.size).toBe(0);
 });
 it('releases only checksum-matched assets and supports private GET/HEAD validation',async()=>{
  const {env}=setup();
  const upload=await siteMedia(new Request(origin+'/api/owner/assets/'+imageKey,{method:'PUT',headers:{'X-Clubhouse-Upload-Token':'owner-upload-secret'},body:payload}),env);expect(upload!.status).toBe(200);
  const response=await siteMedia(new Request(origin+'/media/'+imageKey),env);expect(response!.headers.get('Cache-Control')).toContain('private');expect(response!.headers.get('Content-Type')).toBe('image/webp');expect(new Uint8Array(await response!.arrayBuffer())).toEqual(new Uint8Array(payload));
  const head=await siteMedia(new Request(origin+'/media/'+imageKey,{method:'HEAD'}),env);expect(head!.body).toBeNull();expect(head!.headers.get('ETag')).toBe(`"${item.sha256}"`);
  const cached=await siteMedia(new Request(origin+'/media/'+imageKey,{headers:{'If-None-Match':`"${item.sha256}"`}}),env);expect(cached!.status).toBe(304);
 });
 it('keeps missing installers unavailable and never invents download links',async()=>{
  const {env}=setup();const response=await siteMedia(new Request(origin+'/api/downloads'),env);const data=await response!.json() as any;
  expect(data.artifacts).toHaveLength(2);expect(data.artifacts.every((a:any)=>a.available===false)).toBe(true);
  expect((await siteMedia(new Request(origin+'/downloads/'+data.artifacts[0].filename),env))!.status).toBe(503);
 });
});
it('serves all fourteen approved gameplay previews publicly with JPEG headers and no attachment',async()=>{
 const {env}=setup();const entries=Object.entries(manifest).filter(([key])=>key.startsWith('sharing/'));expect(entries).toHaveLength(14);
 for(const [key,item] of entries){const bytes=readFileSync(new URL('../'+item.path,import.meta.url));expect((await siteMedia(new Request(origin+'/api/owner/assets/'+key,{method:'PUT',headers:{'X-Clubhouse-Upload-Token':'owner-upload-secret'},body:bytes}),env))!.status).toBe(200);const response=(await siteMedia(new Request(origin+'/'+key),env))!;expect(response.headers.get('Content-Type')).toBe('image/jpeg');expect(response.headers.get('Cache-Control')).toContain('public');expect(response.headers.get('Content-Disposition')).toBeNull();expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array(bytes));}
});
