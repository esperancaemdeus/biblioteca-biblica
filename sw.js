const version = '5.1';
const scope = new URL(self.registration.scope);
const prefix = 'biblioteca-biblica:' + scope.pathname + ':';
const cacheName = prefix + version;
const absolute = path => new URL(path, scope).href;
const prepared = absolute("./.biblioteca-pacote");
const shell = ['./', './index.html', './catalogo.json', './manifest.webmanifest',
    './assets/app.css', './assets/app.js', './assets/leitura.js', './assets/jornada.js', './assets/estudio.js', './assets/roteiros.js', './assets/devocional-jardim.webp', './assets/interface.js', './assets/leitor-visual.js', './assets/player-flutuante.js', './assets/atualizacoes.js', './assets/ilustracoes.js', './assets/jardim-amendoeiras.webp', './assets/voz-worker.js', './assets/voz-natural.mjs', './biblia.json', './assets/hero.webp', './assets/prayer.webp', './assets/cartao-floresta.webp', './assets/cartao-marfim.webp',
    './assets/icon-192.png', './assets/icon-512.png'];
self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(cacheName);
        const catalogUrl = absolute('./catalogo.json');
        const response = await fetch(catalogUrl, {cache: 'reload'});
        if (!response.ok) throw new Error('Catálogo indisponível');
        const catalog = await response.json();
        const paths = [...shell.filter(path => path !== './catalogo.json'), ...catalog.flatMap(book => [
            './livros/' + book.key + '.json', './assets/ilustracoes/' + book.key + '.webp'
        ])];
        await cache.addAll(paths.map(path => new Request(absolute(path), {cache: 'reload'})));
        await cache.put(catalogUrl, new Response(JSON.stringify(catalog), {headers: {'Content-Type': 'application/json'}}));
        const page = await cache.match(absolute('./index.html'));
        if (!(await page.text()).includes('name="biblioteca-version" content="' + version + '"')) {
            throw new Error('Versão da página incompatível');
        }
        await cache.put(prepared, new Response(JSON.stringify([catalogUrl, ...paths.map(absolute)])));
    })());
});
self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
        await self.clients.claim();
    })());
});
self.addEventListener('message', event => {
    if (event.data?.type === 'BIBLIOTECA_APLICAR') event.waitUntil(self.skipWaiting());
    if (event.data?.type === 'BIBLIOTECA_VERIFICAR_CACHE' && event.ports[0]) {
        event.waitUntil((async () => {
            const cache = await caches.open(cacheName);
            const marker = await cache.match(prepared);
            const entries = new Set((await cache.keys()).map(request => request.url));
            const ready = !!marker && (await marker.json()).every(url => entries.has(url));
            event.ports[0].postMessage({version, ready});
        })());
    }
});
self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
    const relative = url.pathname.slice(scope.pathname.length);
    const inApp = /^(?:index\.html|biblia\.json|catalogo\.json|manifest\.webmanifest|assets\/[^/]+|livros\/[a-z0-9]+\.json)?$/.test(relative);
    const illustration = /^assets\/ilustracoes\/[a-z0-9]+\.webp$/.test(relative);
    if (!inApp && !illustration) return;
    event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        const cached = await cache.match(request, {ignoreSearch: true});
        const appPage = request.mode === 'navigate' ? await cache.match(absolute('./index.html')) : null;
        if (cached || appPage) return cached || appPage;
        try {
            const response = await fetch(request, {cache: 'no-cache'});
            if (response.ok) {
                try { await cache.put(request, response.clone()); } catch {}
            }
            if (response.status < 500) return response;
        } catch {}
        return new Response('Conteúdo indisponível offline.', {status: 503});
    })());
});
