const PUBLIC_CACHE = "in-every-room-public-v2";
const AUDIO_CACHE = "in-every-room-audio-v1";
const RETIRED_CACHES = ["in-every-room-shell-v1"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PUBLIC_CACHE).then((cache) =>
      cache.addAll(["/manifest.webmanifest", "/favicon.svg"]),
    ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      ...RETIRED_CACHES.map((name) => caches.delete(name)),
      self.clients.claim(),
    ]),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes("/api/stories/") && (url.pathname.endsWith("/audio") || url.pathname.endsWith("/cover"))) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        return cached || fetch(request);
      }),
    );
    return;
  }

  // Authenticated HTML and API responses always stay on the network. Audio and
  // covers appear here only after the listener explicitly chooses Save offline.
});
