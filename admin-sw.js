// Public shell and its static dependencies only. Records live in IndexedDB.
const viewer='/admin.html',cacheName='iris-shell-10';
const files=[
 '/comparison.mjs?v=2',
 '/pricing.js?v=fleet3','/admin-base.css?v=1','/admin-tools.css?v=6','/access.css?v=3',
 '/offline-admin.mjs?v=5','/admin-tools.js?v=staff16','/money.mjs?v=1','/dell.mjs?v=roles6',
 '/task-completion.mjs?v=4','/access.mjs?v=14','/languages.mjs?v=12',
 '/staff-login.mjs?v=4','/offline-store.mjs?v=3'
];
const styles=[
 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
];
async function saveStyle(cache,url){
 const res=await fetch(url,{credentials:'omit'});
 if(!res.ok)return;
 const css=await res.clone().text();
 await cache.put(url,res);
 const fonts=new Set();
 for(const match of css.matchAll(/url\(['"]?([^'")]+\.woff2)['"]?\)/g)){
  const font=new URL(match[1],url);
  if(['https://fonts.gstatic.com','https://cdnjs.cloudflare.com'].includes(font.origin))fonts.add(font.href);
 }
 await Promise.allSettled([...fonts].map(async font=>{
  const response=await fetch(font,{credentials:'omit'});
  if(response.ok)await cache.put(font,response);
 }));
}
async function offlinePage(){
  try{
    const cached=await (await caches.open(cacheName)).match(viewer);
    if(cached){
      const html=(await cached.text()).replace('<html lang="en">','<html lang="en" data-offline>')
        .replace(/^.*(?:rel="preconnect"|www\.gstatic\.com\/firebasejs.*rel="modulepreload"|rel="modulepreload" href="https:|<script async type="module" src="\.\/admin-start|<script async src="https:).*$/gm,'');
      return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
        'Content-Security-Policy':"connect-src 'none'; form-action 'none'; object-src 'none'"}});
    }
  }catch{}
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Black Iris Cars</title>
<style>body{background:#14283e;color:white;font:17px/1.5 system-ui;margin:0;display:grid;min-height:100dvh;place-items:center}main{width:min(85%,360px)}h1{font-size:26px}p{color:#dde6ec}a{display:block;text-align:center;color:#14283e;background:white;border-radius:12px;padding:12px;text-decoration:none;font-weight:600}</style>
</head><body><main><strong>Black Iris Cars</strong><h1>Waiting for a connection</h1>
<p>Reconnect to load your latest records. Saved phone reminders continue in the cloud.</p>
<a href="/admin.html">Try again</a></main>
<script>window.addEventListener('online',()=>location.reload())</script></body></html>`,
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  // Only cache the optional reports module after the first use.
  if(request.method==='GET' && url.origin===self.location.origin && url.pathname+url.search==='/vehicle-reports.mjs?v=3'){
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName);
      const hit=await cache.match(request.url);
      if(hit)return hit;
      const res=await fetch(request);
      if(res.ok && /javascript/i.test(res.headers.get('Content-Type')||''))await cache.put(request,res.clone()).catch(()=>{});
      return res;
    })());
    return;
  }
  const local=url.origin===self.location.origin&&files.includes(url.pathname+url.search);
  const style=styles.includes(url.href)||request.destination==='font'&&
    ['https://fonts.gstatic.com','https://cdnjs.cloudflare.com'].includes(url.origin);
  if(request.method==='GET'&&request.mode!=='navigate'&&(local||style)){
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName);
      return await cache.match(request.url,{ignoreVary:true})||fetch(request);
    })());
    return;
  }
  if(request.mode!=='navigate'||request.method!=='GET'||
     url.origin!==self.location.origin||url.pathname!=='/admin.html')return;
  if(url.searchParams.get('offline')==='1'){
    event.respondWith(offlinePage());return;
  }
  event.respondWith((async()=>{
    for(let attempt=0;attempt<2;attempt++){
      try{
        const res=await fetch(request.clone?request.clone():request,{cache:'no-store',signal:AbortSignal.timeout(20000)});
        if(res.ok||res.status<500)return res;
      }catch(error){
        if(error?.name==='TimeoutError'||self.navigator?.onLine===false)break;
      }
    }
    return offlinePage();
  })());
});
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const page=await fetch(viewer,{cache:'no-store'});
  if(!page.ok)throw Error('Offline viewer unavailable');
  if(!(await page.clone().text()).includes('admin-tools.js?v=staff16'))throw Error('Admin update pending');
  const cache=await caches.open(cacheName);
  await Promise.all(files.map(async path=>{
    const res=await fetch(path,{cache:'no-store'});
    if(!res.ok)throw Error('Missing Admin dependency');
    await cache.put(path,res);
  }));
  await cache.put(viewer,page);
  await Promise.allSettled(styles.map(url=>saveStyle(cache,url)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async()=>{
  await self.clients.claim();
  await caches.delete('iris-view-1');
  await caches.delete('iris-shell-4');
})()));

self.addEventListener('push', event => {
  const body = event.data?.text() || 'Open Black Iris Cars for your fleet update.';
  event.waitUntil(self.registration.showNotification('Black Iris Cars', {
    body, icon: '/apple-touch-icon.png', badge: '/favicon-96x96.png'
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const app = windows.find(client => new URL(client.url).pathname === '/admin.html');
    if (app) return app.focus();
    return self.clients.openWindow('/admin.html');
  })());
});
