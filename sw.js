// NEXORA PWA: avoid caching authenticated pages and user data.
const NX_OFFLINE_CACHE="nx-offline-shell-v1";
self.addEventListener("install", event => event.waitUntil(caches.open(NX_OFFLINE_CACHE).then(cache=>cache.addAll(["/offline.html","/nexora.png"])).then(()=>self.skipWaiting()).catch(error=>{console.warn("Offline cache unavailable:",error);return self.skipWaiting();})));
self.addEventListener("activate", event => event.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("nx-offline-shell-")&&k!==NX_OFFLINE_CACHE).map(k=>caches.delete(k))))])));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  // Do not cache authenticated pages or user data; only a static offline fallback.
  if(event.request.mode==="navigate" && new URL(event.request.url).origin===self.location.origin){
    event.respondWith(fetch(event.request).catch(async()=> (await caches.match("/offline.html")) || Response.error()));
  }
});
self.addEventListener("push", event => {
  if (!event.data) return;
  let payload;
  try { payload = event.data.json(); } catch { payload = {title:"NEXORA",body:event.data.text()}; }
  const title = String(payload.title || "NEXORA");
  const isCall = payload.kind === "call";
  const options = {body:String(payload.body || "Yeni bildirişin var."),icon:"/nexora.png",badge:"/nexora.png",tag:String(payload.tag || "nexora-notification"),data:{url:typeof payload.url==="string" && payload.url.startsWith("/") && !payload.url.startsWith("//") ? payload.url : "/"}};
  if (isCall) {
    options.tag = String(payload.tag || "nexora-incoming-call");
    options.requireInteraction = true;
    options.silent = false;
    options.renotify = true;
    options.vibrate = [500,180,500,180,600];
    options.actions = [{action:"accept",title:"Qəbul et"},{action:"decline",title:"Rədd et"}];
  }
  event.waitUntil(self.registration.showNotification(title,options));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const sourcePath=event.notification.data?.url || "/";
  const path=event.action==="decline" && sourcePath.includes("#call=") ? sourcePath+"&call-action=decline" : sourcePath;
  event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(clients=>{
    const existing=clients.find(client=>new URL(client.url).origin===self.location.origin);
    if(existing){return existing.navigate(path).then(()=>existing.focus()).catch(()=>self.clients.openWindow(path));}
    return self.clients.openWindow(path);
  }));
});
