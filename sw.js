// Keeps the whole game on the phone after the first visit, so it plays with no signal (bible 15). Written out by
// tools/build/offline.ts with the list of everything the game's made of. A new version is always taken when there's a
// signal; without one, the last version you had opens instead. Nothing's ever thrown away until its replacement is whole.
const VERSION = "a9b5bb1bf7", FILES = ["./assets/index-CevhSvot.css","./assets/index-DEEncOjL.js","./assets/manrope-cyrillic-400-normal-BZUOmJok.woff2","./assets/manrope-cyrillic-500-normal-C_KgmX_m.woff2","./assets/manrope-cyrillic-700-normal-xxA9VfpE.woff2","./assets/manrope-greek-400-normal-B4KWzKc4.woff2","./assets/manrope-greek-500-normal-cBQ2nLmj.woff2","./assets/manrope-greek-700-normal-DDD4owwM.woff2","./assets/manrope-latin-400-normal-BA2nI4O_.woff2","./assets/manrope-latin-500-normal-oWi-1Cqs.woff2","./assets/manrope-latin-700-normal-Dm28137k.woff2","./assets/manrope-latin-ext-400-normal-CmokuzxI.woff2","./assets/manrope-latin-ext-500-normal-C3lbtnjO.woff2","./assets/manrope-latin-ext-700-normal-CGsp_zEF.woff2","./assets/manrope-vietnamese-400-normal-hcsoS-b7.woff2","./assets/manrope-vietnamese-500-normal-DtG5ncju.woff2","./assets/manrope-vietnamese-700-normal-CcWjSSbE.woff2","./assets/sora-latin-600-normal-Cdg4DaK0.woff2","./assets/sora-latin-ext-600-normal-Cue1zdhl.woff2","./assets/tileWorker-DBwozZ7d.js","./assets/worker-CMUe3_RS.js","./icon-180.png","./icon-480.png","./","./manifest.webmanifest","./maps/marlbrook.json?940b972b9b","./maps/marlbrook.nav.gz?940b972b9b"], KEPT = `2187 ${VERSION}`;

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
