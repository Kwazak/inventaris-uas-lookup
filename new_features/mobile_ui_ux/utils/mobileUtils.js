/**
 * 🔧 MOBILE UTILITY HOOKS & HELPERS
 * ===========================================
 * Custom hooks dan helper functions untuk mobile optimization
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { BREAKPOINTS, PERFORMANCE, GESTURES } from '../config/mobileConfig';

// ============================================
// 1. RESPONSIVE HOOKS
// ============================================

/**
 * Hook to detect current breakpoint
 * @returns {Object} { isMobile, isTablet, isDesktop, width, height }
 */
export const useResponsive = () => {
  const [viewport, setViewport] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
    isMobile: window.innerWidth < BREAKPOINTS.md,
    isTablet: window.innerWidth >= BREAKPOINTS.md && window.innerWidth < BREAKPOINTS.lg,
    isDesktop: window.innerWidth >= BREAKPOINTS.lg,
    isPortrait: window.innerHeight > window.innerWidth,
    isLandscape: window.innerWidth > window.innerHeight
  });

  useEffect(() => {
    let timeoutId;
    
    const handleResize = () => {
      // Debounce resize event untuk performance
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        setViewport({
          width,
          height,
          isMobile: width < BREAKPOINTS.md,
          isTablet: width >= BREAKPOINTS.md && width < BREAKPOINTS.lg,
          isDesktop: width >= BREAKPOINTS.lg,
          isPortrait: height > width,
          isLandscape: width > height
        });
      }, PERFORMANCE.debounce.resize);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return viewport;
};

/**
 * Hook untuk detect touch device
 */
export const useTouchDevice = () => {
  const [isTouch, setIsTouch] = useState(
    'ontouchstart' in window || navigator.maxTouchPoints > 0
  );

  useEffect(() => {
    const detectTouch = () => {
      setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
    };
    
    window.addEventListener('touchstart', detectTouch, { once: true });
    return () => window.removeEventListener('touchstart', detectTouch);
  }, []);

  return isTouch;
};

// ============================================
// 2. PERFORMANCE HOOKS
// ============================================

/**
 * Debounce hook untuk optimize input handlers
 * @param {*} value - Value to debounce
 * @param {number} delay - Delay in ms
 */
export const useDebounce = (value, delay = PERFORMANCE.debounce.input) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(timeoutId);
  }, [value, delay]);

  return debouncedValue;
};

/**
 * Throttle hook untuk optimize scroll/resize handlers
 * @param {Function} callback - Function to throttle
 * @param {number} delay - Delay in ms
 */
export const useThrottle = (callback, delay = PERFORMANCE.debounce.scroll) => {
  const lastRun = useRef(Date.now());

  return useCallback((...args) => {
    const now = Date.now();
    
    if (now - lastRun.current >= delay) {
      callback(...args);
      lastRun.current = now;
    }
  }, [callback, delay]);
};

/**
 * Intersection Observer hook untuk lazy loading
 * @param {Object} options - IntersectionObserver options
 */
export const useIntersectionObserver = (options = {}) => {
  const [ref, setRef] = useState(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!ref) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsVisible(entry.isIntersecting);
    }, {
      threshold: 0.1,
      rootMargin: `${PERFORMANCE.lazyLoadOffset}px`,
      ...options
    });

    observer.observe(ref);

    return () => {
      if (ref) observer.unobserve(ref);
    };
  }, [ref, options]);

  return [setRef, isVisible];
};

// ============================================
// 3. NETWORK & CONNECTIVITY
// ============================================

/**
 * Hook to detect online/offline status
 */
export const useOnlineStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
};

/**
 * Hook to get network quality
 */
export const useNetworkQuality = () => {
  const [quality, setQuality] = useState('unknown');

  useEffect(() => {
    if (!('connection' in navigator)) return;

    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    
    const updateQuality = () => {
      const { effectiveType, downlink, rtt } = connection;
      
      if (effectiveType === '4g' && downlink > 5) {
        setQuality('excellent');
      } else if (effectiveType === '4g' || effectiveType === '3g') {
        setQuality('good');
      } else if (effectiveType === '2g' || rtt > 500) {
        setQuality('poor');
      } else {
        setQuality('fair');
      }
    };

    updateQuality();
    connection.addEventListener('change', updateQuality);

    return () => connection.removeEventListener('change', updateQuality);
  }, []);

  return quality;
};

// ============================================
// 4. GESTURE DETECTION
// ============================================

/**
 * Swipe gesture hook
 * @param {Object} callbacks - { onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown }
 */
export const useSwipeGesture = (callbacks = {}) => {
  const touchStart = useRef(null);
  const touchEnd = useRef(null);

  const handleTouchStart = (e) => {
    touchEnd.current = null;
    touchStart.current = {
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY,
      time: Date.now()
    };
  };

  const handleTouchMove = (e) => {
    touchEnd.current = {
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY
    };
  };

  const handleTouchEnd = () => {
    if (!touchStart.current || !touchEnd.current) return;

    const deltaX = touchStart.current.x - touchEnd.current.x;
    const deltaY = touchStart.current.y - touchEnd.current.y;
    const deltaTime = Date.now() - touchStart.current.time;
    
    const velocityX = Math.abs(deltaX) / deltaTime;
    const velocityY = Math.abs(deltaY) / deltaTime;

    // Horizontal swipe
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      if (Math.abs(deltaX) > GESTURES.swipe.threshold && velocityX > GESTURES.swipe.velocity) {
        if (deltaX > 0) {
          callbacks.onSwipeLeft?.();
        } else {
          callbacks.onSwipeRight?.();
        }
      }
    }
    // Vertical swipe
    else {
      if (Math.abs(deltaY) > GESTURES.swipe.threshold && velocityY > GESTURES.swipe.velocity) {
        if (deltaY > 0) {
          callbacks.onSwipeUp?.();
        } else {
          callbacks.onSwipeDown?.();
        }
      }
    }
  };

  return {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd
  };
};

/**
 * Pull to refresh hook
 */
export const usePullToRefresh = (onRefresh) => {
  const [pulling, setPulling] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const startY = useRef(0);

  const handleTouchStart = (e) => {
    if (window.scrollY === 0) {
      startY.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e) => {
    if (window.scrollY !== 0 || !startY.current) return;

    const currentY = e.touches[0].clientY;
    const distance = currentY - startY.current;

    if (distance > 0 && distance < GESTURES.pullToRefresh.maxPull) {
      setPullDistance(distance);
      setPulling(distance > GESTURES.pullToRefresh.threshold);
      
      // Prevent default scroll when pulling
      if (distance > 10) {
        e.preventDefault();
      }
    }
  };

  const handleTouchEnd = async () => {
    if (pulling && pullDistance > GESTURES.pullToRefresh.threshold) {
      await onRefresh?.();
    }
    
    setPulling(false);
    setPullDistance(0);
    startY.current = 0;
  };

  return {
    pulling,
    pullDistance,
    handlers: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd
    }
  };
};

// ============================================
// 5. HAPTIC FEEDBACK
// ============================================

/**
 * Haptic feedback utility dengan error handling dan permission check
 * FIXED: Menambahkan try-catch, feature detection, dan prefers-reduced-motion support
 */
export const useHaptic = () => {
  const vibrate = useCallback((pattern = [10]) => {
    // Feature detection
    if (!('vibrate' in navigator)) {
      console.warn('Vibration API not supported on this device');
      return false;
    }
    
    // Check user preference for reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      console.log('Haptic feedback disabled: User prefers reduced motion');
      return false;
    }
    
    // Try to vibrate with error handling
    try {
      const result = navigator.vibrate(pattern);
      if (!result) {
        console.warn('Vibration request failed or blocked by user');
      }
      return result;
    } catch (error) {
      console.error('Haptic feedback error:', error);
      return false;
    }
  }, []);

  // Different haptic patterns for various interactions
  const light = useCallback(() => vibrate(10), [vibrate]); // Light tap
  const medium = useCallback(() => vibrate(20), [vibrate]); // Medium tap
  const heavy = useCallback(() => vibrate([20, 10, 20]), [vibrate]); // Heavy tap
  const success = useCallback(() => vibrate([10, 50, 10]), [vibrate]); // Success pattern
  const warning = useCallback(() => vibrate([10, 100, 10, 100]), [vibrate]); // Warning pattern
  const error = useCallback(() => vibrate([50, 100, 50, 100, 50]), [vibrate]); // Error pattern
  const selection = useCallback(() => vibrate(5), [vibrate]); // Selection feedback

  return {
    vibrate,
    light,
    medium,
    heavy,
    success,
    warning,
    error,
    selection,
    // Aliases for backward compatibility
    lightImpact: light,
    mediumImpact: medium,
    heavyImpact: heavy
  };
};

// ============================================
// 6. ACCESSIBILITY
// ============================================

/**
 * Check if user prefers reduced motion
 */
export const usePrefersReducedMotion = () => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (e) => setPrefersReducedMotion(e.matches);

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return prefersReducedMotion;
};

/**
 * Hook for dark mode preference
 */
export const useDarkMode = () => {
  const [isDark, setIsDark] = useState(
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => setIsDark(e.matches);

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return [isDark, setIsDark];
};

// ============================================
// 7. UTILITY FUNCTIONS
// ============================================

/**
 * Format number dengan locale
 */
export const formatNumber = (num, locale = 'id-ID') => {
  return new Intl.NumberFormat(locale).format(num);
};

/**
 * Format currency
 */
export const formatCurrency = (amount, currency = 'IDR', locale = 'id-ID') => {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

/**
 * Clamp value between min and max
 */
export const clamp = (value, min, max) => {
  return Math.min(Math.max(value, min), max);
};

/**
 * Get safe area insets (untuk iPhone dengan notch)
 */
export const getSafeAreaInsets = () => {
  const style = getComputedStyle(document.documentElement);
  return {
    top: parseInt(style.getPropertyValue('--sat') || '0'),
    right: parseInt(style.getPropertyValue('--sar') || '0'),
    bottom: parseInt(style.getPropertyValue('--sab') || '0'),
    left: parseInt(style.getPropertyValue('--sal') || '0')
  };
};

/**
 * Check if running in standalone mode (PWA)
 */
export const isStandalone = () => {
  return window.matchMedia('(display-mode: standalone)').matches ||
         window.navigator.standalone === true;
};

/**
 * Get device info
 */
export const getDeviceInfo = () => {
  const ua = navigator.userAgent.toLowerCase();
  return {
    isIOS: /iphone|ipad|ipod/.test(ua),
    isAndroid: /android/.test(ua),
    isMobile: /mobile/.test(ua),
    isTablet: /tablet|ipad/.test(ua),
    isSafari: /safari/.test(ua) && !/chrome/.test(ua),
    isChrome: /chrome/.test(ua),
    isStandalone: isStandalone(),
    platform: navigator.platform,
    userAgent: navigator.userAgent
  };
};

const mobileUtils = {
  // Hooks
  useResponsive,
  useTouchDevice,
  useDebounce,
  useThrottle,
  useIntersectionObserver,
  useOnlineStatus,
  useNetworkQuality,
  useSwipeGesture,
  usePullToRefresh,
  useHaptic,
  usePrefersReducedMotion,
  useDarkMode,
  
  // Utilities
  formatNumber,
  formatCurrency,
  clamp,
  getSafeAreaInsets,
  isStandalone,
  getDeviceInfo
};

export default mobileUtils;
