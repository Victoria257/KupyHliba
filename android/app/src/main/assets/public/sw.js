/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-7b16fee0'], (function (workbox) { 'use strict';

  self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "4ade4069016e70874b54ff355f4adad5"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ddbee2097247d3ff750dbcc50f9f0fdd"
  }, {
    "url": "pwa-192x192.png",
    "revision": "03f0ca3adbaa29a0d1cb88dda68dc7c3"
  }, {
    "url": "index.html",
    "revision": "8e6cc9f062e59ba00b985209240658bb"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "e934ad3a088bb30a55b17d8ac883e256"
  }, {
    "url": "app-icon.png",
    "revision": "75d9b9ccd18b0751fd91c7540b02c988"
  }, {
    "url": "assets/index-DbSDhcdd.css",
    "revision": null
  }, {
    "url": "assets/index-BzxGEJ38.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_922d90de.png",
    "revision": null
  }, {
    "url": "assets/aistudio/app_icon_white.png",
    "revision": null
  }, {
    "url": "app-icon.png",
    "revision": "75d9b9ccd18b0751fd91c7540b02c988"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "e934ad3a088bb30a55b17d8ac883e256"
  }, {
    "url": "pwa-192x192.png",
    "revision": "03f0ca3adbaa29a0d1cb88dda68dc7c3"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ddbee2097247d3ff750dbcc50f9f0fdd"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "4ade4069016e70874b54ff355f4adad5"
  }, {
    "url": "manifest.json",
    "revision": "7a3b56041d54f7ee0e5b76b025db3f1a"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/__/]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
