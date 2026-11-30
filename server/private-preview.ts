/** Development only: exercises the production Worker with migrated in-memory SQLite. */
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import manifest from '../src/lib/media-manifest.json';
import { TestD1 } from '../tests/helpers/d1';
const result = await build({entryPoints:['worker/index.ts'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',external:['node:crypto'],plugins:[{name:'preview-assets',setup(b){b.onResolve({filter:/^clubhouse:assets$/},()=>({path:'assets',namespace:'preview'}));b.onLoad({filter:/.*/,namespace:'preview'},()=>({contents:'export default {}',loader:'js'}));}}]});
await mkdir('.data',{recursive:true});await writeFile('.data/private-preview.mjs',result.outputFiles[0].text);
const worker=(await import(new URL('../.data/private-preview.mjs',import.meta.url).href)).default;
const DB = new TestD1();
const entries:Record<string,{path:string}>=manifest;
const BUCKET={head:async(key:string)=>entries[key]?{size:1}:null,get:async(key:string)=>entries[key]?{body:await readFile(entries[key].path)}:null};
createServer(async(req,res)=>{
 try { const headers=new Headers();for(const[k,v]of Object.entries(req.headers))if(v)headers.set(k,Array.isArray(v)?v.join(','):v);
 headers.set('oai-authenticated-user-id','local-private-preview');
 const chunks:Buffer[]=[];for await(const c of req)chunks.push(Buffer.from(c));
 const request=new Request(`http://${req.headers.host}${req.url}`,{method:req.method,headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})});
 const response=await worker.fetch(request,{DB,BUCKET},{waitUntil(p:Promise<unknown>){void p.catch(console.error);}});
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){console.error(e);res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Preview API failed.'}));}
}).listen(8788,'127.0.0.1',()=>console.log('Private preview API ready on 8788'));
