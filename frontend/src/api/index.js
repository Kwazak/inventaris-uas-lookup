import axios from 'axios';
import { message } from 'antd';
import { storageService } from '../services/storage';

// Create axios instance
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = storageService.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor with retry logic
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const config = error.config;
    
    // Initialize retry counter
    if (!config || !config.__retryCount) {
      config.__retryCount = 0;
    }
    
    // Determine if we should retry
    const shouldRetry = (error) => {
      // Don't retry on auth errors or client errors (except 408 timeout)
      if (error.response?.status === 401 || 
          error.response?.status === 403 ||
          (error.response?.status >= 400 && error.response?.status < 500 && error.response?.status !== 408)) {
        return false;
      }
      
      // Retry on network errors, timeouts, and 5xx errors
      return !error.response || 
             error.code === 'ECONNABORTED' || 
             error.response.status >= 500;
    };
    
    // Retry logic with exponential backoff
    if (shouldRetry(error) && config.__retryCount < 3) {
      config.__retryCount += 1;
      
      // Exponential backoff: 1s, 2s, 4s
      const delay = 1000 * Math.pow(2, config.__retryCount - 1);
      
      console.log(`🔄 Retry attempt ${config.__retryCount}/3 after ${delay}ms...`);
      
      await new Promise(resolve => setTimeout(resolve, delay));
      
      return api(config);
    }
    
    // Handle errors after retries exhausted
    if (error.response) {
      const { status, data } = error.response;
      
      switch (status) {
        case 401:
          message.error('Session expired. Please login again.');
          storageService.clearToken();
          window.location.href = '/login';
          break;
        case 403:
          message.error('You do not have permission to access this resource.');
          break;
        case 404:
          message.error('Resource not found.');
          break;
        case 500:
          message.error('Server error. Please try again later.');
          break;
        default:
          message.error(data?.message || 'An error occurred.');
      }
    } else if (error.request) {
      message.error('Network error. Please check your connection.');
    } else {
      message.error('An error occurred.');
    }
    
    return Promise.reject(error);
  }
);

export default api;
