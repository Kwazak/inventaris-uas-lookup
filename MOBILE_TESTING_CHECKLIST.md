# 🧪 MOBILE TESTING CHECKLIST
**Factory Inventory Management System**
**Testing Date:** _____________________
**Tester:** _____________________

---

## 📱 **DEVICE TESTING MATRIX**

### **Test Devices (Physical)**
- [ ] **iPhone SE** (375 × 667) - iOS 15+
- [ ] **iPhone 14** (390 × 844) - iOS 16+
- [ ] **Samsung Galaxy S21** (360 × 800) - Android 11+
- [ ] **Samsung Galaxy A52** (412 × 915) - Android 11+
- [ ] **iPad** (768 × 1024) - iPadOS 15+
- [ ] **iPad Pro** (1024 × 1366) - iPadOS 16+
- [ ] **Android Tablet** (800 × 1280) - Android 11+

### **Browsers to Test**
- [ ] Safari (iOS)
- [ ] Chrome (iOS/Android)
- [ ] Firefox (Android)
- [ ] Samsung Internet (Android)

### **Orientations**
- [ ] Portrait Mode
- [ ] Landscape Mode

---

## 🎨 **1. RESPONSIVE LAYOUT**

### **Breakpoints (xs: 320px, sm: 576px, md: 768px, lg: 992px, xl: 1200px)**

#### **Mobile (320px - 767px)**
- [ ] Layout switches to single column
- [ ] Bottom navigation visible and functional
- [ ] Desktop sidebar hidden
- [ ] Content fills screen width (minus 12px padding)
- [ ] Tables convert to mobile cards
- [ ] Forms stack vertically
- [ ] Buttons stretch to full width (on forms)

#### **Tablet (768px - 991px)**
- [ ] Layout uses 2 columns where appropriate
- [ ] Navigation switches to top bar or side drawer
- [ ] Tables remain visible (not cards)
- [ ] Forms use 2-column grid for related fields
- [ ] Increased padding (16px)

#### **Desktop (992px+)**
- [ ] Sidebar visible and collapsible
- [ ] Full table views
- [ ] Multi-column layouts
- [ ] Hover effects work properly

### **Portrait & Landscape**
- [ ] Portrait: Content fits without horizontal scroll
- [ ] Landscape: Layout adjusts to wider viewport
- [ ] Landscape: Navigation remains accessible
- [ ] No content cut off in either orientation

---

## ⚡ **2. PERFORMANCE**

### **Initial Load (Should be <3s on 3G)**
- [ ] First Contentful Paint (FCP) < 1.8s
- [ ] Largest Contentful Paint (LCP) < 2.5s
- [ ] Time to Interactive (TTI) < 3.8s
- [ ] Total Blocking Time (TBT) < 300ms
- [ ] Cumulative Layout Shift (CLS) < 0.1

### **Bundle Size**
- [ ] Main bundle < 500KB (gzipped)
- [ ] Vendor bundle < 200KB (gzipped)
- [ ] CSS bundle < 50KB (gzipped)

### **Network**
- [ ] API requests use compression (gzip/brotli)
- [ ] Images lazy load when scrolling
- [ ] Components lazy load (code splitting)
- [ ] Debouncing works on search inputs (300ms)
- [ ] Throttling works on scroll/resize (100ms)

### **Rendering**
- [ ] Smooth scrolling (60fps)
- [ ] No janky animations
- [ ] Lists with >100 items use virtual scrolling
- [ ] Tables with >50 rows paginate properly
- [ ] Images don't cause layout shifts (width/height set)

### **Lighthouse Audit (Run on Mobile)**
```bash
npm install -g @lhci/cli
lhci autorun --url=http://localhost:3000
```
- [ ] Performance Score > 90
- [ ] Accessibility Score > 90
- [ ] Best Practices Score > 90
- [ ] SEO Score > 90
- [ ] PWA Score > 90

---

## 🎯 **3. TOUCH INTERACTIONS**

### **Touch Target Size (Minimum 44x44px, Comfortable 48x48px)**
- [ ] All buttons ≥ 44 × 44px
- [ ] Checkbox/Radio inputs ≥ 44 × 44px
- [ ] Links in lists ≥ 44 × 44px (entire row tappable)
- [ ] Icon buttons ≥ 48 × 48px
- [ ] Form inputs ≥ 48px height
- [ ] Dropdown selects ≥ 48px height
- [ ] Spacing between touch targets ≥ 8px

### **Touch Feedback (Visual & Haptic)**
- [ ] Buttons show pressed state (scale 0.95 or background change)
- [ ] Links show active state
- [ ] Haptic feedback on button press (vibrate 10ms)
- [ ] Haptic feedback on success (vibrate [10, 50, 10]ms)
- [ ] Haptic feedback on error (vibrate [50, 50, 50]ms)
- [ ] No accidental double-taps (buttons disabled after click)

### **Gestures**
- [ ] Swipe left on list items shows delete action
- [ ] Swipe right on list items shows edit action
- [ ] Pull down to refresh on list pages
- [ ] Pinch to zoom on images (if applicable)
- [ ] Long press shows context menu (if applicable)
- [ ] Swipe from left edge opens mobile menu

### **Input Handling**
- [ ] Numeric inputs show number keyboard
- [ ] Email inputs show email keyboard
- [ ] Phone inputs show phone keyboard
- [ ] Date inputs show date picker
- [ ] Search inputs auto-focus on mobile (with delay)
- [ ] Inputs don't auto-zoom on focus (font-size ≥ 16px)

---

## 🌐 **4. OFFLINE CAPABILITY**

### **Service Worker**
- [ ] Service worker registers successfully
- [ ] Console shows: "SW registered: ..."
- [ ] Static assets cached (CSS, JS, images)
- [ ] Offline page displayed when no connection

### **Offline Functionality**
- [ ] Can view previously loaded pages offline
- [ ] Forms show "Save for Later" when offline
- [ ] Offline banner appears when connection lost
- [ ] Online banner appears when connection restored
- [ ] Queued forms auto-submit when back online

### **PWA Installation**
- [ ] "Add to Home Screen" prompt appears (after 2 visits)
- [ ] App installs correctly
- [ ] App icon shows on home screen
- [ ] App opens in standalone mode (no browser UI)
- [ ] Splash screen shows during launch
- [ ] App name shows correctly

### **Background Sync**
- [ ] Form submissions queue when offline
- [ ] Submissions sync when online
- [ ] Sync notification shows success

---

## 🔋 **5. BATTERY & DATA OPTIMIZATION**

### **Network Requests**
- [ ] No unnecessary API calls on page load
- [ ] Polling disabled when tab inactive
- [ ] Data cached for 5 minutes (API responses)
- [ ] Images use WebP format (if supported)
- [ ] Images sized appropriately (no huge images for thumbnails)

### **Rendering Performance**
- [ ] Animations use CSS transforms (not layout properties)
- [ ] GPU acceleration enabled (`will-change`, `transform: translateZ(0)`)
- [ ] Intersection Observer used for lazy loading
- [ ] RequestAnimationFrame used for scroll animations

### **Battery-Conscious Features**
- [ ] Animations pause when battery low (<20%)
- [ ] Auto-refresh disabled when battery low
- [ ] Background tasks throttled when battery low
- [ ] Reduced motion respected (`prefers-reduced-motion`)

---

## ♿ **6. ACCESSIBILITY (MOBILE)**

### **Screen Reader Support (iOS VoiceOver, Android TalkBack)**
- [ ] All buttons have aria-labels
- [ ] Images have alt text
- [ ] Form inputs have labels
- [ ] Error messages announced
- [ ] Success messages announced
- [ ] Focus moves logically (top to bottom)

### **Keyboard Navigation (Bluetooth keyboard on mobile)**
- [ ] Tab navigation works
- [ ] Focus visible (outline shown)
- [ ] Enter/Space activates buttons
- [ ] Esc closes modals
- [ ] Arrow keys navigate lists

### **Visual Accessibility**
- [ ] Text contrast ≥ 4.5:1 (WCAG AA)
- [ ] Focus indicators visible
- [ ] No color-only indicators (use icons too)
- [ ] Font size ≥ 14px (mobile)
- [ ] Line height ≥ 1.5
- [ ] Touch targets don't overlap

### **Motion & Animations**
- [ ] `prefers-reduced-motion` respected
- [ ] No auto-playing videos
- [ ] Parallax disabled if reduced motion
- [ ] Animations can be paused/stopped

---

## 🧭 **7. NAVIGATION & UX**

### **Bottom Navigation (Mobile)**
- [ ] Always visible and fixed to bottom
- [ ] Active item highlighted
- [ ] Icons + labels clear
- [ ] Safe area insets respected (notch devices)
- [ ] Max 5 items
- [ ] Touch feedback on tap

### **Mobile Menu (Drawer)**
- [ ] Opens from left edge swipe
- [ ] Opens from hamburger icon tap
- [ ] Closes on outside tap
- [ ] Closes on Esc key
- [ ] Scrollable if content overflows
- [ ] All menu items accessible

### **Header**
- [ ] Sticky (stays at top when scrolling)
- [ ] Height: 56px (mobile), 64px (desktop)
- [ ] Logo visible
- [ ] Back button (if applicable)
- [ ] Search icon (if applicable)
- [ ] Profile/settings icon

### **Forms**
- [ ] Labels above inputs (not inline)
- [ ] Error messages below inputs
- [ ] Required fields marked (*)
- [ ] Submit button at bottom (full width on mobile)
- [ ] Cancel button available
- [ ] Form validation on blur (not on submit only)
- [ ] Success message after submit

### **Tables → Mobile Cards**
- [ ] Tables convert to cards on mobile
- [ ] Key info visible (not all columns)
- [ ] "View Details" button to see full data
- [ ] Swipe actions available (edit, delete)
- [ ] Pagination controls accessible

---

## 🔍 **8. SPECIFIC FEATURES TESTING**

### **Dashboard**
- [ ] Cards stack vertically on mobile
- [ ] Charts resize properly
- [ ] Quick actions accessible
- [ ] Stats cards readable

### **Inventory (Materials/Products)**
- [ ] List loads with pagination
- [ ] Search works with debounce
- [ ] Filters accessible (bottom sheet on mobile)
- [ ] Add button visible (FAB on mobile)
- [ ] Edit/Delete actions work
- [ ] Pull to refresh works

### **Transactions (Sales Orders, Work Orders, Purchases)**
- [ ] Order list loads properly
- [ ] Order details page readable
- [ ] Add Order form works (multi-step if long)
- [ ] Item selection works (modal picker on mobile)
- [ ] Quantity input shows number keyboard
- [ ] Total calculation updates live

### **QC Inspection**
- [ ] Inspection form works on mobile
- [ ] Reference Type dropdown populates
- [ ] Materials/Products dropdown loads
- [ ] Standards list loads
- [ ] Camera opens for photo upload (if feature exists)
- [ ] Signature pad works on touch

### **Reports**
- [ ] Charts responsive (resize with screen)
- [ ] Tables paginate or convert to cards
- [ ] Export buttons accessible
- [ ] Date pickers work on mobile

---

## 🚨 **9. ERROR HANDLING & EDGE CASES**

### **Network Errors**
- [ ] Shows friendly error message (not raw error)
- [ ] Retry button available
- [ ] Offline banner appears
- [ ] Forms save data locally

### **Validation Errors**
- [ ] Error messages clear and specific
- [ ] Error messages in Indonesian
- [ ] Focus moves to first error field
- [ ] Error icon shown on input

### **Loading States**
- [ ] Skeleton loaders shown (not just spinners)
- [ ] Loading doesn't block entire UI
- [ ] Timeout after 30 seconds
- [ ] Cancel button for long operations

### **Empty States**
- [ ] Friendly message when no data
- [ ] Action button to add first item
- [ ] Illustration/icon shown

### **Large Datasets**
- [ ] Pagination works (not infinite scroll on mobile)
- [ ] Virtual scrolling for >100 items
- [ ] Search/filter accessible
- [ ] No memory leaks

---

## 📊 **10. FINAL CHECKS**

### **Chrome DevTools (Mobile Emulation)**
```
1. Open Chrome DevTools (F12)
2. Toggle Device Toolbar (Ctrl+Shift+M)
3. Test: iPhone SE, iPhone 12 Pro, Pixel 5, iPad
4. Check: Responsive, No horizontal scroll, Touch targets
```

### **Firefox Responsive Design Mode**
```
1. Open Firefox Developer Tools (F12)
2. Toggle Responsive Design Mode (Ctrl+Shift+M)
3. Test: 320px, 375px, 768px, 1024px
```

### **Lighthouse Mobile Audit**
```bash
# Install Lighthouse CI
npm install -g @lhci/cli

# Run audit
lhci autorun --url=http://localhost:3000 --preset=mobile

# Expected Scores
# Performance: >90
# Accessibility: >90
# Best Practices: >90
# SEO: >90
# PWA: >90
```

### **Real Device Testing (Required)**
- [ ] Test on at least 2 iOS devices
- [ ] Test on at least 2 Android devices
- [ ] Test on at least 1 tablet
- [ ] Test on slow 3G network (Chrome DevTools throttling)
- [ ] Test on actual 3G/4G network (outside office)

### **Cross-Browser Testing**
- [ ] Safari (iOS) - Latest 2 versions
- [ ] Chrome (Android) - Latest version
- [ ] Firefox (Android) - Latest version
- [ ] Samsung Internet - Latest version

---

## ✅ **ACCEPTANCE CRITERIA**

### **Must Pass (Blockers)**
- ✅ No horizontal scrolling on any device
- ✅ All touch targets ≥ 44px
- ✅ Performance score >80 on Lighthouse Mobile
- ✅ Works offline (shows offline page)
- ✅ PWA installable
- ✅ Bottom navigation works on mobile
- ✅ Forms submit successfully on all devices
- ✅ No console errors

### **Should Pass (Important)**
- ✅ Haptic feedback works
- ✅ Pull to refresh works
- ✅ Swipe gestures work
- ✅ Performance score >90 on Lighthouse
- ✅ Accessibility score >90

### **Nice to Have (Enhancements)**
- ✅ Dark mode works
- ✅ Reduced motion respected
- ✅ Virtual scrolling for large lists
- ✅ Background sync works

---

## 📝 **BUGS FOUND**

| # | Device | Browser | Issue | Severity | Status |
|---|--------|---------|-------|----------|--------|
| 1 |        |         |       |          |        |
| 2 |        |         |       |          |        |
| 3 |        |         |       |          |        |

**Severity Levels:**
- 🔴 **Critical:** Blocks core functionality
- 🟠 **High:** Major feature broken
- 🟡 **Medium:** Minor feature issue
- 🟢 **Low:** Cosmetic issue

---

## 📸 **SCREENSHOTS**

Attach screenshots for:
- [ ] Home screen (mobile portrait)
- [ ] Bottom navigation
- [ ] Mobile menu (drawer)
- [ ] Form (mobile)
- [ ] Table → Cards conversion
- [ ] Offline page
- [ ] PWA install prompt
- [ ] Installed app icon

---

## 🎯 **TEST SUMMARY**

**Total Tests:** _____
**Passed:** _____
**Failed:** _____
**Blocked:** _____
**Pass Rate:** _____%

**Recommendation:**
- [ ] ✅ **APPROVED** - Ready for production
- [ ] ⏳ **CONDITIONAL** - Fix minor issues first
- [ ] ❌ **REJECTED** - Major issues, retest required

**Tester Signature:** _____________________
**Date:** _____________________

---

## 🔧 **TOOLS USED**

- Chrome DevTools (Device Emulation)
- Firefox Responsive Design Mode
- Lighthouse CI (Performance Audit)
- BrowserStack (Cross-browser Testing)
- Real Devices: ___________________
- Network Throttling: Chrome DevTools (Slow 3G)

**Testing Environment:**
- Frontend URL: http://localhost:3000
- Backend API: http://localhost:5000
- Database: PostgreSQL
- Node Version: _____
- React Version: _____

---

**Notes:**
_______________________________________________________
_______________________________________________________
_______________________________________________________
