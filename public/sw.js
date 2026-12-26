// Shows match and auction alerts, and a friendly page when a visitor opens the site without internet.
// Scores, bids and pages always come from the network and are never saved here.
// Change the version whenever offline.html or the icon changes.
const OFFLINE_CACHE = "evl-offline-v1";
const OFFLINE_PAGE = "/offline.html";
const OFFLINE_ICON = "/icons/icon-192.png";

// OBS browser sources, where an offline page would appear on the YouTube stream.
const STREAM_OVERLAYS = ["/auction-youtube", "/live-score-youtube"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) =>
        cache.addAll([
          new Request(OFFLINE_PAGE, { cache: "reload" }),
          new Request(OFFLINE_ICON, { cache: "reload" }),
        ])
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("evl-offline-") && name !== OFFLINE_CACHE)
          .map((name) => caches.delete(name))
      );
      // Lets the browser request a page while this worker is still starting up.
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname === OFFLINE_ICON) {
    event.respondWith(fetch(request).catch(() => fromOfflineCache(OFFLINE_ICON)));
    return;
  }

  const isPage =
    request.mode === "navigate" &&
    !url.pathname.startsWith("/api/") &&
    !STREAM_OVERLAYS.includes(url.pathname);
  if (isPage) event.respondWith(loadPage(event));
});

async function loadPage(event) {
  try {
    return (await event.preloadResponse) || (await fetch(event.request));
  } catch {
    return fromOfflineCache(OFFLINE_PAGE);
  }
}

async function fromOfflineCache(path) {
  const cache = await caches.open(OFFLINE_CACHE);
  return (await cache.match(path)) || Response.error();
}

self.addEventListener("push", (event) => {
  const { title, body, url, tag } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      // Sounds again when a moved match replaces its earlier alert.
      renotify: true,
      icon: OFFLINE_ICON,
      data: { url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openPage(event.notification.data.url));
});

async function openPage(path) {
  const windows = await self.clients.matchAll({ type: "window" });
  // Leave admin pages, scorer links and the stream overlays alone, because someone may be using them.
  const open = windows.find((client) => {
    const { pathname } = new URL(client.url);
    const inUse = pathname.startsWith("/admin") || pathname.startsWith("/score/");
    return !inUse && !STREAM_OVERLAYS.includes(pathname);
  });
  if (!open) return self.clients.openWindow(path);
  await open.focus();
  return open.navigate(path);
}
