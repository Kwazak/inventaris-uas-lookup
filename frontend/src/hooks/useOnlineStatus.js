import { useState, useEffect } from 'react';
import { notification } from 'antd';
import { syncPendingRequests, getQueueStats } from '../utils/offlineQueue';

/**
 * Custom hook to detect online/offline status
 * Monitors navigator.onLine and network events
 * Auto-syncs queued requests when connection restored
 */
export const useOnlineStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [wasOffline, setWasOffline] = useState(false);
  const [queueStats, setQueueStats] = useState({ total: 0, pending: 0 });

  useEffect(() => {
    const handleOnline = async () => {
      console.log('📡 Network: ONLINE');
      setIsOnline(true);
      
      // Track if we were offline (to show reconnection message)
      if (!isOnline) {
        setWasOffline(true);
        setTimeout(() => setWasOffline(false), 3000);
        
        // Check if there are pending requests to sync
        const stats = await getQueueStats();
        
        if (stats.pending > 0) {
          notification.info({
            message: 'Syncing Offline Changes',
            description: `Syncing ${stats.pending} pending request(s)...`,
            duration: 3,
            placement: 'topRight'
          });
          
          // Sync pending requests
          const result = await syncPendingRequests();
          
          if (result.success > 0) {
            notification.success({
              message: 'Sync Complete',
              description: `Successfully synced ${result.success} request(s).`,
              duration: 4,
              placement: 'topRight'
            });
          }
          
          if (result.failed > 0) {
            notification.warning({
              message: 'Sync Incomplete',
              description: `${result.failed} request(s) failed to sync. They will be retried later.`,
              duration: 5,
              placement: 'topRight'
            });
          }
          
          // Update stats
          updateQueueStats();
        }
      }
    };

    const handleOffline = () => {
      console.log('📡 Network: OFFLINE');
      setIsOnline(false);
    };
    
    const updateQueueStats = async () => {
      const stats = await getQueueStats();
      setQueueStats(stats);
    };

    // Listen to online/offline events
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check
    setIsOnline(navigator.onLine);
    updateQueueStats();
    
    // Periodic stats update
    const interval = setInterval(updateQueueStats, 10000); // Every 10 seconds

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [isOnline]);

  return { isOnline, wasOffline, queueStats };
};

export default useOnlineStatus;
