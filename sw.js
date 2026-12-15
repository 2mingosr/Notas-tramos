// Guarda la app para usarla sin cobertura. La página va primero por red (para coger la última versión) y, si no hay red, se sirve la guardada.
// v79: también guarda los trozos de mapa (satélite / calles) ya vistos, para verlos sin cobertura.
const C='notas-tramo-v4', T='notas-tiles-v1', TMAX=3000;
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png']))); self.skipWaiting(); });
// solo se borran las copias viejas de la propia app: el modelo de voz y los mapas guardados se respetan
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('notas-tramo-') && k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
let trimming=false;
async function trimTiles(){ if(trimming) return; trimming=true; try{ const c=await caches.open(T), ks=await c.keys(); for(let i=0;i<ks.length-TMAX;i++) await c.delete(ks[i]); }catch(_){} trimming=false; }
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url);
  if(u.hostname==='server.arcgisonline.com' && /\/tile\//.test(u.pathname)){
    e.respondWith(caches.open(T).then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{ if(res.ok){ c.put(r,res.clone()); if(Math.random()<0.05) trimTiles(); } return res; }))));
    return;
  }
  if(u.origin!==location.origin) return;   // el modelo de voz (cientos de MB) lo guarda su propia caché; aquí solo la app
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(res=>{ const cp=res.clone(); caches.open(C).then(c=>c.put('./',cp)); return res; }).catch(()=>caches.match('./')));
    return;
  }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{ if(res.ok||res.type==='opaque'){ const cp=res.clone(); caches.open(C).then(c=>c.put(r,cp)); } return res; })));
});
