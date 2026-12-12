const CACHE = "mainalo-refuge-v6";
const OFFLINE = ["/", "/manifest.webmanifest", "/mainalo-mark.svg", "/mainalo-icon-192.png", "/mainalo-icon-512.png", "/apple-touch-icon.png"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(OFFLINE)).then(() => self.skipWaiting())));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/src/") || url.pathname.startsWith("/@") || url.pathname.includes("/node_modules/")) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => { const clone = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, clone)); return response; }).catch(() => caches.match("/"))));
});
self.addEventListener("push", event => {
  const data = event.data?.json?.() ?? {};
  event.waitUntil(self.registration.showNotification(data.title || "Mainalo Refuge", { body: data.body || "Νέα λειτουργική ειδοποίηση", icon: "/mainalo-icon-192.png", badge: "/mainalo-icon-192.png", tag: data.tag || "mainalo-alert" }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.openWindow("/admin#operations"));
});
