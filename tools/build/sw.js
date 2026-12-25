// Keeps the whole game on the phone after the first visit, so it plays with no signal (bible 15). Written out by
// tools/build/offline.ts with the list of everything the game's made of. A new version is always taken when there's a
// signal; without one, the last version you had opens instead. Nothing's ever thrown away until its replacement is whole.
const VERSION = "__VERSION__", FILES = __FILES__, KEPT = `2187 ${VERSION}`;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(KEPT).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((all) => {
      // the version before this one stays until next time: a page that's already open may still be using it
      const old = all.filter((k) => k.startsWith("2187 ") && k !== KEPT);
      return Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
    }).then(() => self.clients.claim()),
  );
});

const page = () => caches.open(KEPT).then((c) => c.match("./", { ignoreVary: true })).then((r) => r || caches.match("./", { ignoreVary: true }));
self.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // the newest there is, unless there's no signal or it's taking for ever
    const slow = new Promise((done) => setTimeout(done, 4000)).then(page);
    e.respondWith(Promise.race([fetch(request).then((r) => (r.ok ? r : page().then((k) => k || r))), slow.then((r) => r || fetch(request))]).catch(() => page().then((r) => r || Response.error())));
    return;
  }
  e.respondWith(caches.match(request, { ignoreVary: true }).then((r) => r || fetch(request)));
});
