// Guarda la app para usarla sin cobertura.
// v128: con poca cobertura no se espera a la red: si en 2,5 s no llega la página, se abre la guardada y la nueva se guarda
// para la próxima vez. Con buena cobertura llega la última versión como siempre. También se guardan las letras (Google Fonts)
// y la librería de «Pasar mi voz a notas» (jsdelivr), para que no bloqueen ni falten sin red.
// v79: también guarda los trozos de mapa (satélite / calles) ya vistos, para verlos sin cobertura.
const C='notas-tramo-v4', T='notas-tiles-v1', F='notas-fuentes-v1', TMAX=3000, WAIT=2500;
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png']))); self.skipWaiting(); });
// solo se borran las copias viejas de la propia app: el modelo de voz, las letras y los mapas guardados se respetan
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('notas-tramo-') && k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
let trimming=false;
async function trimTiles(){ if(trimming) return; trimming=true; try{ const c=await caches.open(T), ks=await c.keys(); for(let i=0;i<ks.length-TMAX;i++) await c.delete(ks[i]); }catch(_){} trimming=false; }
// guardado una vez, servido siempre del móvil (direcciones con versión fija: no cambian)
const keep=(e,name)=>e.respondWith(caches.open(name).then(c=>c.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{ if(res.ok||res.type==='opaque') c.put(e.request,res.clone()); return res; }))));
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url);
  if(u.hostname==='server.arcgisonline.com' && /\/tile\//.test(u.pathname)){
    e.respondWith(caches.open(T).then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{ if(res.ok){ c.put(r,res.clone()); if(Math.random()<0.05) trimTiles(); } return res; }))));
    return;
  }
  if(u.hostname==='fonts.googleapis.com' || u.hostname==='fonts.gstatic.com' || u.hostname==='cdn.jsdelivr.net'){ keep(e,F); return; }
  if(u.origin!==location.origin) return;   // el modelo de voz (cientos de MB) lo guarda su propia caché; aquí solo la app
  if(r.mode==='navigate'){   // siempre pregunta al servidor si hay versión nueva (sin la caché del navegador)
    const net=fetch(r.url,{cache:'no-cache', credentials:'same-origin'}).then(res=>{ if(res.ok){ const cp=res.clone(); e.waitUntil(caches.open(C).then(c=>c.put('./',cp))); } return res; });
    e.waitUntil(net.catch(()=>{}));   // aunque se abra la guardada, la descarga sigue y deja la nueva para la próxima vez
    e.respondWith(caches.match('./').then(old=>{
      if(!old) return net;   // primera vez: hay que esperar a la red
      return new Promise(ok=>{ const t=setTimeout(()=>ok(old),WAIT); net.then(res=>{ clearTimeout(t); ok(res.ok? res : old); }, ()=>{ clearTimeout(t); ok(old); }); });
    }));
    return;
  }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{ if(res.ok||res.type==='opaque'){ const cp=res.clone(); caches.open(C).then(c=>c.put(r,cp)); } return res; })));
});
