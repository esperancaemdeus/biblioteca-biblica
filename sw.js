const prefix = 'caminhos-biblia:' + new URL(self.registration.scope).pathname + ':';
const cacheKey = prefix + '1.0';
const files = ['index.html','style.css','historia.js','jogo.js','manifest.webmanifest',
    'LICENCA-BIBLIA-LIVRE.md','assets/icon-192.png','assets/icon-512.png',
    ...['mapa','arca','diluvio','arco','travessia','ester','paulo','joao','mapa-paulo'].map(key=>'assets/'+key+'.webp')];
const pages = new Set(files.map(file=>new URL(file,self.registration.scope).href));
self.addEventListener('install',event=>{
    event.waitUntil(caches.open(cacheKey).then(cache=>cache.addAll(files)));
});
self.addEventListener('activate',event=>{
    event.waitUntil((async ()=>{
        const keys=await caches.keys();
        await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheKey).map(key=>caches.delete(key)));
        await self.clients.claim();
    })());
});
self.addEventListener('fetch',event=>{
    const {request}=event;
    const navigation = request.mode==='navigate' &&
        [self.registration.scope,new URL('index.html',self.registration.scope).href].includes(request.url.split(/[?#]/)[0]);
    if (request.method!=='GET' || (!navigation&&!pages.has(request.url))) return;
    event.respondWith((async ()=>{
        const cache=await caches.open(cacheKey);
        return await cache.match(navigation?'index.html':request) || fetch(request);
    })());
});
