const cacheName = "pocket-rally-v10";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll([
          "./",
          "supabase.js",
          "app.js",
          "games/game.js",
          "games/swipe.js",
          "maple.webp",
          "components/player.js",
          "components/guide.js",
          "lib/dom.js",
          "lib/protocol.js",
          "shades.svg",
          "style.css",
          "words.txt",
          "icon192.png",
          "icon512.png",
          "manifest.webmanifest",
          "type.woff2",
        ]),
      ),
  );
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("pocket-rally-") && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      ),
  );
self.onfetch = (e) =>
  e.respondWith(
    caches
      .open(cacheName)
      .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
  );
