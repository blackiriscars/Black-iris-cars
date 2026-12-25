// Only handle navigation to the admin page. Never cache API responses, login
// sessions, records or an old version of the dashboard.
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.mode !== 'navigate' || request.method !== 'GET' ||
      url.origin !== self.location.origin || url.pathname !== '/admin.html') return;
  event.respondWith(fetch(request, {cache:'no-store'}).catch(() => new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Black Iris Cars</title>
<style>body{background:#14283e;color:white;font:17px/1.5 system-ui;margin:0;display:grid;min-height:100dvh;place-items:center}main{width:min(85%,360px)}h1{font-size:26px}p{color:#dde6ec}a{display:block;text-align:center;color:#14283e;background:white;border-radius:12px;padding:12px;text-decoration:none;font-weight:600}</style>
</head><body><main><strong>Black Iris Cars</strong><h1>Waiting for a connection</h1>
<p>Reconnect to load your latest records. Saved phone reminders continue in the cloud.</p>
<a href="/admin.html">Try again</a></main>
<script>window.addEventListener('online',()=>location.reload())</script></body></html>`,
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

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
