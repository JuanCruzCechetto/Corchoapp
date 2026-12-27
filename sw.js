// Corcho App: guarda la app en el teléfono para que abra sin internet
const CACHE = "corcho-v22";
const ARCHIVOS = ["./", "./index.html", "./manifest.webmanifest", "./icon-brasa.svg", "./icon-180-brasa.png", "./icon-192-brasa.png", "./icon-512-brasa.png", "./icon-maskable-512-brasa.png", "./icon-badge-jc3.png", "./firebase-config.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // La app: primero internet (para recibir actualizaciones), si no hay, la copia guardada
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return r; })
        .catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
    );
    return;
  }
  // Tipografías de Google y librería de Firebase: se guardan la primera vez y después se usan sin conexión
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com" || (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/"))) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return r; }))
    );
  }
});
// Aviso que llega aunque la app esté cerrada (lo manda el servidor de avisos)
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Corcho", {
    body: d.body || "", icon: "./icon-192-brasa.png", badge: "./icon-badge-jc3.png",
    tag: d.tag || "corcho", renotify: true, data: { url: d.url || "./" }
  }));
});
// Al tocar una notificación, abre (o trae al frente) la app
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ("focus" in c) { if (url.includes("#") && "navigate" in c) c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
