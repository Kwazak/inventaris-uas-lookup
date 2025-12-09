/**
 * 📱 SERVICE WORKER - Enhanced with Factory Support
 * ===========================================
 * Offline caching per factory, background sync, push notifications
 * Factory-aware cache management for dual-backend architecture
 */

const CACHE_VERSION = 'v2';
const CACHE_NAME = `factory-inventory-${CACHE_VERSION}`;
const FACTORY1_CACHE = `factory1-api-${CACHE_VERSION}`;
const FACTORY2_CACHE = `factory2-api-${CACHE_VERSION}`;
const OFFLINE_URL = '/offline.html';

// Assets to precache
const PRECACHE_URLS = [
  '/',
  '/offline.html',
  '/index.html',
  '/manifest.json'
];

// Factory API base URLs
const FACTORY1_API = 'http://localhost:5001/api';
const FACTORY2_API = 'http://localhost:5002/api';

// Helper: Determine which factory cache to use
function getFactoryCacheName(url) {
  if (url.includes(':5001') || url.includes('factory1')) {
    return FACTORY1_CACHE;
  } else if (url.includes(':5002') || url.includes('factory2')) {
    return FACTORY2_CACHE;
  }
  return CACHE_NAME;
}

// Helper: Check if request is cacheable
function isCacheableRequest(request) {
  const url = new URL(request.url);
  
  // Don't cache auth endpoints
  if (url.pathname.includes('/auth/')) return false;
  
  // Don't cache POST/PUT/DELETE requests
  if (request.method !== 'GET') return false;
  
  // Cache GET API requests
  return url.pathname.startsWith('/api/');
}

// Install event - precache essential assets
self.addEventListener('install', (event) => {
  console.log('[SW] Install event');
  
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Precaching assets');
      return cache.addAll(PRECACHE_URLS);
    }).then(() => {
      // Force the waiting service worker to become the active service worker
      return self.skipWaiting();
    })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activate event');
  
  const currentCaches = [CACHE_NAME, FACTORY1_CACHE, FACTORY2_CACHE];
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (!currentCaches.includes(cacheName)) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      // Claim clients to start controlling pages immediately
      return self.clients.claim();
    })
  );
});

// Fetch event - Enhanced with factory-aware caching
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip cross-origin requests (except our API servers)
  const isFactory1 = url.origin.includes('5001');
  const isFactory2 = url.origin.includes('5002');
  const isOurApi = isFactory1 || isFactory2;
  
  if (url.origin !== location.origin && !isOurApi) {
    return;
  }
  
  // API requests - Enhanced factory-aware caching
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(factoryAwareNetworkFirst(request));
    return;
  }
  
  // Static assets - Cache First strategy
  if (isStaticAsset(request)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  
  // HTML pages - Network First with offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstWithOfflineFallback(request));
    return;
  }
  
  // Default - Network First
  event.respondWith(networkFirst(request));
});

// Background Sync - for offline form submissions
self.addEventListener('sync', (event) => {
  console.log('[SW] Sync event:', event.tag);
  
  if (event.tag === 'sync-offline-requests') {
    event.waitUntil(syncOfflineRequests());
  }
});

/**
 * Sync queued offline requests
 */
async function syncOfflineRequests() {
  console.log('[SW] Syncing offline requests...');
  
  try {
    // Notify all clients to trigger sync
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'SYNC_OFFLINE_REQUESTS'
      });
    });
    
    return Promise.resolve();
  } catch (error) {
    console.error('[SW] Sync failed:', error);
    return Promise.reject(error);
  }
}

// Push Notifications
self.addEventListener('push', (event) => {
  console.log('[SW] Push received:', event);
  
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'Factory Inventory';
  const options = {
    body: data.body || 'New notification',
    icon: '/logo192.png',
    badge: '/logo192.png',
    vibrate: [200, 100, 200],
    data: data.url || '/',
    actions: [
      { action: 'view', title: 'View' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Notification Click
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification click:', event.action);
  
  event.notification.close();
  
  if (event.action === 'view') {
    event.waitUntil(
      clients.openWindow(event.notification.data)
    );
  }
});

// ============================================
// CACHING STRATEGIES
// ============================================

/**
 * Cache First - Try cache, fallback to network
 * Best for: Static assets (CSS, JS, images)
 */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  
  if (cached) {
    console.log('[SW] Serving from cache:', request.url);
    return cached;
  }
  
  try {
    const response = await fetch(request);
    
    if (response.ok) {
      console.log('[SW] Caching new resource:', request.url);
      cache.put(request, response.clone());
    }
    
    return response;
  } catch (error) {
    console.error('[SW] Fetch failed:', error);
    throw error;
  }
}

/**
 * Network First - Try network, fallback to cache
 * Best for: API requests, dynamic content
 */
async function networkFirst(request) {
  try {
    const response = await fetch(request);
    
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    
    return response;
  } catch (error) {
    console.log('[SW] Network failed, trying cache:', request.url);
    const cached = await caches.match(request);
    
    if (cached) {
      return cached;
    }
    
    throw error;
  }
}

/**
 * Enhanced: Factory-Aware Network First
 * Uses separate caches for Factory 1 and Factory 2 API requests
 * Provides offline fallback with cached data per factory
 */
async function factoryAwareNetworkFirst(request) {
  const url = new URL(request.url);
  const cacheName = getFactoryCacheName(url.href);
  
  console.log('[SW] Factory-aware fetch:', url.pathname, '| Cache:', cacheName);
  
  try {
    const response = await fetch(request);
    
    // Cache successful GET requests
    if (response.ok && isCacheableRequest(request)) {
      const cache = await caches.open(cacheName);
      console.log('[SW] Caching API response:', url.pathname);
      cache.put(request, response.clone());
    }
    
    return response;
  } catch (error) {
    console.log('[SW] Network failed for factory API, trying cache:', url.pathname);
    
    // Try factory-specific cache
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    
    if (cached) {
      console.log('[SW] Serving from factory cache:', url.pathname);
      
      // Add header to indicate offline mode
      const headers = new Headers(cached.headers);
      headers.set('X-Offline-Response', 'true');
      headers.set('X-Factory-Cache', cacheName);
      
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers: headers
      });
    }
    
    // No cache available, throw error
    console.error('[SW] No cache available for:', url.pathname);
    throw error;
  }
}

/**
 * Network First with Offline Fallback
 * Best for: HTML pages
 */
async function networkFirstWithOfflineFallback(request) {
  try {
    const response = await fetch(request);
    
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    
    return response;
  } catch (error) {
    console.log('[SW] Network failed, checking cache:', request.url);
    const cached = await caches.match(request);
    
    if (cached) {
      return cached;
    }
    
    // Return offline page
    const offlinePage = await caches.match(OFFLINE_URL);
    if (offlinePage) {
      return offlinePage;
    }
    
    throw error;
  }
}

/**
 * Stale While Revalidate
 * Serve cached version immediately, update cache in background
 */
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  
  // Fetch in background to update cache
  const fetchPromise = fetch(request).then((response) => {
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  });
  
  // Return cached version immediately if available
  return cached || fetchPromise;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Check if request is for a static asset
 */
function isStaticAsset(request) {
  const url = new URL(request.url);
  const staticExtensions = ['.css', '.js', '.png', '.jpg', '.jpeg', '.svg', '.woff', '.woff2'];
  
  return staticExtensions.some(ext => url.pathname.endsWith(ext));
}

console.log('[SW] Service Worker loaded with factory-aware offline support');
