# 📴 Offline Mode Documentation

## Overview
Factory Inventory System now supports **offline mode** with automatic data synchronization when connection is restored.

## How It Works

### 1. **Automatic Detection**
- System automatically detects when you go offline
- Offline indicator appears in the header (red badge with pulse animation)
- "You are offline. Some features may be limited." message shows

### 2. **Read Operations (GET)**
- Cached data is served from IndexedDB/Cache Storage
- Data is factory-aware (Factory 1 and Factory 2 have separate caches)
- "Showing cached data (Offline Mode)" message appears when using cached data

### 3. **Write Operations (POST/PUT/DELETE)**
- Requests are automatically queued in IndexedDB
- "Request Queued - Will sync when online" notification appears
- Queue counter badge shows number of pending requests

### 4. **Auto-Sync on Reconnection**
- System automatically detects when connection is restored
- "Connection restored! You are back online." message appears
- Queued requests are automatically synced
- "Syncing X pending request(s)..." notification shows progress
- "Sync Complete - Successfully synced X request(s)" on success

## Features

### ✅ Supported Operations
- ✓ View materials, products, BOM (from cache)
- ✓ View purchase orders, work orders (from cache)
- ✓ View QC inspections and standards (from cache)
- ✓ Create/update records (queued for sync)
- ✓ Delete records (queued for sync)
- ✓ Factory switching (with separate caches)

### ⚠️ Limitations
- Authentication requires internet connection
- Real-time data may be outdated while offline
- Large file uploads not recommended offline
- Inter-factory transfers require online connection for immediate processing

## Visual Indicators

### Header Status Badge
- 🟢 **Green "Online"** - Connected, all features available
- 🔴 **Red "Offline Mode"** - No connection, using cached data
- 🟠 **Orange "Syncing..."** - Online but syncing queued requests

### Queue Counter
- Badge shows number of pending requests
- Updates in real-time as requests are queued/synced

## Technical Details

### Storage
- **Service Worker Cache**: Static assets and API responses (per factory)
- **IndexedDB**: Offline request queue with retry logic
- **Cache Strategy**: Network-first with cache fallback

### Sync Logic
- Max 3 retry attempts per request
- Exponential backoff on failures
- Failed requests marked for manual review
- Auto-cleanup of completed requests

### Cache Management
- Factory 1 API: `factory1-api-v2`
- Factory 2 API: `factory2-api-v2`
- Static Assets: `factory-inventory-v2`
- Auto-cleanup of old cache versions

## Developer Tools

### Check Cache Status
Open browser console and run:
```javascript
// Get queue statistics
import { getQueueStats } from './utils/offlineQueue';
const stats = await getQueueStats();
console.log(stats);

// Clear all caches
import { clearAllCaches } from './serviceWorkerRegistration';
await clearAllCaches();

// Get cache status
import { getCacheStatus } from './serviceWorkerRegistration';
const status = await getCacheStatus();
console.log(status);
```

### Simulate Offline Mode
1. Open Chrome DevTools (F12)
2. Go to Network tab
3. Check "Offline" checkbox
4. Try creating/updating records
5. Uncheck "Offline" to test sync

## Best Practices

### For Users
1. ✅ Work normally - system handles offline/online automatically
2. ✅ Check queue badge before closing browser
3. ✅ Stay online until all requests are synced
4. ⚠️ Don't force quit during sync process

### For Developers
1. Test offline scenarios thoroughly
2. Monitor queue stats in production
3. Implement manual retry for failed requests
4. Clear old caches periodically

## Troubleshooting

### Requests Not Syncing?
- Check network connection
- Look for failed requests in queue
- Clear cache and reload app
- Check browser console for errors

### Cache Taking Too Much Space?
- Run `clearCompleted()` to remove old requests
- Clear browser cache manually
- Reduce cache expiry time

### Sync Failures?
- Check API server status
- Verify authentication token
- Review request payload in queue
- Retry manually or wait for auto-retry

## Future Enhancements
- [ ] Manual sync trigger button
- [ ] Queue management UI
- [ ] Conflict resolution for concurrent edits
- [ ] Selective cache clearing per factory
- [ ] Background sync for large operations
