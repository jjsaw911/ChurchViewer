/*
 * Just enough service worker to open the practice page with no signal.
 *
 * Deliberately narrow. Anything that is not a practice navigation is left
 * entirely alone — no `respondWith`, which means the browser behaves exactly as
 * it would with no service worker installed at all. A worker that gets clever
 * about the rest of the site is a worker that serves somebody last week's run
 * sheet during a service, or a stale admin page they then save from.
 *
 * The recordings are not here. They live in IndexedDB, keyed by song id, put
 * there by the page itself — see `src/lib/practice/store.ts`. This only has to
 * make sure there is a page to press play on.
 */

const CACHE = "churchviewer-practice-v1";

self.addEventListener("install", (event) => {
  // Live immediately rather than waiting for every other tab to close: the
  // first install should help the person who just installed it.
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

/** The practice page itself, and nothing else on the site. */
function ours(request) {
  if (request.method !== "GET") return false;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  // The recordings are fetched to be stored, not to be cached here twice.
  if (url.pathname.startsWith("/api/")) return false;

  return request.mode === "navigate" && url.pathname.replace(/\/$/, "") === "/practice";
}

self.addEventListener("fetch", (event) => {
  if (!ours(event.request)) return;

  // Network first: the set list changes during the week, and a musician
  // practising last week's songs is the one failure this must not have. The
  // copy is only ever the fallback for having no signal.
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request, { ignoreSearch: true });
        return (
          cached ??
          new Response(
            "<!doctype html><meta charset=utf-8><title>Practice</title>" +
              "<body style='font:16px system-ui;padding:2rem'>" +
              "<h1>No signal</h1><p>Open this page once while you have a connection and " +
              "it will work offline afterwards.</p>",
            { headers: { "content-type": "text/html; charset=utf-8" }, status: 200 },
          )
        );
      }),
  );
});
