/**
 * 📱 MOBILE OPTIMIZATION CONFIGURATION
 * ===========================================
 * Configuration untuk optimasi mobile application
 * Includes breakpoints, touch targets, performance settings
 */

// 1. RESPONSIVE BREAKPOINTS (Mobile-First Approach)
export const BREAKPOINTS = {
  // Mobile devices
  xs: 320,   // Extra small phones (iPhone SE)
  sm: 576,   // Small phones (portrait)
  md: 768,   // Tablets (portrait)
  lg: 992,   // Tablets (landscape) / Small laptops
  xl: 1200,  // Desktops
  xxl: 1600  // Large desktops
};

// Media queries untuk CSS-in-JS
export const MEDIA_QUERIES = {
  mobile: `(max-width: ${BREAKPOINTS.md - 1}px)`,
  tablet: `(min-width: ${BREAKPOINTS.md}px) and (max-width: ${BREAKPOINTS.lg - 1}px)`,
  desktop: `(min-width: ${BREAKPOINTS.lg}px)`,
  touch: '(hover: none) and (pointer: coarse)', // Touch devices
  landscape: '(orientation: landscape)',
  portrait: '(orientation: portrait)',
  retina: '(-webkit-min-device-pixel-ratio: 2), (min-resolution: 192dpi)'
};

// 2. TOUCH TARGET SIZES (Following Apple & Google Guidelines)
export const TOUCH_TARGET = {
  minimum: 44,      // Minimum touch target (44x44px - iOS/Android standard)
  comfortable: 48,  // Comfortable touch target
  large: 56,        // Large touch target for primary actions
  spacing: 8        // Minimum spacing between touch targets
};

// 3. TYPOGRAPHY SCALE (Mobile-Friendly)
export const TYPOGRAPHY = {
  mobile: {
    h1: { fontSize: 24, lineHeight: 1.3, fontWeight: 600 },
    h2: { fontSize: 20, lineHeight: 1.35, fontWeight: 600 },
    h3: { fontSize: 18, lineHeight: 1.4, fontWeight: 600 },
    h4: { fontSize: 16, lineHeight: 1.45, fontWeight: 600 },
    body: { fontSize: 14, lineHeight: 1.6, fontWeight: 400 },
    small: { fontSize: 12, lineHeight: 1.5, fontWeight: 400 },
    caption: { fontSize: 11, lineHeight: 1.4, fontWeight: 400 }
  },
  tablet: {
    h1: { fontSize: 28, lineHeight: 1.3, fontWeight: 600 },
    h2: { fontSize: 24, lineHeight: 1.35, fontWeight: 600 },
    h3: { fontSize: 20, lineHeight: 1.4, fontWeight: 600 },
    h4: { fontSize: 18, lineHeight: 1.45, fontWeight: 600 },
    body: { fontSize: 15, lineHeight: 1.6, fontWeight: 400 },
    small: { fontSize: 13, lineHeight: 1.5, fontWeight: 400 },
    caption: { fontSize: 12, lineHeight: 1.4, fontWeight: 400 }
  },
  desktop: {
    h1: { fontSize: 32, lineHeight: 1.3, fontWeight: 600 },
    h2: { fontSize: 28, lineHeight: 1.35, fontWeight: 600 },
    h3: { fontSize: 24, lineHeight: 1.4, fontWeight: 600 },
    h4: { fontSize: 20, lineHeight: 1.45, fontWeight: 600 },
    body: { fontSize: 16, lineHeight: 1.6, fontWeight: 400 },
    small: { fontSize: 14, lineHeight: 1.5, fontWeight: 400 },
    caption: { fontSize: 13, lineHeight: 1.4, fontWeight: 400 }
  }
};

// 4. SPACING SCALE (Mobile-Optimized)
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  // Mobile specific
  mobilePadding: 16,
  mobileMargin: 12,
  sectionGap: 24
};

// 5. LAYOUT CONFIGURATION
export const LAYOUT = {
  mobile: {
    padding: SPACING.md,
    cardPadding: SPACING.md,
    headerHeight: 56,
    bottomNavHeight: 56,
    maxContentWidth: '100%'
  },
  tablet: {
    padding: SPACING.lg,
    cardPadding: SPACING.lg,
    headerHeight: 64,
    bottomNavHeight: 0,
    maxContentWidth: 1024
  },
  desktop: {
    padding: SPACING.lg,
    cardPadding: SPACING.xl,
    headerHeight: 64,
    bottomNavHeight: 0,
    maxContentWidth: 1600
  }
};

// 6. PERFORMANCE CONFIGURATION
export const PERFORMANCE = {
  // Lazy loading thresholds
  lazyLoadOffset: 200, // pixels before viewport
  
  // Debounce/Throttle timings (ms)
  debounce: {
    search: 300,
    resize: 150,
    scroll: 100,
    input: 200
  },
  
  // Virtual scrolling
  virtualScroll: {
    enabled: true,
    itemHeight: 48,
    overscan: 5
  },
  
  // Image optimization
  images: {
    quality: 80,
    formats: ['webp', 'jpg'],
    sizes: {
      thumbnail: 150,
      small: 300,
      medium: 600,
      large: 1200
    }
  },
  
  // Bundle optimization
  chunkSize: {
    vendor: 200, // KB
    common: 100,
    page: 50
  }
};

// 7. ANIMATION/TRANSITION SETTINGS
export const ANIMATION = {
  // Respect user's motion preferences
  respectReducedMotion: true,
  
  // Duration (ms)
  duration: {
    fast: 150,
    normal: 250,
    slow: 350
  },
  
  // Easing functions
  easing: {
    default: 'cubic-bezier(0.4, 0, 0.2, 1)',
    easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
    easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
    easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)'
  }
};

// 8. GESTURE CONFIGURATION
export const GESTURES = {
  swipe: {
    threshold: 50, // pixels
    velocity: 0.3, // pixels/ms
    direction: {
      horizontal: true,
      vertical: true
    }
  },
  pullToRefresh: {
    enabled: true,
    threshold: 80, // pixels
    maxPull: 150
  },
  longPress: {
    duration: 500 // ms
  }
};

// 9. OFFLINE/PWA CONFIGURATION
export const OFFLINE = {
  enabled: true,
  cacheStrategy: 'network-first', // 'cache-first' | 'network-first' | 'stale-while-revalidate'
  cacheName: 'factory-inventory-v1',
  cacheExpiry: 24 * 60 * 60 * 1000, // 24 hours
  
  // Assets to precache
  precache: [
    '/index.html',
    '/static/css/main.css',
    '/static/js/main.js',
    '/manifest.json'
  ],
  
  // API routes to cache
  cacheAPIs: [
    '/api/materials',
    '/api/products',
    '/api/dashboard/statistics'
  ]
};

// 10. ACCESSIBILITY SETTINGS
export const A11Y = {
  // Minimum contrast ratios (WCAG AA)
  contrast: {
    normal: 4.5,
    large: 3
  },
  
  // Focus visible
  focusVisible: {
    outline: '2px solid #1890ff',
    outlineOffset: 2
  },
  
  // Screen reader
  announcements: true,
  
  // Dark mode
  darkMode: {
    enabled: true,
    auto: true, // Follow system preference
    colors: {
      background: '#1f1f1f',
      surface: '#2a2a2a',
      primary: '#4d9fff',
      text: '#ffffff',
      textSecondary: '#b0b0b0'
    }
  }
};

// 11. NETWORK OPTIMIZATION
export const NETWORK = {
  // Request timeout (ms)
  timeout: 10000,
  
  // Retry configuration
  retry: {
    attempts: 3,
    delay: 1000,
    backoff: 2 // exponential backoff multiplier
  },
  
  // Request batching
  batching: {
    enabled: true,
    maxBatchSize: 10,
    delay: 50 // ms
  },
  
  // Data compression
  compression: true
};

// 12. FEATURE FLAGS (Enable/Disable features)
export const FEATURES = {
  hapticFeedback: true,
  pullToRefresh: true,
  swipeGestures: true,
  offlineMode: true,
  darkMode: true,
  notifications: true,
  biometricAuth: false,
  voiceCommands: false
};

// 13. PLATFORM DETECTION
export const getPlatform = () => {
  const ua = navigator.userAgent.toLowerCase();
  return {
    isIOS: /iphone|ipad|ipod/.test(ua),
    isAndroid: /android/.test(ua),
    isMobile: /mobile/.test(ua),
    isTablet: /tablet|ipad/.test(ua) && !/mobile/.test(ua),
    isTouch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    isStandalone: window.matchMedia('(display-mode: standalone)').matches,
    isSafari: /safari/.test(ua) && !/chrome/.test(ua),
    isChrome: /chrome/.test(ua),
    isFirefox: /firefox/.test(ua)
  };
};

// 14. VIEWPORT UTILITIES
export const getViewport = () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  
  return {
    width,
    height,
    isMobile: width < BREAKPOINTS.md,
    isTablet: width >= BREAKPOINTS.md && width < BREAKPOINTS.lg,
    isDesktop: width >= BREAKPOINTS.lg,
    isPortrait: height > width,
    isLandscape: width > height,
    aspectRatio: width / height
  };
};

const mobileConfig = {
  BREAKPOINTS,
  MEDIA_QUERIES,
  TOUCH_TARGET,
  TYPOGRAPHY,
  SPACING,
  LAYOUT,
  PERFORMANCE,
  ANIMATION,
  GESTURES,
  OFFLINE,
  A11Y,
  NETWORK,
  FEATURES,
  getPlatform,
  getViewport
};

export default mobileConfig;
