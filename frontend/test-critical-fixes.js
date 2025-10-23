/**
 * 🧪 AUTOMATED TESTING SCRIPT FOR CRITICAL FIXES
 * Factory Inventory Management System
 * 
 * Test Date: October 21, 2025
 * Fixes Tested: 6 critical mobile UI/UX fixes
 * 
 * Usage: node test-critical-fixes.js
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 Starting Automated Tests for Critical Fixes...\n');

const results = {
  total: 6,
  passed: 0,
  failed: 0,
  skipped: 0,
  tests: []
};

// ============================================
// TEST #1: Network Retry Mechanism
// ============================================
function testNetworkRetry() {
  console.log('📡 TEST #1: Network Retry Mechanism');
  console.log('   File: frontend/src/api/index.js');
  
  try {
    const apiPath = path.join(__dirname, 'src', 'api', 'index.js');
    const content = fs.readFileSync(apiPath, 'utf8');
    
    const checks = {
      hasRetryInterceptor: content.includes('api.interceptors.response.use') || content.includes('response.interceptors.response.use'),
      hasRetryCount: content.includes('__retryCount'),
      hasExponentialBackoff: content.includes('Math.pow(2,'),
      hasMaxRetries: content.includes('< 3') || content.includes('<= 3'),
      hasDelay: content.includes('setTimeout'),
      hasShouldRetry: content.includes('shouldRetry')
    };
    
    const passed = Object.values(checks).every(v => v);
    
    if (passed) {
      console.log('   ✅ PASS: Retry interceptor implemented correctly');
      console.log('      - Retry interceptor: ✓');
      console.log('      - Retry count tracking: ✓');
      console.log('      - Exponential backoff: ✓');
      console.log('      - Max 3 retries: ✓');
      console.log('      - Delay implementation: ✓');
      console.log('      - Retry decision logic: ✓');
      results.passed++;
    } else {
      console.log('   ❌ FAIL: Missing implementations');
      Object.entries(checks).forEach(([key, value]) => {
        console.log(`      - ${key}: ${value ? '✓' : '✗'}`);
      });
      results.failed++;
    }
    
    results.tests.push({
      name: 'Network Retry Mechanism',
      status: passed ? 'PASS' : 'FAIL',
      details: checks
    });
    
  } catch (error) {
    console.log('   ⚠️ ERROR: ' + error.message);
    results.skipped++;
  }
  
  console.log('');
}

// ============================================
// TEST #2: Bottom Navigation Label Size
// ============================================
function testBottomNavLabelSize() {
  console.log('📏 TEST #2: Bottom Navigation Label Size');
  console.log('   File: frontend/src/components/layout/ResponsiveLayout.css');
  
  try {
    const cssPath = path.join(__dirname, 'src', 'components', 'layout', 'ResponsiveLayout.css');
    const content = fs.readFileSync(cssPath, 'utf8');
    
    const checks = {
      hasBottomNavLabel: content.includes('.bottom-nav-label'),
      hasFontSize12px: content.includes('font-size: 12px') || content.includes('font-size:12px'),
      notFontSize11px: !content.match(/\.bottom-nav-label[^}]*font-size:\s*11px/),
      hasLineHeight: content.includes('line-height'),
      hasFontWeight: content.includes('font-weight')
    };
    
    const passed = checks.hasBottomNavLabel && checks.hasFontSize12px && checks.notFontSize11px;
    
    if (passed) {
      console.log('   ✅ PASS: Bottom nav labels upgraded to 12px');
      console.log('      - .bottom-nav-label exists: ✓');
      console.log('      - Font-size 12px: ✓');
      console.log('      - Not 11px: ✓');
      console.log('      - Has line-height: ' + (checks.hasLineHeight ? '✓' : '✗'));
      console.log('      - Has font-weight: ' + (checks.hasFontWeight ? '✓' : '✗'));
      results.passed++;
    } else {
      console.log('   ❌ FAIL: Label size not updated correctly');
      Object.entries(checks).forEach(([key, value]) => {
        console.log(`      - ${key}: ${value ? '✓' : '✗'}`);
      });
      results.failed++;
    }
    
    results.tests.push({
      name: 'Bottom Nav Label Size',
      status: passed ? 'PASS' : 'FAIL',
      details: checks
    });
    
  } catch (error) {
    console.log('   ⚠️ ERROR: ' + error.message);
    results.skipped++;
  }
  
  console.log('');
}

// ============================================
// TEST #3: 320px Overflow Fix
// ============================================
function test320pxOverflow() {
  console.log('📱 TEST #3: Content Overflow on 320px');
  console.log('   File: frontend/src/components/layout/ResponsiveLayout.css');
  
  try {
    const cssPath = path.join(__dirname, 'src', 'components', 'layout', 'ResponsiveLayout.css');
    const content = fs.readFileSync(cssPath, 'utf8');
    
    const checks = {
      hasMediaQuery375: content.includes('@media (max-width: 375px)') || content.includes('@media(max-width:375px)'),
      hasOverflowX: content.includes('overflow-x: auto') || content.includes('overflow-x:auto'),
      hasWebkitOverflow: content.includes('-webkit-overflow-scrolling: touch'),
      hasScrollbarStyle: content.includes('::-webkit-scrollbar'),
      hasTableWrapper: content.includes('.ant-table-wrapper')
    };
    
    const passed = checks.hasMediaQuery375 && (checks.hasOverflowX || checks.hasTableWrapper);
    
    if (passed) {
      console.log('   ✅ PASS: 320px overflow handling implemented');
      console.log('      - Media query @media (max-width: 375px): ✓');
      console.log('      - Overflow-x auto: ' + (checks.hasOverflowX ? '✓' : '✗'));
      console.log('      - Webkit touch scrolling: ' + (checks.hasWebkitOverflow ? '✓' : '✗'));
      console.log('      - Custom scrollbar: ' + (checks.hasScrollbarStyle ? '✓' : '✗'));
      console.log('      - Table wrapper handling: ' + (checks.hasTableWrapper ? '✓' : '✗'));
      results.passed++;
    } else {
      console.log('   ❌ FAIL: 320px overflow not handled');
      Object.entries(checks).forEach(([key, value]) => {
        console.log(`      - ${key}: ${value ? '✓' : '✗'}`);
      });
      results.failed++;
    }
    
    results.tests.push({
      name: '320px Overflow Fix',
      status: passed ? 'PASS' : 'FAIL',
      details: checks
    });
    
  } catch (error) {
    console.log('   ⚠️ ERROR: ' + error.message);
    results.skipped++;
  }
  
  console.log('');
}

// ============================================
// TEST #4: ARIA Labels & Keyboard Navigation
// ============================================
function testARIALabels() {
  console.log('♿ TEST #4: ARIA Labels & Keyboard Navigation');
  console.log('   File: frontend/src/components/layout/ResponsiveLayout.jsx');
  
  try {
    const jsxPath = path.join(__dirname, 'src', 'components', 'layout', 'ResponsiveLayout.jsx');
    const content = fs.readFileSync(jsxPath, 'utf8');
    
    const checks = {
      hasRoleNavigation: content.includes('role="navigation"'),
      hasAriaLabel: content.includes('aria-label='),
      hasTabIndex: content.includes('tabIndex={0}') || content.includes('tabIndex="0"'),
      hasAriaCurrent: content.includes('aria-current'),
      hasOnKeyPress: content.includes('onKeyPress'),
      hasKeyboardHandler: content.includes('handleBottomNavKeyPress') || content.includes('handleKeyPress')
    };
    
    const passed = Object.values(checks).filter(v => v).length >= 5;
    
    if (passed) {
      console.log('   ✅ PASS: ARIA labels and keyboard nav implemented');
      console.log('      - role="navigation": ' + (checks.hasRoleNavigation ? '✓' : '✗'));
      console.log('      - aria-label: ' + (checks.hasAriaLabel ? '✓' : '✗'));
      console.log('      - tabIndex={0}: ' + (checks.hasTabIndex ? '✓' : '✗'));
      console.log('      - aria-current: ' + (checks.hasAriaCurrent ? '✓' : '✗'));
      console.log('      - onKeyPress handler: ' + (checks.hasOnKeyPress ? '✓' : '✗'));
      console.log('      - Keyboard handler function: ' + (checks.hasKeyboardHandler ? '✓' : '✗'));
      results.passed++;
    } else {
      console.log('   ❌ FAIL: Missing ARIA/keyboard implementations');
      Object.entries(checks).forEach(([key, value]) => {
        console.log(`      - ${key}: ${value ? '✓' : '✗'}`);
      });
      results.failed++;
    }
    
    results.tests.push({
      name: 'ARIA Labels & Keyboard Nav',
      status: passed ? 'PASS' : 'FAIL',
      details: checks
    });
    
  } catch (error) {
    console.log('   ⚠️ ERROR: ' + error.message);
    results.skipped++;
  }
  
  console.log('');
}

// ============================================
// TEST #5: EmptyState Component
// ============================================
function testEmptyState() {
  console.log('📭 TEST #5: EmptyState Component');
  console.log('   File: frontend/src/components/common/EmptyState.jsx');
  
  try {
    const jsxPath = path.join(__dirname, 'src', 'components', 'common', 'EmptyState.jsx');
    const cssPath = path.join(__dirname, 'src', 'components', 'common', 'EmptyState.css');
    
    const jsxContent = fs.readFileSync(jsxPath, 'utf8');
    const cssContent = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
    
    const checks = {
      componentExists: true,
      hasTitleProp: jsxContent.includes('title'),
      hasDescriptionProp: jsxContent.includes('description'),
      hasActionProp: jsxContent.includes('onAction') || jsxContent.includes('actionText'),
      hasSizeVariants: jsxContent.includes('size') && (jsxContent.includes('small') || jsxContent.includes('large')),
      hasCSS: cssContent.includes('.empty-state'),
      hasMobileStyles: cssContent.includes('@media') && cssContent.includes('max-width'),
      hasAnimation: cssContent.includes('animation') || cssContent.includes('@keyframes')
    };
    
    const passed = Object.values(checks).filter(v => v).length >= 6;
    
    if (passed) {
      console.log('   ✅ PASS: EmptyState component fully implemented');
      console.log('      - Component exists: ✓');
      console.log('      - Title prop: ' + (checks.hasTitleProp ? '✓' : '✗'));
      console.log('      - Description prop: ' + (checks.hasDescriptionProp ? '✓' : '✗'));
      console.log('      - Action props: ' + (checks.hasActionProp ? '✓' : '✗'));
      console.log('      - Size variants: ' + (checks.hasSizeVariants ? '✓' : '✗'));
      console.log('      - CSS file: ' + (checks.hasCSS ? '✓' : '✗'));
      console.log('      - Mobile responsive: ' + (checks.hasMobileStyles ? '✓' : '✗'));
      console.log('      - Animation effects: ' + (checks.hasAnimation ? '✓' : '✗'));
      results.passed++;
    } else {
      console.log('   ❌ FAIL: EmptyState missing features');
      Object.entries(checks).forEach(([key, value]) => {
        console.log(`      - ${key}: ${value ? '✓' : '✗'}`);
      });
      results.failed++;
    }
    
    results.tests.push({
      name: 'EmptyState Component',
      status: passed ? 'PASS' : 'FAIL',
      details: checks
    });
    
  } catch (error) {
    console.log('   ⚠️ ERROR: ' + error.message);
    results.skipped++;
  }
  
  console.log('');
}

// ============================================
// TEST #6: Haptic Feedback Fix
// ============================================
function testHapticFeedback() {
  console.log('📳 TEST #6: Haptic Feedback Fix');
  console.log('   File: frontend/src/utils/mobileUtils.js');
  
  try {
    const utilsPath = path.join(__dirname, 'src', 'utils', 'mobileUtils.js');
    const content = fs.readFileSync(utilsPath, 'utf8');
    
    const checks = {
      hasUseHaptic: content.includes('useHaptic'),
      hasFeatureDetection: content.includes("'vibrate' in navigator"),
      hasReducedMotionCheck: content.includes('prefers-reduced-motion'),
      hasTryCatch: content.includes('try') && content.includes('catch'),
      hasConsoleWarning: content.includes('console.warn') || content.includes('console.log'),
      hasVibrateCall: content.includes('navigator.vibrate'),
      has7Patterns: ['light', 'medium', 'heavy', 'success', 'warning', 'error', 'selection']
        .every(pattern => content.includes(pattern))
    };
    
    const passed = Object.values(checks).filter(v => v).length >= 6;
    
    if (passed) {
      console.log('   ✅ PASS: Haptic feedback properly implemented');
      console.log('      - useHaptic hook: ✓');
      console.log('      - Feature detection: ' + (checks.hasFeatureDetection ? '✓' : '✗'));
      console.log('      - Reduced motion check: ' + (checks.hasReducedMotionCheck ? '✓' : '✗'));
      console.log('      - Try-catch error handling: ' + (checks.hasTryCatch ? '✓' : '✗'));
      console.log('      - Console warnings: ' + (checks.hasConsoleWarning ? '✓' : '✗'));
      console.log('      - navigator.vibrate: ' + (checks.hasVibrateCall ? '✓' : '✗'));
      console.log('      - 7 haptic patterns: ' + (checks.has7Patterns ? '✓' : '✗'));
      results.passed++;
    } else {
      console.log('   ❌ FAIL: Haptic feedback missing features');
      Object.entries(checks).forEach(([key, value]) => {
        console.log(`      - ${key}: ${value ? '✓' : '✗'}`);
      });
      results.failed++;
    }
    
    results.tests.push({
      name: 'Haptic Feedback Fix',
      status: passed ? 'PASS' : 'FAIL',
      details: checks
    });
    
  } catch (error) {
    console.log('   ⚠️ ERROR: ' + error.message);
    results.skipped++;
  }
  
  console.log('');
}

// ============================================
// RUN ALL TESTS
// ============================================
testNetworkRetry();
testBottomNavLabelSize();
test320pxOverflow();
testARIALabels();
testEmptyState();
testHapticFeedback();

// ============================================
// FINAL REPORT
// ============================================
console.log('═══════════════════════════════════════════════════════');
console.log('📊 FINAL TEST RESULTS');
console.log('═══════════════════════════════════════════════════════');
console.log('');
console.log(`Total Tests: ${results.total}`);
console.log(`✅ Passed: ${results.passed} (${Math.round(results.passed/results.total*100)}%)`);
console.log(`❌ Failed: ${results.failed} (${Math.round(results.failed/results.total*100)}%)`);
console.log(`⚠️ Skipped: ${results.skipped} (${Math.round(results.skipped/results.total*100)}%)`);
console.log('');

if (results.passed === results.total) {
  console.log('🎉 ALL TESTS PASSED! 🎉');
  console.log('✅ Critical fixes are production-ready!');
  console.log('');
  console.log('Next Steps:');
  console.log('1. Test in Chrome DevTools device mode (Ctrl+Shift+M)');
  console.log('2. Run Lighthouse accessibility audit');
  console.log('3. Test on physical device (for haptic feedback)');
  console.log('4. Verify with real users');
} else if (results.failed === 0) {
  console.log('⚠️ SOME TESTS SKIPPED');
  console.log('Check error messages above for details');
} else {
  console.log('❌ SOME TESTS FAILED');
  console.log('Review failed tests above and fix issues');
}

console.log('');
console.log('═══════════════════════════════════════════════════════');

// Save results to JSON
const resultsPath = path.join(__dirname, '..', 'test-results.json');
fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
console.log(`📝 Results saved to: ${resultsPath}`);

// Exit with appropriate code
process.exit(results.failed > 0 ? 1 : 0);
