/* Poly Crew — code-shell service worker (v7.3.6).
 *
 * Phone sovereignty (David, 2026-12-01 23:09 EST): "this should not
 * run on GitHub, this is just putting the code on my phone."
 * GitHub is only the shelf the envelope sits on. On first load this
 * worker caches ONLY the code shell on the phone itself; from then
 * on the installed app boots from the phone's own copy even if the
 * site is down. Live data is NEVER cached — every data request,
 * from every source, goes to the network, always, so what the
 * engine sees is always live.
 */
"use strict";

var CACHE = "polycrew-v7.3.6";
var SHELL = [
  "phoneapp.html",
  "manifest.webmanifest",
  "app-icon-180.png",
  "app-icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (names) {
        return Promise.all(names.map(function (n) {
          return n === CACHE ? null : caches.delete(n);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function isShell(url) {
  for (var i = 0; i < SHELL.length; i++) {
    if (url.pathname.endsWith("/" + SHELL[i]) || url.pathname.endsWith(SHELL[i])) {
      return true;
    }
  }
  return false;
}

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);
  if (event.request.method !== "GET") return; // never intercept writes
  if (url.origin === self.location.origin && isShell(url)) {
    // Code shell: cache-first — the phone's own copy wins, so the
    // app boots even with the site down. A miss falls to network
    // and refreshes the phone's copy.
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(event.request).then(function (resp) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(event.request, copy);
          });
          return resp;
        });
      })
    );
    return;
  }
  // Everything else — ALL live data, every host — is network-only
  // and is never written to any cache. Live stays live.
  event.respondWith(fetch(event.request));
});
