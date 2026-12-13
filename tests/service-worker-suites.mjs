import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
export const serviceWorkerSuites=[{group:'core',name:'service-worker-image-cache-recovery',async run({assert}){
 const source=await readFile(new URL('../sw.js',import.meta.url),'utf8');
 const entries=new Map(),listeners={},writes=[];
 const cache={match:async key=>entries.get(typeof key==='string'?key:key.url)?.clone(),delete:async key=>entries.delete(key.url),put:async(key,res)=>{entries.set(key.url,res);writes.push(key.url);}};
 let reply,networkCalls=0;
 runInNewContext(source,{location:new URL('https://karachends.github.io/dietlog/sw.js'),URL,Response,
  fetch:async()=>{networkCalls++;if(reply instanceof Error)throw reply;return reply.clone();},
  caches:{open:async()=>cache},self:{addEventListener:(name,fn)=>{listeners[name]=fn;}}});
 const request=new Request('https://karachends.github.io/dietlog/assets/food-atlas-v1.webp?v=20261207b');
 async function load(req=request){let response;const pending=[];listeners.fetch({request:req,respondWith:p=>{response=p;},waitUntil:p=>pending.push(p)});const res=await response;await Promise.all(pending);return res;}
 entries.set('./index.html',new Response('<html>offline shell</html>',{headers:{'content-type':'text/html'}}));
 reply=new Error('offline');assert.equal((await load()).type,'error','uncached image must not receive HTML');
 entries.set(request.url,new Response('<html>poisoned</html>',{headers:{'content-type':'text/html'}}));
 assert.equal((await load()).type,'error');assert.equal(entries.has(request.url),false,'remove invalid cached image');
 reply=new Response('missing',{status:404});assert.equal((await load()).type,'error');assert.equal(writes.length,0,'404 must not be cached');
 reply=new Response('<html>deployment fallback</html>',{headers:{'content-type':'text/html'}});assert.equal((await load()).type,'error');assert.equal(writes.length,0,'200 HTML must not be cached as an image');
 reply=new Response('image bytes',{headers:{'content-type':'image/webp'}});assert.equal(await (await load()).text(),'image bytes');assert.equal(writes.length,1);
 const calls=networkCalls;reply=new Error('offline');assert.equal(await (await load()).text(),'image bytes','valid offline image remains available');assert.equal(networkCalls,calls,'cached image must not wait for network');
 reply=new Response('missing',{status:404});assert.equal(await (await load()).text(),'image bytes','transient failure retains valid cache');
 reply=new Error('offline');assert.equal(await (await load(new Request('https://karachends.github.io/dietlog/',{headers:{accept:'text/html'}}))).text(),'<html>offline shell</html>');
 const assets=runInNewContext(source+'\nASSETS',{location:new URL('https://karachends.github.io/dietlog/sw.js'),URL,self:{addEventListener(){}}});
 assert.deepEqual(Array.from(assets),["./","./index.html","./manifest.webmanifest?v=1.0.10","./ui-v1.css?v=1.0.10","./design-system.css?v=1.0.10","./energy-progress.js?v=1.0.10","./exercise-policy.js?v=1.0.10","./form-controls.js?v=1.0.10","./form-controls.css?v=1.0.10","./ui-inputs.js?v=1.0.10"]);assert.ok(!assets.some(x=>/\.(webp|png|svg)/.test(x)),'activation must not wait for image downloads');
}}, {group:'core',name:'versioned-icon-and-food-images-decode',async run({page}){
 const p=await page();await p.check(async()=>{
  switchView('today');const urls=new Set([...document.querySelectorAll('.lite-meal-art,.lite-health-art')].map(e=>getComputedStyle(e).backgroundImage.slice(5,-2)));
  for(const entry of LITE_FOOD_CATALOG){const box=document.createElement('div');box.innerHTML=liteFoodThumb(entry,entry.name);urls.add(box.firstChild.style.backgroundImage.slice(5,-2));}
  ok(urls.size>=7);for(const url of urls){ok(url.startsWith('data:image/webp;base64,')||url.includes('?v=20261207b'));const image=new Image();image.src=url;await image.decode();ok(image.naturalWidth>=224);}
 });
}}, {group:'core',name:'home-icons-render-with-all-external-images-blocked',async run({page,poll}){
 const p=await page();await p.cdp.send('Network.setBlockedURLs',{urls:['*assets/*']});await p.cdp.send('Page.reload',{ignoreCache:true});
 await poll(()=>p.cdp.ev("!!document.querySelector('.lite-health-art') && !!document.querySelector('#topSub .tl')"),{label:'home reload with external images blocked'});
 await p.check(async()=>{
  const icons=[...document.querySelectorAll('#todayBody .lite-meal-art,#todayBody .lite-health-art')];eq(icons.length,8);
  for(const el of icons){const src=getComputedStyle(el).backgroundImage.slice(5,-2);ok(src.startsWith('data:image/webp;base64,'));const image=new Image();image.src=src;await image.decode();ok(image.naturalWidth>=224);ok(el.getBoundingClientRect().width>=25);}
  ok([...performance.getEntriesByType('resource')].every(x=>!x.name.includes('/assets/')),'home must request no external image assets');
 });
}}];
