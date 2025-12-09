# FIX WORK ORDER STATUS ISSUE

## MASALAH
- Work Order yang dibuat masih berstatus "draft" (bukan "pending")
- Tombol aksi hanya "Lihat Detail" saja (tombol Edit, Mulai, dll tidak muncul)
- Backend sudah direstart tapi hasil tetap sama

## PENYEBAB
Kode di `workOrderController.js` sudah diperbaiki ke `status = 'pending'`, TAPI:
1. **Work Order LAMA** di database masih berstatus 'draft'
2. Backend masih belum fully reload perubahan kode

## SOLUSI LENGKAP

### STEP 1: UPDATE DATABASE (Fix WO yang sudah ada)

Jalankan query SQL ini untuk mengubah status WO yang sudah ada dari 'draft' ke 'pending':

```sql
USE factory1_inventory;

-- Cek WO yang masih draft
SELECT id, wo_number, status, created_at 
FROM work_orders 
WHERE status = 'draft';

-- Update semua WO draft menjadi pending
UPDATE work_orders 
SET status = 'pending' 
WHERE status = 'draft';

-- Verifikasi
SELECT id, wo_number, status, created_at 
FROM work_orders 
ORDER BY created_at DESC 
LIMIT 10;
```

**Cara jalankan:**
1. Buka MySQL Workbench atau command line MySQL
2. Login: `mysql -u root -p`
3. Copy-paste query di atas

**ATAU gunakan PowerShell:**
```powershell
# Ganti PASSWORD_ANDA dengan password MySQL Anda
$mysqlPassword = "PASSWORD_ANDA"
$query = "USE factory1_inventory; UPDATE work_orders SET status = 'pending' WHERE status = 'draft';"
& mysql -u root "--password=$mysqlPassword" -e "$query"
```

### STEP 2: RESTART BACKEND (Pastikan kode baru di-load)

**Option A - Manual Clean Restart:**
```powershell
# 1. Kill semua node process
Stop-Process -Name node -Force

# 2. Tunggu 2 detik
Start-Sleep -Seconds 2

# 3. Navigate ke backend folder
cd c:\prototype\pros\apps\factory1-backend

# 4. Start backend
npm start

# 5. Tunggu sampai muncul: "Factory 1 Backend running on port 5001"
```

**Option B - Menggunakan Script:**
```powershell
cd c:\prototype\pros
.\scripts\force-start-all-servers.ps1
```

### STEP 3: CLEAR BROWSER CACHE & REFRESH

1. **Hard Refresh Browser**: `Ctrl + Shift + R`
2. Atau **Clear Cache**:
   - Chrome: `Ctrl + Shift + Delete`
   - Pilih "Cached images and files"
   - Clear data

### STEP 4: VERIFIKASI

**Test dengan Script:**
```powershell
cd c:\prototype\pros
node test-wo-buttons.js
```

**Test di Browser:**
1. Buka halaman Work Order
2. Cek WO yang ada:
   - Status harus "pending" (bukan "draft")
   - Tombol yang harus muncul:
     - 👁️ Lihat Detail
     - ✏️ Edit
     - 🔧 Lihat BOM
     - ▶️ Mulai Produksi
     - ❌ Batalkan

**Buat WO Baru:**
1. Klik "Tambah WO"
2. Isi form dan simpan
3. WO baru harus langsung berstatus "pending"
4. Semua tombol aksi harus muncul

### STEP 5: TEST FULL FLOW

```powershell
cd c:\prototype\pros
node test-complete-wo-to-qc.js
```

Ini akan test:
1. ✅ Create WO (status: pending)
2. ✅ Start Production (status: in_progress)
3. ✅ Complete Production (status: completed)
4. ✅ Stock bertambah
5. ✅ Create QC Inspection

## TROUBLESHOOTING

### Jika masih berstatus "draft":

1. **Cek file controller:**
   ```powershell
   Get-Content "c:\prototype\pros\apps\factory1-backend\src\controllers\workOrderController.js" | Select-String -Pattern "status = " -Context 1,1
   ```
   Harus ada: `status = 'pending'`

2. **Cek backend benar-benar restart:**
   ```powershell
   Get-Process node | Select-Object Id, StartTime
   ```
   StartTime harus baru (setelah restart)

3. **Cek backend response:**
   ```powershell
   Invoke-WebRequest -Uri "http://localhost:5001/api/work-orders?limit=1" -UseBasicParsing
   ```

4. **Cek database langsung:**
   ```sql
   SELECT id, wo_number, status FROM work_orders ORDER BY id DESC LIMIT 5;
   ```

### Jika tombol tidak muncul:

1. **Hard refresh browser**: `Ctrl + Shift + R`
2. **Clear browser cache completely**
3. **Check developer console** (F12) untuk error JavaScript
4. **Verifikasi data dari API**:
   ```javascript
   // Di browser console (F12):
   fetch('http://localhost:5001/api/work-orders?limit=1')
     .then(r => r.json())
     .then(d => console.log(d.data[0]))
   ```
   Response harus ada field `status: 'pending'`

## QUICK FIX COMMANDS

Jalankan semua ini satu per satu:

```powershell
# Stop all node
Stop-Process -Name node -Force

# Go to backend
cd c:\prototype\pros\apps\factory1-backend

# Start backend (in new window)
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd c:\prototype\pros\apps\factory1-backend; npm start"

# Wait for backend to start
Start-Sleep -Seconds 10

# Test
cd c:\prototype\pros
node test-wo-buttons.js
```

## EXPECTED RESULTS

### ✅ WO LIST (Pending Status):
- Status badge: **Pending** (warna orange/kuning)
- Tombol aksi:
  - 👁️ Lihat Detail
  - ✏️ Edit
  - 🔧 Lihat BOM
  - ▶️ Mulai Produksi
  - ❌ Batalkan

### ✅ WO DETAIL MODAL:
- Status: **pending**
- Info lengkap: WO Number, Product, Quantity, Target Date
- BOM items (jika ada)
- Tombol "Tutup"

### ✅ CREATE NEW WO:
- Form validation works
- Setelah simpan, status langsung **pending**
- Redirect ke list, WO baru muncul dengan semua tombol

## FILES YANG SUDAH DIPERBAIKI

1. **Backend Controller:**
   - `apps/factory1-backend/src/controllers/workOrderController.js`
   - Line 178: `status = 'pending'` ✅
   - Line 60: Query `p.id as product_id` ✅
   - Line 118: Query `p.id as product_id` ✅

2. **Frontend Service:**
   - `frontend/src/services/index.js`
   - Work Order service sudah correct ✅

3. **Frontend Component:**
   - `frontend/src/pages/transaction/WorkOrder.jsx`
   - Service calls sudah correct ✅
   - Conditional buttons sudah correct ✅

## NEXT STEPS

Setelah semua work order berstatus 'pending' dan tombol muncul:

1. **Test Flow Lengkap:**
   - Create WO → Start → Complete → QC
   
2. **Test dengan UI:**
   - Buat WO baru dari form
   - Klik "Mulai Produksi"
   - Isi data completion
   - Buat QC Inspection

3. **Monitor Logs:**
   - Backend logs untuk error
   - Browser console untuk frontend error
   - Network tab untuk API calls

---

**Created:** 2025-10-29
**Last Updated:** 2025-10-29
**Status:** Ready for Implementation
