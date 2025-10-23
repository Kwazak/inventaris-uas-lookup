# 📱 MOBILE UI/UX TEST GUIDE

## ✅ **Status Implementasi**
- ✅ ResponsiveLayout sudah diintegrasikan ke App.jsx
- ✅ Mobile CSS sudah di-import
- ✅ Bottom navigation sudah dibuat
- ✅ Mobile hooks (useResponsive, usePullToRefresh, dll) sudah tersedia
- ✅ Breakpoints: Mobile < 768px, Tablet 768-992px, Desktop ≥ 992px

---

## 🧪 **Cara Test Mobile UI (3 Metode)**

### **Metode 1: Chrome DevTools (TERCEPAT)** ⭐ RECOMMENDED

1. **Buka aplikasi di browser**: http://localhost:3000
2. **Buka DevTools**: Tekan `F12` atau `Ctrl+Shift+I`
3. **Toggle Device Toolbar**: Tekan `Ctrl+Shift+M` atau klik icon 📱 di DevTools
4. **Pilih Device**: 
   - iPhone 12 Pro (390x844)
   - iPhone 14 Pro Max (430x932)
   - Pixel 5 (393x851)
   - Samsung Galaxy S20 Ultra (412x915)
   - iPad Air (820x1180) - untuk tablet view

5. **Yang Harus Terlihat di Mobile (<768px)**:
   - ✅ **Sidebar HILANG** (tidak ada menu kiri)
   - ✅ **Bottom Navigation MUNCUL** (5 tombol di bawah)
   - ✅ **Header lebih kecil** (56px tinggi, bukan 64px)
   - ✅ **Touch targets lebih besar** (48px minimum)
   - ✅ **Cards responsive** (full width, tidak table)

6. **Yang Harus Terlihat di Desktop (≥992px)**:
   - ✅ **Sidebar MUNCUL** (menu kiri dengan collapse)
   - ✅ **Bottom Navigation HILANG**
   - ✅ **Header normal** (64px tinggi)
   - ✅ **Table view** (bukan cards)

---

### **Metode 2: Resize Browser Window**

1. Buka aplikasi di Chrome/Edge
2. **Perkecil lebar window** browser sampai < 768px
   - Windows: Drag tepi window ke kiri
   - Atau tekan `F11` untuk fullscreen, lalu `F11` lagi dan resize
3. Bottom navigation akan muncul otomatis saat width < 768px

---

### **Metode 3: Test di Device Fisik**

1. **Get Local IP Address**:
   ```powershell
   # Windows PowerShell
   ipconfig
   # Lihat "IPv4 Address" di "Wireless LAN adapter Wi-Fi"
   # Contoh: 192.168.1.100
   ```

2. **Update package.json** (jika belum):
   ```json
   "scripts": {
     "start": "HOST=0.0.0.0 react-scripts start"
   }
   ```

3. **Akses dari HP**:
   - Sambungkan HP ke WiFi yang sama dengan laptop
   - Buka browser di HP
   - Akses: `http://192.168.1.100:3000` (ganti dengan IP laptop Anda)

---

## 🔍 **Checklist Fitur Mobile Yang Harus Ditest**

### **Visual & Layout**
- [ ] Bottom navigation muncul di mobile (<768px)
- [ ] 5 menu items: Home, Inventory, Orders, QC, More
- [ ] Active menu item ter-highlight (warna biru)
- [ ] Sidebar hilang di mobile, muncul di desktop
- [ ] Header responsive (56px mobile, 64px desktop)
- [ ] Safe area untuk notched devices (iPhone X+)

### **Navigation**
- [ ] Tap bottom nav → navigate ke page yang benar
- [ ] Active indicator mengikuti current page
- [ ] Drawer menu (hamburger) bisa dibuka/tutup
- [ ] Submenu di drawer berfungsi

### **Touch Interactions**
- [ ] Semua button ≥ 44px (iOS standard)
- [ ] Touch feedback (ripple effect)
- [ ] Swipe untuk buka/tutup drawer
- [ ] Pull-to-refresh di Materials page

### **Tables → Cards**
- [ ] Materials page: Table jadi cards di mobile
- [ ] Cards menampilkan info penting
- [ ] Action buttons (Edit/Delete) accessible
- [ ] Loading state terlihat jelas

### **Performance**
- [ ] Smooth scroll (no lag)
- [ ] Fast navigation (< 300ms)
- [ ] Debounced search (300ms delay)
- [ ] Images/icons load cepat

### **Offline Support**
- [ ] Online/offline indicator di header
- [ ] Service worker registered (cek di DevTools → Application → Service Workers)
- [ ] Offline page muncul saat disconnect

---

## 🐛 **Troubleshooting**

### **Problem: Bottom Navigation Tidak Muncul**

**Cek 1: Window Width**
```javascript
// Paste di Browser Console
console.log('Window width:', window.innerWidth);
console.log('Should show mobile:', window.innerWidth < 768);
```
✅ Jika width ≥ 768, perkecil window atau gunakan DevTools device mode

**Cek 2: React State**
```javascript
// Paste di Browser Console (React DevTools)
// Cari component ResponsiveLayout
// Lihat state: isMobile harus true
```

**Cek 3: CSS Loading**
```javascript
// Cek apakah mobile.css loaded
const styles = document.styleSheets;
Array.from(styles).forEach(s => {
  if (s.href && s.href.includes('mobile')) {
    console.log('✅ mobile.css loaded:', s.href);
  }
});
```

**Fix:**
```powershell
# Clear cache dan restart
cd c:\prototype\pros\frontend
rm -r node_modules/.cache
npm start
```

---

### **Problem: Layout Masih Menggunakan Layout.jsx Lama**

**Cek:** Apakah App.jsx menggunakan ResponsiveLayout?
```javascript
// Di browser console
console.log('Current Layout:', document.querySelector('.responsive-layout'));
// Jika null, ResponsiveLayout belum aktif
```

**Fix:**
1. Pastikan App.jsx import ResponsiveLayout:
   ```jsx
   import ResponsiveLayout from './components/layout/ResponsiveLayout';
   ```
2. Pastikan routes wrapped dengan ResponsiveLayout (sudah benar di App.jsx)
3. Restart dev server

---

### **Problem: Cards Tidak Muncul (Masih Table di Mobile)**

**Cek:** Apakah Materials.jsx menggunakan ResponsiveTable?
```javascript
// Di browser console di Materials page
console.log('ResponsiveTable:', document.querySelector('.responsive-table'));
```

**Fix:** Materials.jsx sudah diupdate dengan ResponsiveTable, tapi perlu verify di browser

---

## 🎨 **Expected UI di Mobile vs Desktop**

### **Mobile (<768px)**
```
┌─────────────────────────┐
│  🏭 Factory  [☰] [🔔] 👤│  ← Header (56px)
├─────────────────────────┤
│                         │
│   Dashboard Content     │
│   (Full Width Cards)    │
│                         │
│                         │
│                         │
│                         │
├─────────────────────────┤
│  🏠  📦  📋  ✓  ⚙️  │  ← Bottom Nav (60px)
└─────────────────────────┘
```

### **Desktop (≥992px)**
```
┌────────┬────────────────────────────┐
│  🏠   │  🏭 Factory    [🔔] 👤    │
│  📦   ├────────────────────────────┤
│  📋   │                            │
│  ✓    │   Dashboard Content        │
│  ⚙️   │   (Table View)             │
│        │                            │
│ Menu   │                            │
└────────┴────────────────────────────┘
  250px          Flexible Width
```

---

## 📊 **Breakpoints Reference**

| Device Type | Width Range | Layout |
|-------------|-------------|--------|
| Mobile (Portrait) | < 768px | Bottom Nav, No Sidebar |
| Tablet (Portrait) | 768-992px | Sidebar Collapsed, Bottom Nav |
| Tablet (Landscape) | 768-992px | Sidebar Visible |
| Desktop | ≥ 992px | Full Sidebar, No Bottom Nav |
| Large Desktop | ≥ 1200px | Wide Sidebar |

---

## 🚀 **Quick Test Commands**

```powershell
# Start dev server
cd c:\prototype\pros\frontend
npm start

# Clear cache if issues
rm -r node_modules/.cache
rm -r build
npm start

# Check service worker
# Browser: DevTools → Application → Service Workers

# Test responsive hooks
# Browser Console:
window.addEventListener('resize', () => {
  console.log('Width:', window.innerWidth, 
              'Mobile:', window.innerWidth < 768);
});
```

---

## 📸 **Screenshot Locations**

**Mobile View (Bottom Nav):**
- Dashboard: http://localhost:3000/dashboard
- Materials: http://localhost:3000/inventory/materials
- Inspections: http://localhost:3000/qc/inspections

**Desktop View (Sidebar):**
- Same URLs, just resize window ≥ 992px

---

## ✅ **Current Status**

**Implemented:**
- ✅ Responsive breakpoints (BREAKPOINTS.md = 768px)
- ✅ Bottom navigation component (5 items)
- ✅ Mobile-first CSS (mobile.css)
- ✅ Touch-friendly controls (48px targets)
- ✅ Pull-to-refresh (Materials page)
- ✅ Responsive table → cards (ResponsiveTable HOC)
- ✅ Mobile hooks (useResponsive, useDebounce, usePullToRefresh, etc.)
- ✅ PWA setup (service worker, manifest)

**Pending Testing:**
- ⏳ Visual verification di DevTools mobile view
- ⏳ Physical device testing
- ⏳ Lighthouse audit
- ⏳ Apply ResponsiveTable to other pages

---

## 🔥 **QUICK START - 3 STEPS**

1. **Pastikan server running:**
   ```powershell
   cd c:\prototype\pros\frontend
   npm start
   ```

2. **Buka Chrome dan tekan `Ctrl+Shift+M`**
   - Pilih "iPhone 12 Pro" dari dropdown
   - Refresh page (F5)

3. **Lihat Bottom Navigation di bawah! 🎉**
   - Jika tidak muncul, cek console untuk error
   - Pastikan width < 768px di DevTools

---

**Last Updated:** October 21, 2025
**Status:** ✅ READY FOR TESTING
