import { useState, useCallback } from 'react';
import { message } from 'antd';
import api from '../../../services/api';

// selectedFactory parameter kept for backwards compatibility but not used
// api.js handles dynamic baseURL based on selectedFactoryId in storage
export const useTraceability = () => {
  const [traceabilityData, setTraceabilityData] = useState(null);
  const [batchSearchValue, setBatchSearchValue] = useState('');
  const [loadingTraceability, setLoadingTraceability] = useState(false);

  const searchBatches = useCallback(async (searchTerm) => {
    if (!searchTerm || !searchTerm.trim()) {
      message.warning('Please enter a batch number');
      return [];
    }

    try {
      // api.js already handles dynamic baseURL based on selectedFactoryId in storage
      const response = await api.get('/analytics/batches/search', {
        params: { q: searchTerm.trim() }
      });

      // api interceptor returns response.data already
      if (response && Array.isArray(response.data)) {
        return response.data;
      } else if (Array.isArray(response)) {
        return response;
      }
      return [];
    } catch (error) {
      console.error('Error searching batches:', error);
      message.error('Failed to search batches');
      return [];
    }
  }, []);

  const fetchTraceabilityTree = useCallback(async (batchId) => {
    setLoadingTraceability(true);
    try {
      // api.js already handles dynamic baseURL based on selectedFactoryId in storage
      // Add cache-busting timestamp to prevent stale 404 responses
      // Use batch_id parameter since frontend passes the batch ID, not batch_number
      const response = await api.get('/analytics/traceability', {
        params: { 
          batch_id: batchId,
          _t: Date.now()  // Cache buster
        }
      });

      // Backend returns { success: true, data: { tree, root_batch_id, direction } }
      // api interceptor may return response.data already, so we need to handle both cases
      let treeData = null;
      
      if (response?.data?.tree) {
        treeData = response.data.tree;
      } else if (response?.tree) {
        treeData = response.tree;
      } else if (response?.data && !response.data.tree) {
        // Maybe data IS the tree directly
        treeData = response.data;
      } else if (response && typeof response === 'object' && response.batch_number) {
        // Response is already the tree object
        treeData = response;
      }
      
      if (treeData) {
        setTraceabilityData(treeData);
        return treeData;
      }
      
      console.warn('Unexpected traceability response format:', response);
      return null;
    } catch (error) {
      console.error('Error fetching traceability data:', error);
      message.error('Failed to load traceability data');
      return null;
    } finally {
      setLoadingTraceability(false);
    }
  }, []);

  const resetTraceability = useCallback(() => {
    setTraceabilityData(null);
    setBatchSearchValue('');
  }, []);

  return {
    traceabilityData,
    batchSearchValue,
    loadingTraceability,
    setBatchSearchValue,
    searchBatches,
    fetchTraceabilityTree,
    resetTraceability
  };
};
