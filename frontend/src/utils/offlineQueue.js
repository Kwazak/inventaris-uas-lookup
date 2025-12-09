/**
 * Offline Queue Manager using IndexedDB
 * Stores POST/PUT/DELETE requests when offline
 * Syncs automatically when connection is restored
 */

const DB_NAME = 'factory-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'pending-requests';

/**
 * Open IndexedDB connection
 */
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      // Create object store if it doesn't exist
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { 
          keyPath: 'id', 
          autoIncrement: true 
        });
        
        // Create indexes
        store.createIndex('timestamp', 'timestamp', { unique: false });
        store.createIndex('factoryId', 'factoryId', { unique: false });
        store.createIndex('status', 'status', { unique: false });
        
        console.log('📦 IndexedDB: Object store created');
      }
    };
  });
}

/**
 * Add request to offline queue
 */
export async function addToQueue(request) {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    const queueItem = {
      url: request.url,
      method: request.method,
      headers: request.headers,
      body: request.body,
      factoryId: request.factoryId,
      timestamp: Date.now(),
      status: 'pending',
      retries: 0
    };
    
    const result = await new Promise((resolve, reject) => {
      const req = store.add(queueItem);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    
    console.log('📝 Offline queue: Request added', queueItem.method, queueItem.url);
    return result;
  } catch (error) {
    console.error('❌ Failed to add to offline queue:', error);
    throw error;
  }
}

/**
 * Get all pending requests from queue
 */
export async function getPendingRequests() {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('status');
    
    return new Promise((resolve, reject) => {
      const req = index.getAll('pending');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch (error) {
    console.error('❌ Failed to get pending requests:', error);
    return [];
  }
}

/**
 * Update request status in queue
 */
export async function updateRequestStatus(id, status, error = null) {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    const request = await new Promise((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    
    if (request) {
      request.status = status;
      request.lastAttempt = Date.now();
      if (error) request.error = error;
      if (status === 'retrying') request.retries += 1;
      
      await new Promise((resolve, reject) => {
        const req = store.put(request);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      
      console.log(`📝 Offline queue: Request ${id} status updated to ${status}`);
    }
  } catch (error) {
    console.error('❌ Failed to update request status:', error);
  }
}

/**
 * Remove request from queue
 */
export async function removeFromQueue(id) {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    await new Promise((resolve, reject) => {
      const req = store.delete(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    
    console.log('🗑️ Offline queue: Request removed', id);
  } catch (error) {
    console.error('❌ Failed to remove from queue:', error);
  }
}

/**
 * Clear all completed/failed requests
 */
export async function clearCompleted() {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('status');
    
    const completed = await new Promise((resolve, reject) => {
      const req = index.getAll('completed');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    
    const failed = await new Promise((resolve, reject) => {
      const req = index.getAll('failed');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    
    const toDelete = [...completed, ...failed];
    
    for (const item of toDelete) {
      await store.delete(item.id);
    }
    
    console.log(`🗑️ Offline queue: Cleared ${toDelete.length} completed/failed requests`);
    return toDelete.length;
  } catch (error) {
    console.error('❌ Failed to clear completed requests:', error);
    return 0;
  }
}

/**
 * Get queue statistics
 */
export async function getQueueStats() {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    
    const all = await new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    
    const stats = {
      total: all.length,
      pending: all.filter(r => r.status === 'pending').length,
      syncing: all.filter(r => r.status === 'syncing').length,
      completed: all.filter(r => r.status === 'completed').length,
      failed: all.filter(r => r.status === 'failed').length
    };
    
    return stats;
  } catch (error) {
    console.error('❌ Failed to get queue stats:', error);
    return { total: 0, pending: 0, syncing: 0, completed: 0, failed: 0 };
  }
}

/**
 * Sync all pending requests
 */
export async function syncPendingRequests() {
  const pending = await getPendingRequests();
  
  if (pending.length === 0) {
    console.log('✅ No pending requests to sync');
    return { success: 0, failed: 0 };
  }
  
  console.log(`🔄 Syncing ${pending.length} pending requests...`);
  
  let successCount = 0;
  let failedCount = 0;
  
  for (const request of pending) {
    try {
      await updateRequestStatus(request.id, 'syncing');
      
      // Reconstruct fetch request
      const response = await fetch(request.url, {
        method: request.method,
        headers: request.headers,
        body: request.body
      });
      
      if (response.ok) {
        await updateRequestStatus(request.id, 'completed');
        await removeFromQueue(request.id);
        successCount++;
        console.log(`✅ Synced: ${request.method} ${request.url}`);
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.error(`❌ Failed to sync request ${request.id}:`, error);
      
      // Retry logic: max 3 retries
      if (request.retries < 3) {
        await updateRequestStatus(request.id, 'pending', error.message);
      } else {
        await updateRequestStatus(request.id, 'failed', error.message);
        failedCount++;
      }
    }
  }
  
  console.log(`🔄 Sync complete: ${successCount} success, ${failedCount} failed`);
  return { success: successCount, failed: failedCount };
}
