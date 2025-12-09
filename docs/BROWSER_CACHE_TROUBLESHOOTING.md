# Browser Cache Issue - Troubleshooting Guide

## Masalah
Setelah update kode, browser masih menampilkan fitur lama yang sudah dihapus, atau fitur baru tidak muncul. Bahkan setelah hard refresh, masalah masih terjadi sampai browsing data dihapus.

## Penyebab
1. **Browser Cache** - Browser menyimpan file JavaScript/CSS lama
2. **Service Worker Cache** - Service worker meng-cache versi lama aplikasi
3. **Memory Cache** - React/webpack dev server meng-cache komponen di memory
4. **LocalStorage/IndexedDB** - Data lama tersimpan di browser storage

## Solusi

### Solusi 1: Gunakan Script Otomatis (RECOMMENDED)
```powershell
.\scripts\clear-frontend-cache.ps1
```

Script ini akan:
- ✅ Stop frontend process
- ✅ Hapus build cache
- ✅ Hapus node_modules/.cache
- ✅ Update cache buster timestamp
- ✅ Restart frontend dengan cache bersih

### Solusi 2: Manual Browser Clear

#### Chrome/Edge:
1. Buka DevTools (F12)
2. Klik kanan pada tombol Refresh
3. Pilih "Empty Cache and Hard Reload"

ATAU:

1. Tekan `Ctrl + Shift + Delete`
2. Pilih "Cached images and files"
3. Klik "Clear data"
4. Hard refresh: `Ctrl + Shift + R`

#### Firefox:
1. Tekan `Ctrl + Shift + Delete`
2. Pilih "Cache"
3. Klik "Clear Now"
4. Hard refresh: `Ctrl + Shift + R`

### Solusi 3: Disable Cache Saat Development

#### Di Browser DevTools:
1. Buka DevTools (F12)
2. Tab Network
3. Centang "Disable cache"
4. **BIARKAN DevTools tetap terbuka** saat development

#### Di React DevTools:
1. Buka React DevTools
2. Tab Components/Profiler
3. Settings (⚙️) > General
4. Centang "Highlight updates when components render"

### Solusi 4: Incognito/Private Mode
Buka aplikasi di Incognito/Private browsing untuk memastikan tidak ada cache sama sekali:
- Chrome/Edge: `Ctrl + Shift + N`
- Firefox: `Ctrl + Shift + P`

### Solusi 5: Force Reload dengan Query Parameter
Tambahkan timestamp ke URL:
```
http://localhost:3000?v=1234567890
```

## Pencegahan

### 1. Update Meta Tags (Sudah Diterapkan)
File `frontend/public/index.html` sudah diupdate dengan:
```html
<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
<meta http-equiv="Pragma" content="no-cache" />
<meta http-equiv="Expires" content="0" />
```

### 2. Cache Buster Detection (Sudah Diterapkan)
File `frontend/src/index.js` sekarang mendeteksi versi baru dan menampilkan warning banner.

### 3. Service Worker Unregistered (Sudah Diterapkan)
Service worker sudah di-disable untuk development mode.

### 4. Environment Variables
File `.env.development` sudah diset dengan:
- `FAST_REFRESH=true` - Hot reload otomatis
- `GENERATE_SOURCEMAP=true` - Debug lebih mudah

## Cara Kerja Cache Buster

Setiap kali frontend direstart dengan script, timestamp baru ditambahkan ke `.env.development`:
```bash
REACT_APP_BUILD_TIME=20251102163000
```

Frontend akan mendeteksi perubahan timestamp dan menampilkan warning jika ada perbedaan.

## Best Practices Development

1. **Selalu Buka DevTools** saat development dan centang "Disable cache"
2. **Gunakan Script** `clear-frontend-cache.ps1` setelah update besar
3. **Hard Refresh** (`Ctrl + Shift + R`) setelah setiap perubahan penting
4. **Incognito Mode** untuk testing versi bersih tanpa cache

## Troubleshooting Tambahan

### Masalah: Script tidak menghapus cache
**Solusi:** Restart manual semua node process
```powershell
Stop-Process -Name "node" -Force
.\scripts\force-start-all-servers.ps1
```

### Masalah: Frontend tidak reload setelah perubahan
**Solusi:** Check hot reload masih aktif
- Lihat console untuk "webpack compiled successfully"
- Pastikan tidak ada error di console

### Masalah: Error setelah clear cache
**Solusi:** Hapus dan reinstall dependencies
```powershell
cd frontend
Remove-Item -Path "node_modules" -Recurse -Force
npm install
npm start
```

## Monitoring

Untuk memastikan versi yang benar ter-load, cek console browser:
```javascript
console.log('Build Time:', process.env.REACT_APP_BUILD_TIME);
```

Jika timestamp sesuai dengan yang di `.env.development`, berarti versi baru sudah ter-load.

## Kesimpulan

**Untuk development harian:**
- Buka DevTools → Network → Centang "Disable cache"
- Biarkan DevTools tetap terbuka

**Setelah update besar:**
- Run: `.\scripts\clear-frontend-cache.ps1`
- Hard refresh browser: `Ctrl + Shift + R`

**Jika masih bermasalah:**
- Hapus browsing data manually
- Atau gunakan Incognito mode
