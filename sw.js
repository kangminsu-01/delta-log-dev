/* 앱 본체 및 공개 라이브러리만 캐시: 인증/API 응답은 저장하지 않음 */
const CACHE='delta-dev-shell-v1', HOME=new URL('./index.html',self.location).href, SDK='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
async function prepare(){const c=await caches.open(CACHE);for(const u of [HOME,SDK]){const r=await fetch(u,{cache:'reload'});if(!r.ok&&r.type!=='opaque')throw Error('cache failed');await c.put(u,r);} }
self.addEventListener('install',e=>e.waitUntil(prepare().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data?.type==='DELTA_DEV_PREPARE')e.waitUntil((async()=>{try{await prepare();}catch{}const c=await caches.open(CACHE);e.source?.postMessage({type:'DELTA_DEV_READY',ready:!!(await c.match(HOME))&&!!(await c.match(SDK))});})());});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;const shell=u.origin===self.location.origin&&(u.pathname===new URL(HOME).pathname||u.pathname===new URL('./',self.location).pathname);if(!shell&&e.request.url!==SDK)return;e.respondWith((async()=>{const c=await caches.open(CACHE),key=shell?HOME:SDK;try{const r=await fetch(e.request);if(r.ok||r.type==='opaque'){await c.put(key,r.clone());return r;}throw Error();}catch{const r=await c.match(key);return r||Response.error();}})());});
