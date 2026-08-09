const CACHE_NAME = "open-voice-tools";

const FILES = [
    // "./",
    // "./index.html",
    // "./style.css",
    // "./src/",
    // "./src/app.js",
    // "./manifest.json"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(FILES))
    );
});

self.addEventListener("fetch", event => {
    event.respondWith(
        caches.match(event.request).then(response => {
            return response || fetch(event.request);
        })
    );
});