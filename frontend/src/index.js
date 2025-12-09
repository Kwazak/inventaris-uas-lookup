import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import { ErrorBoundary } from 'react-error-boundary';
import idID from 'antd/locale/id_ID';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import ErrorFallback from './components/common/ErrorFallback';
// Service worker registration is disabled for development
// import * as serviceWorkerRegistration from './serviceWorkerRegistration';
import './index.css';

console.log('=== FRONTEND APPLICATION STARTING ===');
console.log('React version:', React.version);
console.log('Environment:', process.env.NODE_ENV);
console.log('API URL:', process.env.REACT_APP_API_URL || 'http://localhost:5000/api');
console.log('Build Time:', process.env.REACT_APP_BUILD_TIME || 'Not set');
console.log('Timestamp:', new Date().toISOString());

// Check for old cached version
const lastBuildTime = localStorage.getItem('lastBuildTime');
const currentBuildTime = process.env.REACT_APP_BUILD_TIME;

if (lastBuildTime && currentBuildTime && lastBuildTime !== currentBuildTime) {
  console.warn('⚠️ NEW VERSION DETECTED! Old cache may cause issues.');
  console.warn('⚠️ If you see old features, press Ctrl+Shift+R to hard refresh');
  localStorage.setItem('lastBuildTime', currentBuildTime);
  
  // Show warning banner
  if (process.env.NODE_ENV === 'development') {
    setTimeout(() => {
      const banner = document.createElement('div');
      banner.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#ff4d4f;color:white;padding:10px;text-align:center;z-index:9999;font-weight:bold;';
      banner.innerHTML = '⚠️ NEW VERSION DETECTED - Press Ctrl+Shift+R to refresh ⚠️';
      document.body.appendChild(banner);
      setTimeout(() => banner.remove(), 10000);
    }, 1000);
  }
} else if (currentBuildTime) {
  localStorage.setItem('lastBuildTime', currentBuildTime);
}

const root = ReactDOM.createRoot(document.getElementById('root'));
console.log('✓ React root created');

root.render(
  <React.StrictMode>
    <ErrorBoundary
      FallbackComponent={ErrorFallback}
      onReset={() => {
        console.log('=== ERROR BOUNDARY RESET ===');
        window.location.href = '/';
      }}
      onError={(error, errorInfo) => {
        // Log error to monitoring service (e.g., Sentry)
        console.error('=== APPLICATION ERROR CAUGHT BY BOUNDARY ===');
        console.error('Error:', error);
        console.error('Error Message:', error.message);
        console.error('Error Stack:', error.stack);
        console.error('Component Stack:', errorInfo.componentStack);
        console.error('Timestamp:', new Date().toISOString());
      }}
    >
      <BrowserRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true
        }}
      >
        <ConfigProvider
          locale={idID}
          theme={{
            token: {
              colorPrimary: '#1890ff',
              borderRadius: 6,
            },
          }}
        >
          <AuthProvider>
            <App />
          </AuthProvider>
        </ConfigProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);

console.log('✓ Application rendered');

// Register service worker for offline support
// DISABLED FOR DEVELOPMENT - Uncomment for production
/*
serviceWorkerRegistration.register({
  onSuccess: () => {
    console.log('✅ App is cached for offline use');
  },
  onUpdate: (registration) => {
    console.log('🔄 New version available');
  }
});
*/

// Unregister existing service worker if any
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(registration => {
    registration.unregister().then(() => {
      console.log('🗑️ Service worker unregistered for development');
    });
  }).catch(err => {
    console.log('No service worker to unregister');
  });
}

console.log('=== FRONTEND APPLICATION STARTED ===');