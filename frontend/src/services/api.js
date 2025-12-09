import axios from 'axios';
import { message, notification } from 'antd';
import { storageService } from './storage';
import { addToQueue } from '../utils/offlineQueue';

console.log('=== INITIALIZING API SERVICE ===');

// Get factory ID from storage or default to 1
const getFactoryId = () => {
  const factoryId = storageService.getItem('selectedFactoryId') || '1';
  return parseInt(factoryId);
};

// Get base URL based on factory
const getBaseURL = () => {
  const factoryId = getFactoryId();
  const baseUrls = {
    1: process.env.REACT_APP_FACTORY1_API_URL || 'http://localhost:5001/api',
    2: process.env.REACT_APP_FACTORY2_API_URL || 'http://localhost:5002/api'
  };
  return baseUrls[factoryId] || baseUrls[1];
};

console.log('Factory ID:', getFactoryId());
console.log('Base URL:', getBaseURL());

// Create axios instance
const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

console.log('✓ Axios instance created');

// Flag to prevent multiple refresh attempts
let isRefreshing = false;
let failedQueue = [];

// Retry configuration
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Retry logic with exponential backoff
const shouldRetry = (error, retryCount) => {
  if (retryCount >= MAX_RETRIES) return false;
  
  // Retry on network errors or 5xx server errors
  if (!error.response) return true; // Network error
  if (error.response.status >= 500 && error.response.status < 600) return true;
  
  return false;
};

const delay = (ms, retryCount) => {
  // Exponential backoff: 1s, 2s, 4s
  const delayTime = ms * Math.pow(2, retryCount);
  return new Promise(resolve => setTimeout(resolve, delayTime));
};

// Request interceptor to add auth token and retry count
api.interceptors.request.use(
  (config) => {
    console.log(`=== API REQUEST: ${config.method?.toUpperCase()} ${config.url} ===`);
    
    // Update baseURL dynamically based on current factory
    const currentBaseURL = getBaseURL();
    config.baseURL = currentBaseURL;
    
    console.log('Request config:', {
      method: config.method,
      url: config.url,
      baseURL: config.baseURL,
      params: config.params,
      data: config.data
    });
    
    // Initialize retry count
    config.retryCount = config.retryCount || 0;
    
    const token = storageService.getToken();
    if (token) {
      console.log('✓ Auth token attached');
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      console.log('⚠ No auth token found');
    }
    return config;
  },
  (error) => {
    console.error('=== REQUEST INTERCEPTOR ERROR ===');
    console.error('Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh and common errors
api.interceptors.response.use(
  (response) => {
    console.log(`=== API RESPONSE SUCCESS: ${response.config.method?.toUpperCase()} ${response.config.url} ===`);
    console.log('Status:', response.status);
    
    // Check if response is from offline cache
    if (response.headers && response.headers['x-offline-response'] === 'true') {
      console.log('📦 Served from offline cache:', response.headers['x-factory-cache']);
      message.info('Showing cached data (Offline Mode)', 2);
    }
    
    console.log('Data:', response.data);
    return response.data;
  },
  async (error) => {
    console.error('=== API RESPONSE ERROR ===');
    const originalRequest = error.config;
    
    if (error.response) {
      const { status, data } = error.response;
      console.error('Error Status:', status);
      console.error('Error Data:', data);
      if (data.errors && data.errors.length > 0) {
        console.error('Validation Errors:', data.errors);
      }
      console.error('Request URL:', originalRequest?.url);
      console.error('Request Method:', originalRequest?.method);
      
      // Handle 401 errors - try to refresh token
      if (status === 401 && !originalRequest._retry) {
        console.log('=== 401 UNAUTHORIZED ===');
        console.log('Request URL:', originalRequest.url);
        console.log('Request Method:', originalRequest.method);
        console.log('isRefreshing:', isRefreshing);
        
        if (isRefreshing) {
          // Queue request while refresh is in progress
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then(token => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return api(originalRequest);
            })
            .catch(err => {
              return Promise.reject(err);
            });
        }

        originalRequest._retry = true;
        isRefreshing = true;

        const refreshToken = storageService.getRefreshToken();
        
        if (!refreshToken) {
          // No refresh token available, redirect to login
          console.warn('⚠ No refresh token available, redirecting to login');
          storageService.clear();
          window.location.href = '/login';
          message.error('Session expired. Please login again.');
          return Promise.reject(error);
        }

        try {
          console.log('=== ATTEMPTING TOKEN REFRESH ===');
          // Attempt to refresh the token using factory-aware URL
          const refreshUrl = `${getBaseURL()}/auth/refresh`;
          console.log('Refresh URL:', refreshUrl);
          
          const response = await axios.post(refreshUrl, { refreshToken });

          if (response.data.success) {
            console.log('✓ Token refresh successful');
            const { token, refreshToken: newRefreshToken } = response.data.data;
            
            // Update stored tokens
            storageService.setToken(token);
            storageService.setRefreshToken(newRefreshToken);
            
            // Update default header
            api.defaults.headers.common.Authorization = `Bearer ${token}`;
            originalRequest.headers.Authorization = `Bearer ${token}`;
            
            // Process queued requests
            processQueue(null, token);
            console.log(`✓ Retrying original request: ${originalRequest.url}`);
            
            // Retry the original request
            return api(originalRequest);
          }
        } catch (refreshError) {
          console.error('=== TOKEN REFRESH FAILED ===');
          console.error('Refresh Error:', refreshError);
          console.error('Refresh Error Status:', refreshError.response?.status);
          console.error('Refresh Error Message:', refreshError.response?.data?.message);
          
          // Process queued requests
          processQueue(refreshError, null);
          
          // Only auto-logout if refresh endpoint exists and explicitly fails
          // Don't logout on network errors or 404 (endpoint not implemented)
          const shouldLogout = refreshError.response && 
                               refreshError.response.status !== 404 && 
                               refreshError.response.status !== 501;
          
          if (shouldLogout) {
            console.warn('⚠️ Logging out due to token refresh failure');
            storageService.clear();
            window.location.href = '/login';
            message.error('Session expired. Please login again.');
          } else {
            console.warn('⚠️ Token refresh endpoint not available, keeping current session');
            // Don't logout, just reject the request
          }
          
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      } else if (status === 403) {
        console.warn('⚠ 403 Forbidden - Permission denied');
        message.error('You do not have permission to perform this action.');
      } else if (status === 404) {
        console.warn('⚠ 404 Not Found');
        // Check if this might be a factory-specific feature
        const currentFactory = getFactoryId();
        const factoryName = currentFactory === 1 ? 'Factory 1 (Manufacturing Hub)' : 'Factory 2 (Retail Hub)';
        
        if (originalRequest.url?.includes('sales-orders') || originalRequest.url?.includes('customers')) {
          if (currentFactory === 1) {
            message.error(`Sales features are not available in ${factoryName}. Please switch to Factory 2.`);
          } else {
            message.error(data.message || 'Resource not found');
          }
        } else {
          message.error(data.message || 'Resource not found');
        }
      } else if (status >= 500) {
        console.error('❌ Server error:', status);
        
        // Check if we should retry
        if (shouldRetry(error, originalRequest.retryCount)) {
          originalRequest.retryCount += 1;
          console.log(`⏳ Retrying request (${originalRequest.retryCount}/${MAX_RETRIES})...`);
          
          return delay(RETRY_DELAY, originalRequest.retryCount - 1)
            .then(() => api(originalRequest));
        }
        
        message.error('Server error. Please try again later.');
      } else if (status === 401 && originalRequest._retry) {
        console.warn('⚠ Token refresh failed, logging out');
        // Token refresh already failed, logout
        storageService.clear();
        window.location.href = '/login';
        message.error('Session expired. Please login again.');
      } else {
        console.error('❌ API Error:', data.message || 'Unknown error');
        message.error(data.message || 'An error occurred');
      }
    } else if (error.request) {
      console.error('=== NETWORK ERROR ===');
      console.error('Request made but no response received');
      console.error('Request:', error.request);
      
      // Check if user is offline and request is a write operation
      const isWriteOperation = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(originalRequest.method?.toUpperCase());
      const isOffline = !navigator.onLine;
      
      if (isOffline && isWriteOperation) {
        console.log('📴 Offline mode detected, queueing write operation...');
        
        // Queue request for later sync
        addToQueue({
          url: originalRequest.baseURL + originalRequest.url,
          method: originalRequest.method,
          headers: originalRequest.headers,
          body: originalRequest.data,
          factoryId: getFactoryId()
        }).then(() => {
          notification.info({
            message: 'Request Queued',
            description: 'You are offline. This request will be synced when connection is restored.',
            duration: 5,
            placement: 'topRight'
          });
        }).catch(err => {
          console.error('Failed to queue request:', err);
        });
        
        return Promise.reject(new Error('Offline - Request queued for sync'));
      }
      
      // Check if we should retry network errors
      if (shouldRetry(error, originalRequest.retryCount)) {
        originalRequest.retryCount += 1;
        console.log(`⏳ Retrying request after network error (${originalRequest.retryCount}/${MAX_RETRIES})...`);
        
        return delay(RETRY_DELAY, originalRequest.retryCount - 1)
          .then(() => api(originalRequest));
      }
      
      message.error('Network error. Please check your connection.');
    } else {
      console.error('=== REQUEST SETUP ERROR ===');
      console.error('Error:', error.message);
      message.error('An error occurred. Please try again.');
    }
    
    return Promise.reject(error);
  }
);

// Factory switching functions
export const switchFactory = (factoryId) => {
  console.log('=== API SWITCH FACTORY ===');
  console.log('factoryId parameter:', factoryId, 'type:', typeof factoryId);
  
  // Handle null factory (all factories view)
  if (factoryId === null || factoryId === undefined) {
    console.log('Factory ID is null/undefined, defaulting to Factory 1');
    // For super admin viewing all factories, default to Factory 1 for API calls
    factoryId = 1;
  }
  
  storageService.setItem('selectedFactoryId', factoryId.toString());
  const newBaseURL = getBaseURL();
  api.defaults.baseURL = newBaseURL;
  console.log(`✓ Switched to Factory ${factoryId} - ${newBaseURL}`);
  message.success(`Switched to Factory ${factoryId}`);
  return factoryId;
};

export const getCurrentFactory = () => {
  return getFactoryId();
};
// Cache factory info per-factory to prevent returning wrong factory data
const factoryInfoCache = {}; // keyed by factoryId
const factoryInfoCacheTime = {}; // keyed by factoryId
const FACTORY_INFO_CACHE_DURATION = 60000; // Cache for 1 minute

export const getFactoryInfo = async () => {
  const factoryId = getFactoryId();
  const now = Date.now();
  
  // Return cached data for this factory if available and not expired
  if (factoryInfoCache[factoryId] && (now - (factoryInfoCacheTime[factoryId] || 0)) < FACTORY_INFO_CACHE_DURATION) {
    return factoryInfoCache[factoryId];
  }
  
  try {
    // Fetch factory info from backend with cache busting to avoid 304
    // Add timestamp to force fresh request and bypass browser/axios cache
    const response = await api.get('/factory/info?_=' + now);
    
    // Handle 304 Not Modified - axios may not return data for 304
    if (response.status === 304) {
      if (factoryInfoCache[factoryId]) {
        console.log('✓ Factory info from cache (304 Not Modified) for factory', factoryId);
        return factoryInfoCache[factoryId];
      }
      // If 304 but no cache, this shouldn't happen but return fallback
      console.warn('⚠ Got 304 but no cache available for factory', factoryId);
    }
    
    // Handle normal 200 response
    // Response interceptor already unwraps response.data, so we check both structures
    const factoryData = response?.data || response;
    
    if (factoryData?.id && factoryData?.name) {
      console.log('✓ Factory info fetched from backend:', factoryData);
      factoryInfoCache[factoryId] = factoryData;
      factoryInfoCacheTime[factoryId] = now;
      return factoryData;
    }
    
    // If we have cached data, use it for any unexpected response
    if (factoryInfoCache) {
      console.warn('⚠ Unexpected response format, using cached data. Response:', response);
      return factoryInfoCache;
    }
    
    // Fallback if response format is unexpected and no cache
    console.warn('⚠ Unexpected factory info response, using fallback. Response:', response);
    throw new Error('Invalid response format');
    
  } catch (error) {
    // If we have cached data for this factory, use it on error
    if (factoryInfoCache[factoryId]) {
      console.warn('⚠ Error fetching factory info, using cached data for factory', factoryId, error.message);
      return factoryInfoCache[factoryId];
    }
    
    console.error('❌ Failed to fetch factory info from backend, using fallback:', error.message);
    
    // Fallback to hardcoded data if backend is unavailable
    const factories = {
      1: {
        id: 1,
        name: 'Factory 1',
        description: 'Manufacturing Hub',
        features: ['materials', 'products', 'bom', 'suppliers', 'purchase-orders', 'work-orders', 'qc', 'stock'],
        capabilities: {
          can_manufacture: true,
          can_sell: false,
          can_transfer: true,
          can_receive: true
        },
        config: {
          factory_type: 'manufacturing',
          api_version: '2.0.0'
        }
      },
      2: {
        id: 2,
        name: 'Factory 2',
        description: 'Retail Hub',
        features: ['materials', 'products', 'bom', 'suppliers', 'purchase-orders', 'work-orders', 'qc', 'stock', 'sales-orders', 'customers', 'pos'],
        capabilities: {
          can_manufacture: true,
          can_sell: true,
          can_transfer: true,
          can_receive: true
        },
        config: {
          factory_type: 'retail',
          api_version: '2.0.0',
          supports_pos: true,
          supports_manufacturing: true
        }
      }
    };
    return factories[factoryId] || factories[1];
  }
};

export const hasFeature = async (feature) => {
  try {
    const factory = await getFactoryInfo();
    const factoryId = getFactoryId();
    const hasIt = factory.features.includes(feature);
    console.log(`🔍 hasFeature check: Factory ${factoryId}, Feature: ${feature}, Result: ${hasIt}`);
    console.log(`📋 Available features for Factory ${factoryId}:`, factory.features);
    return hasIt;
  } catch (error) {
    console.error(`❌ Error checking feature ${feature}:`, error);
    return false; // Default to false on error to hide features
  }
};

export default api;