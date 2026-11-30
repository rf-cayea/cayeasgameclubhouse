import { createHash, timingSafeEqual } from 'node:crypto';
import media from '../src/lib/media-manifest.json';
export interface MediaEnvironment { BUCKET?: any; CLUBHOUSE_ASSET_UPLOAD_TOKEN?: string }
const entries: Record<string,{path:string;bytes:number;sha256:string;type:string}> = media;
const respond = (data:unknown,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function siteMedia(request:Request,env:MediaEnvironment):Promise<Response|null>{
 const url=new URL(request.url),path=url.pathname;
 if(path==='/api/downloads'&&request.method==='GET'){
  const artifacts=await Promise.all(Object.entries(entries).filter(([key])=>key.startsWith('downloads/')).map(async([key,item])=>({filename:key.slice(10),bytes:item.bytes,sha256:item.sha256,available:Boolean(env.BUCKET&&await env.BUCKET.head(key))})));
  return respond({version:'0.2.0',artifacts});
 }
 if(path.startsWith('/api/owner/assets/')){
  if(request.method!=='PUT')return respond({error:'Method not allowed.'},405);
  const token=request.headers.get('X-Clubhouse-Upload-Token')||'',expected=env.CLUBHOUSE_ASSET_UPLOAD_TOKEN;
  if(!expected||!timingSafeEqual(createHash('sha256').update(token).digest(),createHash('sha256').update(expected).digest()))return respond({error:'Unauthorized asset upload.'},401);
  const origin=request.headers.get('origin');if(origin&&origin!==url.origin)return respond({error:'Cross-site upload rejected.'},403);
  const key=path.slice('/api/owner/assets/'.length),item=entries[key];
  if(!item)return respond({error:'Unknown release asset.'},404);
  if(!env.BUCKET)return respond({error:'Asset storage is not connected.'},503);
  if(Number(request.headers.get('content-length')||0)>item.bytes)return respond({error:'Asset is too large.'},413);
  const bytes=await request.arrayBuffer();
  if(bytes.byteLength!==item.bytes||createHash('sha256').update(new Uint8Array(bytes)).digest('hex')!==item.sha256)return respond({error:'Release checksum does not match.'},400);
  await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:item.type},customMetadata:{sha256:item.sha256}});
  return respond({ok:true,key,bytes:item.bytes,sha256:item.sha256});
 }
 const key=path.startsWith('/media/')?path.slice(7):path.startsWith('/downloads/')||path.startsWith('/sharing/')?path.slice(1):null;
 if(!key||!entries[key])return null;
 if(!['GET','HEAD'].includes(request.method))return respond({error:'Method not allowed.'},405);
 const item=entries[key],object=env.BUCKET&&await env.BUCKET.get(key);
 if(!object){if(key.startsWith('hd/'))return null;return respond({error:'This download is being prepared. Try again shortly.'},503);}
 const headers=new Headers({'Content-Type':item.type,'Content-Length':String(item.bytes),'Cache-Control':key.startsWith('sharing/')?'public, max-age=86400':'private, max-age=86400','X-Content-Type-Options':'nosniff','ETag':`"${item.sha256}"`});
 if(key.startsWith('downloads/'))headers.set('Content-Disposition',`attachment; filename="${key.slice(10)}"`);
 if(request.headers.get('if-none-match')===`"${item.sha256}"`)return new Response(null,{status:304,headers});
 return new Response(request.method==='HEAD'?null:object.body,{headers});
}
