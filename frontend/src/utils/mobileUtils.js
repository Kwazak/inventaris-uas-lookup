/**
 * 🔧 MOBILE UTILITIES - SEED CODE
 * ===========================================
 * 
 * ⚠️ PLACEHOLDER FOR FUTURE MOBILE FEATURES
 * 
 * Full implementation archived at:
 * - Location: /new_features/mobile_ui_ux/utils/mobileUtils.js
 * - Status: Tested & working (100% pass rate)
 * - Features: 6 critical mobile UX enhancements
 * 
 * To restore mobile features:
 * 1. Copy from new_features/mobile_ui_ux/utils/mobileUtils.js
 * 2. Uncomment imports in affected components
 * 3. Run: node test-critical-fixes.js
 * 4. Expected: 6/6 tests PASSED
 * 
 * Last archived: October 22, 2025
 */

import { useState, useEffect } from 'react';

// ============================================
// STUB HOOKS - Return default desktop values
// ============================================

/**
 * useResponsive - Stub hook
 * Returns desktop defaults (non-mobile)
 */
export const useResponsive = () => {
  return {
    width: 1920,
    height: 1080,
    isMobile: false,
    isTablet: false,
    isDesktop: true,
    isPortrait: false,
    isLandscape: true
  };
};

/**
 * useDebounce - Basic debounce hook
 * @param {any} value - Value to debounce
 * @param {number} delay - Delay in ms (default: 500)
 */
export const useDebounce = (value, delay = 500) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

/**
 * useOnlineStatus - Stub hook
 * Returns always online
 */
export const useOnlineStatus = () => {
  return true;
};

/**
 * useHaptic - Stub hook
 * Returns no-op functions
 */
export const useHaptic = () => {
  return {
    light: () => {},
    medium: () => {},
    heavy: () => {},
    success: () => {},
    warning: () => {},
    error: () => {},
    selection: () => {}
  };
};

// ============================================
// HELPER FUNCTIONS - Stubs
// ============================================

export const isMobileDevice = () => false;
export const isIOS = () => false;
export const isAndroid = () => false;
export const isTouchDevice = () => false;
export const supportsHaptic = () => false;

// ============================================
// EXPORTS
// ============================================

const mobileUtils = {
  // Hooks
  useResponsive,
  useDebounce,
  useOnlineStatus,
  useHaptic,
  
  // Helpers
  isMobileDevice,
  isIOS,
  isAndroid,
  isTouchDevice,
  supportsHaptic
};

export default mobileUtils;

/**
 * 📝 IMPLEMENTATION NOTES:
 * 
 * These are stub implementations that:
 * 1. Prevent errors when components import mobile utilities
 * 2. Return safe default values (desktop mode)
 * 3. Allow app to function without mobile features
 * 
 * When mobile features are needed:
 * - Replace this file with archived version
 * - Contains full implementations:
 *   * useResponsive (breakpoint detection)
 *   * useHaptic (vibration feedback)
 *   * useOnlineStatus (network detection)
 *   * Performance optimizations
 *   * Touch gesture handlers
 * 
 * Archived features tested:
 * ✅ Network retry mechanism
 * ✅ Bottom nav 12px labels
 * ✅ 320px overflow support
 * ✅ ARIA labels + keyboard nav
 * ✅ EmptyState component
 * ✅ Haptic feedback
 * 
 * See: /new_features/mobile_ui_ux/README.md
 */
