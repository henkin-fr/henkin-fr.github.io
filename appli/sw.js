/* Henkin : fonctionne hors ligne et reçoit les factures partagées. Rien n'est envoyé ailleurs. */
const V='henkin-appli-12',LOURDS=/\/(ocr|ocr-worker|ocr-coeur|pdf|pdf-worker)\.js$|\/ocr-fra\.json$|\.woff2$/;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(['./','style.css','appli.js','lecture.js','moteur.js','dessins.js','offres.js','icone.svg','texte.woff2','titre.woff2'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k.startsWith('henkin-appli-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function recoit(r){const c=await caches.open('henkin-partage');for(const k of await c.keys())await c.delete(k);
 try{const d=await r.formData(),f=d.get('fichier');if(f&&f.size)await c.put('fichier',new Response(f,{headers:{'content-type':f.type||'image/jpeg','x-nom':encodeURIComponent(f.name||'facture')}}));
  else{const t=['titre','texte','lien'].map(k=>d.get(k)).filter(Boolean).join('\n');if(t)await c.put('texte',new Response(t))}}catch{}
 return Response.redirect(new URL('./?partage=1',self.registration.scope).href,303)}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),S=self.registration.scope;if(!u.href.startsWith(S))return;
 if(e.request.method==='POST'&&u.pathname===new URL('./partage',S).pathname){e.respondWith(recoit(e.request));return}
 if(e.request.method!=='GET')return;
 e.respondWith((async()=>{const c=await caches.open(V),k=e.request.mode==='navigate'?new URL('./',S).href:e.request;
  if(LOURDS.test(u.pathname)){const g=await c.match(k);if(g)return g}
  try{const r=await fetch(e.request);if(r.ok)c.put(k,r.clone());return r}catch(x){const g=await c.match(k);if(g)return g;throw x}})())});
