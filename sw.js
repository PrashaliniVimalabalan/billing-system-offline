importScripts('idb.js', 'api/config.js');

const CACHE_NAME = 'smart-bills-cache-v1';
const ASSETS = [
  './',
  './index.html',
  './dashboard.html',
  './idb.js',
  './billing.html',
  './products.html',
  './invoices.html',
  './reports.html',
  './style.css',
  './app.js',
  './manifest.json'
];

// Install
self.addEventListener('install', event => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      console.log('[SW] Caching shell');
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate
self.addEventListener('activate', event => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Fetch handler
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // Handle POST API requests
  if (url.includes('/api/') && event.request.method === 'POST') {
    event.respondWith(
      (async () => {
        const requestClone = event.request.clone();
        try {
          // Try online first
          return await fetch(requestClone);
        } catch (err) {
          // Offline → store request for sync
          const formData = await event.request.formData();
          const data = {};
          formData.forEach((value, key) => data[key] = value);

          let tag = '';
          if (url.includes('add_product.php')) tag = 'sync-products';
          if (url.includes('update_product.php')) tag = 'sync-update-product';
          if (url.includes('delete_product.php')) tag = 'sync-delete-product';
          if (url.includes('add_invoice.php')) tag = 'sync-invoices';

          await saveData('sync-outbox', { type: syncTagToType[tag], data });
          await self.registration.sync.register(tag);

          console.log(`[SW] Stored for later sync: ${tag}`, data);

          return new Response(JSON.stringify({
            offline: true,
            message: 'Request stored for sync when online'
          }), { headers: { 'Content-Type': 'application/json' } });
        }
      })()
    );
    return;
  }

  // API GET requests → Cache then Network
  if (url.includes('/api/') && event.request.method === 'GET') {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache => {
        return fetch(event.request).then(networkResponse => {
          cache.put(event.request, networkResponse.clone());
          return networkResponse;
        }).catch(() => cache.match(event.request));
      })
    );
    return;
  }

  // Static assets → Cache first
  if (event.request.method === 'GET') {
    event.respondWith(
      caches.match(event.request).then(cached => {
        return cached || fetch(event.request).then(resp => {
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, resp.clone()));
          return resp;
        });
      })
    );
  }
});

// Background Sync
self.addEventListener('sync', event => {
  if (Object.keys(syncTagToType).includes(event.tag)) {
    event.waitUntil(syncData(event.tag));
  }
});

const syncTagToType = {
  'sync-products': 'add-product',
  'sync-invoices': 'add-invoice',
  'sync-update-product': 'update-product',
  'sync-delete-product': 'delete-product'
};

async function syncData(tag) {
  const itemType = syncTagToType[tag];
  if (!itemType) return;

  const items = await getItemsByType('sync-outbox', itemType);

  for (const item of items) {
    try {
      const isLocal = String(item.data.id).startsWith('local-');

      // If it's a local-only item, treat update as add, and skip delete
      if (isLocal) {
        if (itemType === 'update-product') {
          itemType = 'add-product'; // Convert update to add for local-only items
        } else if (itemType === 'delete-product') {
          console.log(`[SW] Deleting local-only item ${item.data.id} from outbox without server sync.`);
          await deleteData('sync-outbox', item.id);
          continue; // No need to tell server to delete something it doesn't have
        }
      }

      const apiUrl = `${API_BASE_URL}/${itemType.replace('-', '_')}.php`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.data)
      });

      if (response.ok) {
        // TODO: After syncing 'add-product', update local IndexedDB with server-assigned ID to enable future updates/deletes
        await deleteData('sync-outbox', item.id);
        console.log(`[SW] Synced: ${itemType} (ID ${item.id})`);
      } else {
        console.error(`[SW] Failed to sync ${itemType}`, response.status);
      }
    } catch (err) {
      console.error(`[SW] Sync error for ${itemType}`, err);
    }
  }
}
