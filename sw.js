// Guarda o app no celular para abrir sem internet. Vídeos ficam guardados depois de assistidos uma vez.
const VERSAO='rumo-a-meta-v7'
const BASE=['./','index.html','plano.js','legendas.js','linha.js','mapa.js','ficha.js','corrida.js','coach.js','strava.js','dias.js','gps.js','perfil.js','corredor.jpg','relatorio.js','manifest.webmanifest','icone-192.png','icone-512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSAO).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSAO).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return
 if(r.url.endsWith('.mp4'))return // vídeo usa pedidos parciais; o navegador cuida
 e.respondWith(fetch(r).then(resp=>{if(resp.ok){const cp=resp.clone();caches.open(VERSAO).then(c=>c.put(r,cp))}return resp}).catch(()=>caches.match(r,{ignoreSearch:true})))
})
