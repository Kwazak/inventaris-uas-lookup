# DEBUGGING CHECKLIST - Return to Supplier Tidak Tampil

## Status Saat Ini
✅ Database: Tabel `return_to_supplier` sudah ada dengan 3 data
✅ Backend: Endpoint `/api/return-to-supplier` sudah ada dan tested
✅ Frontend: File ReturnsManagement.jsx sudah updated
✅ Webpack: Compiled successfully (ada warnings tapi bukan error)
❌ Browser: Tidak ada console log, tidak ada data tampil

## Langkah Debug

### 1. Pastikan URL Benar
- Buka browser
- URL harus: `http://localhost:3000/returns-management`
- Bukan: `/returns` atau `/returns-to-supplier`

### 2. Cek Console Browser
Setelah buka halaman, di console harus muncul:
```
🔥🔥🔥 RETURNS MANAGEMENT FILE LOADED 🔥🔥🔥
🚀 ReturnsManagement component mounted
Selected Factory: 1
🔍 Fetching supplier returns...
```

**KALAU TIDAK MUNCUL SAMA SEKALI:**
- Component tidak ter-render
- Cek URL benar atau tidak
- Cek sidebar menu, klik "Returns Management"

### 3. Cek Network Tab
- Buka DevTools → Network tab
- Refresh halaman
- Lihat apakah ada request ke `return-to-supplier`
- Kalau ADA request tapi 401/403 → masalah auth token
- Kalau ADA request dan 200 → cek response data
- Kalau TIDAK ADA request → function tidak dipanggil

### 4. Test Manual di Console Browser
Paste ini di browser console:
```javascript
fetch('http://localhost:5001/api/return-to-supplier?limit=10', {
  headers: {
    'Authorization': 'Bearer ' + localStorage.getItem('token')
  }
})
.then(r => r.json())
.then(data => console.log('Manual test:', data))
.catch(err => console.error('Error:', err))
```

### 5. Cek localStorage
Di browser console, ketik:
```javascript
localStorage.getItem('token')
```
Kalau null → belum login

### 6. Hard Reload Sekali Lagi
- CTRL + SHIFT + DELETE
- Pilih "Cached images and files"
- Clear
- Tutup browser
- Buka browser baru
- Login lagi
- Buka returns-management

## Yang Harus Dilaporkan
Kalau masih gagal, screenshot:
1. Browser URL bar (pastikan /returns-management)
2. Console tab (semua messages)
3. Network tab (filtered by "return")
4. localStorage.getItem('token') result
