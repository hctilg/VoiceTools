const CACHE_NAME = "open-voice-tools-v1.0.0-test-qaxswedcckmlrhpwjragjwepogwepojjqwDOJK";

// Run this shell script:
// echo "const FILES = [" && echo '  "./",' && find . -type f -not -path '*/\.*' -printf '  "./%P",\n' | sed '$ s/,$//' && echo "];";

const FILES = [
  "./",
  "./index.html",
  "./service-worker.js",
  "./favicon.ico",
  "./LICENSE",
  "./src/manifest.json",
  "./src/icons/favicon-32x32.png",
  "./src/icons/favicon-16x16.png",
  "./src/icons/android-chrome-192x192.png",
  "./src/icons/apple-touch-icon.png",
  "./src/icons/android-chrome-512x512.png",
  "./src/icons/orginal-icon.png",
  "./src/style.css",
  "./src/fonts/nunito.ttf",
  "./src/fonts/nunito.css",
  "./src/fonts/font.css",
  "./src/app.js",
  "./src/utils/spectrum.js",
  "./src/utils/pitch/PitchAnalyzer.js",
  "./src/utils/pitch/AudioWorkletProcessor.js",
  "./src/utils/pitch/YINDetector.js",
  "./src/utils/pitch/utils.js",
  "./src/utils/pitch/GraphRenderer.js",
  "./src/utils/mic-permission.js",
  "./src/utils/chroma.js",
  "./src/utils/disable-devtool@latest.min.js",
  "./src/utils/theme.js",
  "./src/utils/dbfs2dbspl-r2r.js",
  "./src/utils/volume.js",
  "./src/utils/harmonic-profile.js",
  "./src/utils/spectrogram.js",
  "./src/utils/settings.js"
];


self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(FILES))
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== 'GET') return;
  
  event.respondWith(
    fetch(event.request)
      .then(response => {
        const responseClone = response.clone();
        
        caches.open(CACHE_NAME).then(cache => {
          cache.put(event.request, responseClone);
        });
        
        return response;
      })
      .catch(() => { // offline mode
        return caches.match(event.request);
      })
  );
});
