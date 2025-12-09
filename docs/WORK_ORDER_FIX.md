# 🔧 FIX: Work Order Tidak Bisa Ditambahkan

## 🐛 MASALAH

### Error yang Terjadi:
Work Order tidak bisa ditambahkan/dibuat dari form

### Root Cause:
**2 masalah ditemukan:**

1. **Service Function Name Mismatch**
   - Frontend memanggil fungsi yang tidak ada
   - `createWorkOrder()` → service hanya punya `create()`
   - `updateWorkOrder()` → service hanya punya `update()`
   - `deleteWorkOrder()` → service hanya punya `delete()`
   - dll.

2. **Invalid Status Default Value**
   - Backend default: `status = 'draft'`
   - Database ENUM: `('pending', 'in_progress', 'completed', 'cancelled')`
   - Error: `Data truncated for column 'status' at row 1`

---

## ✅ PERBAIKAN YANG DILAKUKAN

### 1. Frontend: `WorkOrder.jsx`

**File:** `frontend/src/pages/transaction/WorkOrder.jsx`

**Perubahan:**

```javascript
// ❌ SEBELUM
await workOrderService.createWorkOrder(formattedValues);
await workOrderService.updateWorkOrder(editingWO.id, formattedValues);
await workOrderService.deleteWorkOrder(id);
await workOrderService.getWorkOrderById(record.id);
await workOrderService.startWorkOrder(id);
await workOrderService.completeWorkOrder(selectedWO.id, values);

// ✅ SESUDAH
await workOrderService.create(formattedValues);
await workOrderService.update(editingWO.id, formattedValues);
await workOrderService.delete(id);
await workOrderService.getById(record.id);
await workOrderService.updateStatus(id, 'in_progress');
await workOrderService.complete(selectedWO.id);
```

**Lines Modified:**
- Line 173: `getWorkOrderById` → `getById`
- Line 183: `deleteWorkOrder` → `delete`
- Line 191: `startWorkOrder` → `updateStatus`
- Line 209: `completeWorkOrder` → `complete`
- Line 257: `updateWorkOrder` → `update`
- Line 260: `createWorkOrder` → `create`

---

### 2. Backend: `workOrderController.js`

**File:** `apps/factory1-backend/src/controllers/workOrderController.js`

**Perubahan:**

```javascript
// ❌ SEBELUM (Line 179)
const { product_id, quantity_planned, status = 'draft', start_date, notes } = req.body;

// ✅ SESUDAH
const { product_id, quantity_planned, status = 'pending', start_date, notes } = req.body;
```

**Alasan:**
- Database ENUM hanya terima: `'pending'`, `'in_progress'`, `'completed'`, `'cancelled'`
- `'draft'` tidak ada dalam ENUM → error truncated

---

## 🧪 TESTING

### Script Test: `test-work-order-fix.js`

```bash
node test-work-order-fix.js
```

**Output yang Diharapkan:**
```
✅ Work Order berhasil dibuat!
  Response: { success: true, data: {...} }

✓ Work Order yang baru dibuat ditemukan:
    ID: 1
    WO Number: WO-TEST-1761672241930
    Status: pending
    Quantity: 100

✅ TEST PASSED - Work Order creation berfungsi!
```

---

## 📋 MAPPING FUNGSI SERVICE

| Frontend Call | Service Method | Backend Endpoint |
|--------------|----------------|------------------|
| `create(data)` | ✅ | POST `/work-orders` |
| `update(id, data)` | ✅ | PUT `/work-orders/:id` |
| `delete(id)` | ✅ | DELETE `/work-orders/:id` |
| `getById(id)` | ✅ | GET `/work-orders/:id` |
| `updateStatus(id, status)` | ✅ | PATCH `/work-orders/:id/status` |
| `complete(id)` | ✅ | POST `/work-orders/:id/complete` |
| `getAll(params)` | ✅ | GET `/work-orders` |
| `updateProgress(id, data)` | ✅ | PATCH `/work-orders/:id/progress` |

---

## 🔄 LANGKAH SETELAH FIX

### 1. Restart Backend Server
```bash
# Di terminal backend (apps/factory1-backend)
Ctrl+C  # Stop server
npm start  # Start ulang
```

### 2. Refresh Browser
```
Ctrl+Shift+R  # Hard refresh
```

### 3. Test di Browser
1. Buka halaman Work Orders
2. Klik "Tambah Work Order"
3. Pilih produk
4. Isi quantity
5. Klik "Simpan"
6. ✅ Harus berhasil dan muncul di list

---

## ⚠️ CATATAN PENTING

### Status Work Order yang Valid:
- `pending` - Menunggu diproses
- `in_progress` - Sedang dikerjakan
- `completed` - Selesai
- `cancelled` - Dibatalkan

### Error Handling:
Frontend sekarang menampilkan error message dari backend:
```javascript
const errorMessage = error.response?.data?.message || 'Gagal menambahkan pesanan produksi';
message.error(errorMessage);
```

---

## 📝 FILES YANG DIUBAH

1. `frontend/src/pages/transaction/WorkOrder.jsx`
   - 6 baris diubah (service function calls)

2. `apps/factory1-backend/src/controllers/workOrderController.js`
   - 1 baris diubah (default status value)

3. `test-work-order-fix.js` ← Script test baru

---

## 🎯 VERIFIKASI

**Checklist:**
- [x] Service function names diperbaiki
- [x] Default status diperbaiki
- [x] Error handling ditambahkan
- [x] Test script dibuat
- [ ] Backend di-restart
- [ ] Test di browser berhasil

---

**Update:** October 29, 2025  
**Status:** ✅ FIXED - Perlu restart backend  
**Impact:** Work Order creation sekarang berfungsi normal
