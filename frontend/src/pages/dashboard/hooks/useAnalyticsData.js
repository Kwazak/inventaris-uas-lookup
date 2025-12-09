import { useState, useEffect, useCallback } from 'react';
import { message } from 'antd';
import api from '../../../services/api';

export const useAnalyticsData = (selectedFactory) => {
  const [sankeyData, setSankeyData] = useState(null);
  const [sunburstData, setSunburstData] = useState([]);
  const [defectTrendData, setDefectTrendData] = useState([]);
  const [loading, setLoading] = useState({
    sankey: false,
    sunburst: false,
    defectTrend: false
  });

  const fetchSankeyData = useCallback(async (period = '30') => {
    setLoading(prev => ({ ...prev, sankey: true }));
    // Ensure we can restore the previous baseURL even if request fails
    const originalBaseURL = api.defaults.baseURL;
    try {
      // Direct connection to backend ports (5001 for F1, 5002 for F2)
      const baseURL = selectedFactory === 1 
        ? 'http://localhost:5001/api'
        : 'http://localhost:5002/api';
      
      api.defaults.baseURL = baseURL;

      const response = await api.get('/analytics/sankey', {
        params: { period }
      });
      
      // API returns: { success, data: { sankey, summary, period } }
      // interceptor returns response.data, so we get { success, data }
      const payload = response?.data?.data || response?.data || response;
      const normalized = payload?.data || payload; // unwrap one more level if still nested

      if (normalized) {
        // Normalize to object that has summary & sankey
        setSankeyData(normalized);
      } else {
        setSankeyData(null);
      }
    } catch (error) {
      console.error('Error fetching sankey data:', error);
      message.error('Failed to load flow analysis data');
      setSankeyData(null);
    } finally {
      api.defaults.baseURL = originalBaseURL;
      setLoading(prev => ({ ...prev, sankey: false }));
    }
  }, [selectedFactory]);

  const fetchSunburstData = useCallback(async () => {
    setLoading(prev => ({ ...prev, sunburst: true }));
    try {
      // Direct connection to backend ports (5001 for F1, 5002 for F2)
      const baseURL = selectedFactory === 1 
        ? 'http://localhost:5001/api'
        : 'http://localhost:5002/api';
      
      const originalBaseURL = api.defaults.baseURL;
      api.defaults.baseURL = baseURL;

      const response = await api.get('/analytics/sunburst');
      
      if (response?.data) {
        setSunburstData(response.data);
      }

      api.defaults.baseURL = originalBaseURL;
    } catch (error) {
      console.error('Error fetching sunburst data:', error);
      message.error('Failed to load category distribution data');
    } finally {
      setLoading(prev => ({ ...prev, sunburst: false }));
    }
  }, [selectedFactory]);

  const fetchDefectTrendData = useCallback(async (itemType = 'all', period = '30') => {
    setLoading(prev => ({ ...prev, defectTrend: true }));
    try {
      // Direct connection to backend ports (5001 for F1, 5002 for F2)
      const baseURL = selectedFactory === 1 
        ? 'http://localhost:5001/api'
        : 'http://localhost:5002/api';
      
      const originalBaseURL = api.defaults.baseURL;
      api.defaults.baseURL = baseURL;

      const response = await api.get('/analytics/defect-trend', {
        params: { item_type: itemType, period }
      });
      
      if (response?.data) {
        setDefectTrendData(response.data);
      }

      api.defaults.baseURL = originalBaseURL;
    } catch (error) {
      console.error('Error fetching defect trend data:', error);
      message.error('Failed to load defect trend data');
    } finally {
      setLoading(prev => ({ ...prev, defectTrend: false }));
    }
  }, [selectedFactory]);

  useEffect(() => {
    fetchSankeyData();
    fetchSunburstData();
    fetchDefectTrendData();
  }, [fetchSankeyData, fetchSunburstData, fetchDefectTrendData]);

  return {
    sankeyData,
    sunburstData,
    defectTrendData,
    loading,
    refetch: {
      sankey: fetchSankeyData,
      sunburst: fetchSunburstData,
      defectTrend: fetchDefectTrendData
    }
  };
};
