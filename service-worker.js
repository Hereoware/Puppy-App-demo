// Puppy Day service worker:
//  1. keeps the app usable offline: app code (html/js/css) network first so
//     updates show up right away; images, fonts and the Phaser library cache first;
//  2. shows reminder notifications sent by the server, even when the app is closed;
//  3. opens the app when a reminder is tapped.
// Bump CACHE_NAME whenever an image or vendor file changes (they are cache first).
const CACHE_NAME = "puppy-day-v28";
const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./phaser-bridge.js",
  "./study-days.mjs",
  "./participant-schedule.mjs",
  "./notifications.mjs",
  "./firebase-config.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  // Playroom: Phaser and the art (cache first, so bump CACHE_NAME when art changes).
  "./vendor/phaser-3.90.0.min.js",
  "./assets/puppy/tail.png",
  "./assets/puppy/body.png",
  "./assets/puppy/neck.png",
  "./assets/puppy/leg-left.png",
  "./assets/puppy/leg-right.png",
  "./assets/puppy/head.png",
  "./assets/puppy/tongue.png",
  "./assets/puppy/ear-left.png",
  "./assets/puppy/ear-right.png",
  "./assets/puppy/eyes.png",
  "./assets/puppy/eyes-happy.png",
  "./assets/puppy/mouth-open.png",
  "./assets/playroom/carrot.svg",
  "./assets/playroom/fish.svg",
  "./assets/playroom/bowl.svg",
  "./assets/playroom/rope.svg",
  "./assets/playroom/disc.svg",
  "./assets/playroom/heart.svg",
  "./assets/playroom/sparkle.svg",
  "./assets/playroom/hand.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Never cache the study API (progress must always be fresh) or other sites.
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  const isAppShellRequest =
    url.pathname === "/" ||
    url.pathname.endsWith("/index.html") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".mjs") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".webmanifest");
  const saveCopy = (response) => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  };

  if (isAppShellRequest && !url.pathname.startsWith("/vendor/")) {
    event.respondWith(
      fetch(request)
        .then(saveCopy)
        .catch(() => caches.match(request, { ignoreSearch: true }).then((cached) => cached || caches.match("./")))
    );
    return;
  }

  // Images, vendor libraries and other static files: cache first.
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then(saveCopy)));
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data?.text() }; }
  event.waitUntil(
    self.registration.showNotification(data.title || "Puppy Day", {
      body: data.body || "",
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      tag: data.tag || "puppy-reminder",
      data: { url: data.url || "./?backend=postgres" }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./?backend=postgres", self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.registration.scope) && "navigate" in client) {
        await client.focus();
        return client.navigate(target);
      }
    }
    return self.clients.openWindow(target);
  })());
});
