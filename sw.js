const version = '4.7';
const scope = new URL(self.registration.scope);
const prefix = 'biblioteca-biblica:' + scope.pathname + ':';
const cacheName = prefix + version;
const absolute = path => new URL(path, scope).href;
const shell = ['./', './index.html', './catalogo.json', './manifest.webmanifest',
    './assets/app.css', './assets/app.js', './assets/leitura.js', './assets/jornada.js', './assets/estudio.js', './assets/interface.js', './assets/player-flutuante.js', './assets/voz-worker.js', './assets/voz-natural.mjs', './biblia.json', './assets/hero.webp', './assets/prayer.webp', './assets/cartao-floresta.webp', './assets/cartao-marfim.webp',
    './assets/icon-192.png', './assets/icon-512.png'];
self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(cacheName);
        const catalogUrl = absolute('./catalogo.json');
        const response = await fetch(catalogUrl, {cache: 'reload'});
        if (!response.ok) throw new Error('Catálogo indisponível');
        const catalog = await response.json();
        const paths = [...shell.filter(path => path !== './catalogo.json'), ...catalog.map(book => './livros/' + book.key + '.json')];
        await cache.addAll(paths.map(path => new Request(absolute(path), {cache: 'reload'})));
        await cache.put(catalogUrl, new Response(JSON.stringify(catalog), {headers: {'Content-Type': 'application/json'}}));
    })());
});
self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
        await self.clients.claim();
    })());
});
self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
    const relative = url.pathname.slice(scope.pathname.length);
    const inApp = /^(?:index\.html|biblia\.json|catalogo\.json|manifest\.webmanifest|assets\/[^/]+|livros\/[a-z0-9]+\.json)?$/.test(relative);
    if (!inApp) return;
    event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        try {
            const response = await fetch(request, {cache: 'no-cache'});
            if (response.ok) {
                try { await cache.put(request, response.clone()); } catch {}
            }
            if (response.status < 500) return response;
        } catch {}
        return await cache.match(request, {ignoreSearch: true}) ||
            (request.mode === 'navigate' ? await cache.match(absolute('./index.html')) : undefined) ||
            new Response('Conteúdo indisponível offline.', {status: 503});
    })());
});
