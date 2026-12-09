'use strict';
const SHELL = 'ak-kursu-shell-v1.3.0';
const DATA = 'ak-kursu-data-v1';
const scope = self.registration.scope;
const url = name => new URL(name, scope).href;
const CATALOG = url('projeler.json');
const ASSETS = ['index.html','styles.css','pwa-install.css','pwa.js','news.js','news.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-touch-icon.png','icons/icon.svg'];
const valid = data => Array.isArray(data) && data.every(app => app && typeof app === 'object' && !Array.isArray(app) && typeof app.adi === 'string' && app.adi.trim().length > 0 && typeof app.id === 'string' && app.id.trim().length > 0 && typeof app.url === 'string' && /^https?:\/\//i.test(app.url)) && new Set(data.map(app => app.id)).size === data.length;
async function networkCatalog() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
        const freshURL = new URL(CATALOG);
        freshURL.searchParams.set('ak_fresh', String(Date.now()));
        const response = await fetch(freshURL.href, {cache:'no-store', signal:controller.signal});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const data = await response.json();
        if (!valid(data)) throw new Error('Invalid catalog');
        const fresh = new Response(JSON.stringify(data), {headers:{'Content-Type':'application/json; charset=utf-8','X-AK-Saved-At':String(Date.now()),'X-AK-Source':'network','Cache-Control':'no-store'}});
        try { const cache = await caches.open(DATA); await cache.put(CATALOG, fresh.clone()); } catch (e) { console.warn('Catalog cache:', e); }
        return fresh;
    } finally { clearTimeout(timer); }
}
self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(SHELL);
        await cache.addAll(ASSETS.map(name => new Request(url(name), {cache:'reload'})));
        try { await networkCatalog(); } catch(e) {
            const dataCache = await caches.open(DATA);
            if (!await dataCache.match(CATALOG)) throw e;
        }
        await self.skipWaiting();
    })());
});
self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) if (key.startsWith('ak-kursu-shell-') && key !== SHELL) await caches.delete(key);
        await self.clients.claim();
    })());
});
async function catalogResponse() {
    try { return await networkCatalog(); }
    catch (e) {
        const cache = await caches.open(DATA);
        const saved = await cache.match(CATALOG);
        if (!saved) return new Response('Katalog kaydedilmedi', {status:503});
        const headers = new Headers(saved.headers);
        headers.set('X-AK-Source','cache');
        return new Response(saved.body, {status:200, headers});
    }
}
self.addEventListener('fetch', event => {
    const request = event.request;
    const target = new URL(request.url);
    if (request.method !== 'GET' || target.origin !== self.location.origin || !target.href.startsWith(scope)) return;
    if (target.pathname === new URL(CATALOG).pathname) {
        // The page explicitly requests a live response; never label a cache hit as fresh.
        event.respondWith(target.searchParams.has('ak_fresh') ? networkCatalog().catch(() => new Response('Güncel katalog alınamadı', {status:503, headers:{'Cache-Control':'no-store'}})) : catalogResponse());
        return;
    }
    if (request.mode === 'navigate') {
        event.respondWith((async () => (await (await caches.open(SHELL)).match(url('index.html'))) || fetch(request))());
        return;
    }
    if (ASSETS.some(name => new URL(url(name)).pathname === target.pathname)) {
        event.respondWith((async () => (await (await caches.open(SHELL)).match(request, {ignoreSearch:true})) || fetch(request))());
    }
});
