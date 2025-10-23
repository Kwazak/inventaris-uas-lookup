# 📱 MOBILE OPTIMIZATION - QUICK REFERENCE CARD

## 🎯 **HOOKS YANG TERSEDIA**

### **1. useResponsive()**
```jsx
import { useResponsive } from '../utils/mobileUtils';

const { isMobile, isTablet, isDesktop, width, height, isPortrait, isLandscape } = useResponsive();

// Contoh:
if (isMobile) {
  return <MobileCardView />;
}
```

### **2. useDebounce(value, delay)**
```jsx
import { useDebounce } from '../utils/mobileUtils';

const [search, setSearch] = useState('');
const debouncedSearch = useDebounce(search, 300);

useEffect(() => {
  fetchData(debouncedSearch);
}, [debouncedSearch]);
```

### **3. useThrottle(callback, delay)**
```jsx
import { useThrottle } from '../utils/mobileUtils';

const handleScroll = useThrottle(() => {
  console.log('Scrolling...');
}, 100);

<div onScroll={handleScroll}>...</div>
```

### **4. usePullToRefresh(onRefresh)**
```jsx
import { usePullToRefresh } from '../utils/mobileUtils';

const { pulling, handlers } = usePullToRefresh(() => {
  fetchData();
});

return (
  <div {...handlers}>
    {pulling && <p>🔄 Release to refresh...</p>}
    <List />
  </div>
);
```

### **5. useHaptic()**
```jsx
import { useHaptic } from '../utils/mobileUtils';

const { light, medium, heavy, success, error } = useHaptic();

<Button onClick={() => {
  light(); // Vibrate ringan
  handleClick();
}}>
  Click Me
</Button>
```

### **6. useOnlineStatus()**
```jsx
import { useOnlineStatus } from '../utils/mobileUtils';

const isOnline = useOnlineStatus();

{!isOnline && <Alert message="Offline" />}
```

### **7. useSwipeGesture(callbacks)**
```jsx
import { useSwipeGesture } from '../utils/mobileUtils';

const handlers = useSwipeGesture({
  onSwipeLeft: () => handleDelete(),
  onSwipeRight: () => handleEdit(),
  threshold: 50
});

<div {...handlers}>Swipe me</div>
```

### **8. useIntersectionObserver(options)**
```jsx
import { useIntersectionObserver } from '../utils/mobileUtils';

const { ref, isVisible } = useIntersectionObserver({
  threshold: 0.1
});

<div ref={ref}>
  {isVisible ? <Image /> : <Skeleton />}
</div>
```

---

## 🧩 **COMPONENTS YANG TERSEDIA**

### **ResponsiveLayout**
```jsx
import ResponsiveLayout from './components/layout/ResponsiveLayout';

function App() {
  return (
    <ResponsiveLayout>
      {/* Your content */}
    </ResponsiveLayout>
  );
}

// Features:
// - Bottom nav (mobile)
// - Sidebar (desktop)
// - Mobile drawer
// - Online/offline indicator
```

### **MobileCard**
```jsx
import MobileCard from './components/common/MobileCard';

<MobileCard
  title="Product Name"
  subtitle="SKU: ABC123"
  badge={{ text: "10", color: "blue" }}
  status="active"
  content={
    <div className="mobile-card__info-row">
      <span className="mobile-card__info-label">Price</span>
      <span className="mobile-card__info-value">Rp 100,000</span>
    </div>
  }
  onView={() => handleView()}
  onEdit={() => handleEdit()}
  onDelete={() => handleDelete()}
/>
```

### **ResponsiveTable**
```jsx
import { ResponsiveTable } from './components/common/ResponsiveTable';
import MobileCard from './components/common/MobileCard';

<ResponsiveTable
  columns={columns}
  dataSource={data}
  loading={loading}
  renderMobileCard={(record) => (
    <MobileCard
      title={record.name}
      subtitle={record.sku}
      content={<p>{record.description}</p>}
      onEdit={() => handleEdit(record)}
    />
  )}
/>

// Auto-converts:
// - Desktop (≥768px): Table view
// - Mobile (<768px): Card view
```

---

## 🎨 **CSS CLASSES YANG TERSEDIA**

### **Layout**
```css
.container /* Max-width container with padding */
.hide-mobile /* Hidden on mobile (<768px) */
.show-mobile /* Visible only on mobile */
.hide-tablet /* Hidden on tablet (768-991px) */
.show-tablet /* Visible only on tablet */
.hide-desktop /* Hidden on desktop (≥992px) */
.show-desktop /* Visible only on desktop */
```

### **Mobile Cards**
```css
.mobile-card /* Card container */
.mobile-card__header /* Card header */
.mobile-card__title /* Card title */
.mobile-card__subtitle /* Card subtitle */
.mobile-card__content /* Card body */
.mobile-card__info-row /* Info row (label + value) */
.mobile-card__info-label /* Info label */
.mobile-card__info-value /* Info value */
.mobile-card__actions /* Action buttons area */
```

### **Bottom Navigation**
```css
.bottom-navigation /* Fixed bottom nav */
.bottom-nav-item /* Nav item */
.bottom-nav-item.active /* Active nav item */
```

---

## ⚙️ **CONFIGURATION**

### **Breakpoints**
```javascript
import { BREAKPOINTS } from './config/mobileConfig';

BREAKPOINTS.xs  // 320px
BREAKPOINTS.sm  // 576px
BREAKPOINTS.md  // 768px
BREAKPOINTS.lg  // 992px
BREAKPOINTS.xl  // 1200px
BREAKPOINTS.xxl // 1600px
```

### **Touch Targets**
```javascript
import { TOUCH_TARGET } from './config/mobileConfig';

TOUCH_TARGET.minimum     // 44px (iOS standard)
TOUCH_TARGET.comfortable // 48px
TOUCH_TARGET.large       // 56px
TOUCH_TARGET.spacing     // 8px
```

### **Performance**
```javascript
import { PERFORMANCE } from './config/mobileConfig';

PERFORMANCE.debounce.search  // 300ms
PERFORMANCE.debounce.resize  // 150ms
PERFORMANCE.throttle.scroll  // 100ms
PERFORMANCE.lazyLoad.offset  // 200px
```

---

## 🎯 **COMMON PATTERNS**

### **Pattern 1: Responsive Component**
```jsx
import { useResponsive } from '../utils/mobileUtils';

function MyComponent() {
  const { isMobile } = useResponsive();
  
  return (
    <div>
      {isMobile ? (
        <MobileView />
      ) : (
        <DesktopView />
      )}
    </div>
  );
}
```

### **Pattern 2: Search with Debounce**
```jsx
import { useDebounce } from '../utils/mobileUtils';

const [search, setSearch] = useState('');
const debouncedSearch = useDebounce(search, 300);

<Input
  value={search}
  onChange={(e) => setSearch(e.target.value)}
  placeholder="Search..."
/>

useEffect(() => {
  if (debouncedSearch) {
    fetchResults(debouncedSearch);
  }
}, [debouncedSearch]);
```

### **Pattern 3: Table → Card Conversion**
```jsx
import { ResponsiveTable } from '../components/common/ResponsiveTable';
import MobileCard from '../components/common/MobileCard';

<ResponsiveTable
  columns={[
    { title: 'Name', dataIndex: 'name' },
    { title: 'Price', dataIndex: 'price' }
  ]}
  dataSource={products}
  renderMobileCard={(record) => (
    <MobileCard
      title={record.name}
      content={
        <div className="mobile-card__info-row">
          <span className="mobile-card__info-label">Price</span>
          <span className="mobile-card__info-value">{record.price}</span>
        </div>
      }
    />
  )}
/>
```

### **Pattern 4: Pull to Refresh List**
```jsx
import { usePullToRefresh } from '../utils/mobileUtils';

const { pulling, handlers } = usePullToRefresh(async () => {
  await fetchData();
  message.success('Data refreshed!');
});

return (
  <div {...handlers}>
    {pulling && (
      <div style={{ textAlign: 'center', padding: 12, color: '#1890ff' }}>
        🔄 Release to refresh...
      </div>
    )}
    <List dataSource={items} />
  </div>
);
```

### **Pattern 5: Button with Haptic Feedback**
```jsx
import { useHaptic } from '../utils/mobileUtils';

const { success, error } = useHaptic();

const handleSubmit = async () => {
  try {
    await saveData();
    success(); // Vibrate on success
    message.success('Saved!');
  } catch (err) {
    error(); // Vibrate on error
    message.error('Failed!');
  }
};

<Button onClick={handleSubmit}>Save</Button>
```

---

## 🚀 **QUICK START**

### **1. Import Mobile CSS**
```css
/* In index.css */
@import './styles/mobile.css';
```

### **2. Use Responsive Layout**
```jsx
/* In App.jsx */
import ResponsiveLayout from './components/layout/ResponsiveLayout';

<ResponsiveLayout>
  <Routes>...</Routes>
</ResponsiveLayout>
```

### **3. Update Page Component**
```jsx
/* In your page */
import { useResponsive, useDebounce } from '../utils/mobileUtils';
import { ResponsiveTable } from '../components/common/ResponsiveTable';
import MobileCard from '../components/common/MobileCard';

const MyPage = () => {
  const { isMobile } = useResponsive();
  const debouncedSearch = useDebounce(searchText, 300);
  
  return (
    <ResponsiveTable
      dataSource={data}
      columns={columns}
      renderMobileCard={(record) => (
        <MobileCard title={record.name} />
      )}
    />
  );
};
```

---

## 📝 **CSS CUSTOM PROPERTIES**

```css
/* Spacing */
--spacing-1: 4px
--spacing-2: 8px
--spacing-3: 12px
--spacing-4: 16px
--spacing-5: 24px
--spacing-6: 32px

/* Touch Targets */
--touch-target-minimum: 44px
--touch-target-comfortable: 48px
--touch-target-large: 56px

/* Typography (Mobile) */
--font-size-base: 14px
--font-size-lg: 16px
--font-size-sm: 13px
--font-size-xs: 12px
--line-height-base: 1.5

/* Colors */
--primary-color: #1890ff
--success-color: #52c41a
--warning-color: #faad14
--error-color: #f5222d

/* Safe Area (Notched Devices) */
--sat: env(safe-area-inset-top)
--sar: env(safe-area-inset-right)
--sab: env(safe-area-inset-bottom)
--sal: env(safe-area-inset-left)
```

---

## 🧪 **TESTING CHECKLIST**

### **✅ Browser DevTools**
```
1. Press Ctrl+Shift+M
2. Select iPhone 12 Pro
3. Check: Bottom nav visible
4. Check: Tables → Cards
5. Check: Touch targets ≥44px
```

### **✅ Lighthouse Audit**
```bash
# Install
npm install -g @lhci/cli

# Run
lhci autorun --url=http://localhost:3000 --preset=mobile

# Target Scores:
# Performance: >90
# Accessibility: >90
# Best Practices: >90
# PWA: >90
```

### **✅ Offline Test**
```
1. Chrome DevTools → Network tab
2. Select "Offline"
3. Reload page
4. Should show offline.html
```

---

## 🔧 **TROUBLESHOOTING**

### **Issue: Bottom Nav Not Showing**
```javascript
// Check:
const { isMobile } = useResponsive();
console.log('isMobile:', isMobile, 'width:', window.innerWidth);

// Should be true if width < 768px
```

### **Issue: Service Worker Error**
```javascript
// Service workers only work on:
// - localhost
// - https:// (production)

// Check registration:
navigator.serviceWorker.getRegistrations()
  .then(regs => console.log('SW registrations:', regs));
```

### **Issue: Inputs Auto-Zoom (iOS)**
```css
/* Fix: All inputs must have font-size ≥16px */
input, select, textarea {
  font-size: 16px !important;
}
```

---

## 📚 **DOCUMENTATION**

- **Quick Start:** `MOBILE_QUICKSTART.md`
- **Complete Guide:** `MOBILE_OPTIMIZATION_GUIDE.md` (1000+ lines)
- **Testing:** `MOBILE_TESTING_CHECKLIST.md`
- **Deployment:** `MOBILE_DEPLOYMENT.md`
- **Execution Summary:** `MOBILE_EXECUTION_SUMMARY.md`

---

## 🎉 **READY TO USE!**

All mobile optimization features are **READY** to use:
- ✅ 12 custom hooks
- ✅ 3 reusable components
- ✅ 600+ lines mobile CSS
- ✅ PWA support
- ✅ Offline capability

**Start developing mobile-first!** 🚀

---

**Last Updated:** October 21, 2025
**Version:** 1.0.0
