import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
export const serviceWorkerSuites=[{group:'core',name:'service-worker-image-cache-recovery',async run({assert}){
 const source=await readFile(new URL('../sw.js',import.meta.url),'utf8');
 const entries=new Map(),listeners={},writes=[];
 const cache={match:async key=>entries.get(typeof key==='string'?key:key.url)?.clone(),delete:async key=>entries.delete(key.url),put:async(key,res)=>{entries.set(key.url,res);writes.push(key.url);}};
 let reply;
 runInNewContext(source,{location:new URL('https://karachends.github.io/dietlog/sw.js'),URL,Response,
  fetch:async()=>{if(reply instanceof Error)throw reply;return reply.clone();},
  caches:{open:async()=>cache},self:{addEventListener:(name,fn)=>{listeners[name]=fn;}}});
 const request=new Request('https://karachends.github.io/dietlog/assets/meal-icons-3d-v1.webp?v=20261207a');
 async function load(req=request){let response;const pending=[];listeners.fetch({request:req,respondWith:p=>{response=p;},waitUntil:p=>pending.push(p)});const res=await response;await Promise.all(pending);return res;}
 entries.set('./index.html',new Response('<html>offline shell</html>',{headers:{'content-type':'text/html'}}));
 reply=new Error('offline');assert.equal((await load()).type,'error','uncached image must not receive HTML');
 entries.set(request.url,new Response('<html>poisoned</html>',{headers:{'content-type':'text/html'}}));
 assert.equal((await load()).type,'error');assert.equal(entries.has(request.url),false,'remove invalid cached image');
 reply=new Response('missing',{status:404});assert.equal((await load()).type,'error');assert.equal(writes.length,0,'404 must not be cached');
 reply=new Response('<html>deployment fallback</html>',{headers:{'content-type':'text/html'}});assert.equal((await load()).type,'error');assert.equal(writes.length,0,'200 HTML must not be cached as an image');
 reply=new Response('image bytes',{headers:{'content-type':'image/webp'}});assert.equal(await (await load()).text(),'image bytes');assert.equal(writes.length,1);
 reply=new Error('offline');assert.equal(await (await load()).text(),'image bytes','valid offline image remains available');
 reply=new Response('missing',{status:404});assert.equal(await (await load()).text(),'image bytes','transient failure retains valid cache');
 reply=new Error('offline');assert.equal(await (await load(new Request('https://karachends.github.io/dietlog/',{headers:{accept:'text/html'}}))).text(),'<html>offline shell</html>');
 const assets=runInNewContext(source+'\nASSETS.filter(x=>x.startsWith("./assets/"))',{location:new URL('https://karachends.github.io/dietlog/sw.js'),URL,self:{addEventListener(){}}});
 assert.equal(assets.length,8);for(const asset of assets){assert.ok(asset.endsWith('?v=20261207a'));await readFile(new URL('../'+asset.split('?')[0],import.meta.url));}
}}, {group:'core',name:'versioned-icon-and-food-images-decode',async run({page}){
 const p=await page();await p.check(async()=>{
  switchView('today');const urls=new Set([...document.querySelectorAll('.lite-meal-art,.lite-health-art')].map(e=>getComputedStyle(e).backgroundImage.slice(5,-2)));
  for(const entry of LITE_FOOD_CATALOG){const box=document.createElement('div');box.innerHTML=liteFoodThumb(entry,entry.name);urls.add(box.firstChild.style.backgroundImage.slice(5,-2));}
  ok(urls.size>=7);for(const url of urls){ok(url.includes('?v=20261207a'));const image=new Image();image.src=url;await image.decode();ok(image.naturalWidth>=512);}
 });
}}];
