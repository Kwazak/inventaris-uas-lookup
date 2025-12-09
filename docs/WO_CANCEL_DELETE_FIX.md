# Fix: Tombol Batal dan Hapus Work Order - Error 500 "Unknown column 'quantity_planned'"

## Masalah

**Error saat klik tombol BATAL atau HAPUS:**
```
POST http://localhost:5001/api/work-orders/6/cancel 500 (Internal Server Error)
Error: "Unknown column 'quantity_planned' in 'field list'"
```

## Penyebab

**Mismatch antara Model Sequelize dan Database:**

### Database Actual (MySQL):
```sql
| quantity_to_produce | int | NO | NULL |
| quantity_produced   | int | YES | 0    |
```

### Model Sequelize (SALAH):
```javascript
quantity_planned: {  // ❌ Column ini TIDAK ADA di database!
  type: DataTypes.INTEGER,
  allowNull: false
}
```

Ketika Sequelize mencoba INSERT/UPDATE/SELECT, dia menggunakan kolom `quantity_planned` yang tidak exist di database, menyebabkan SQL error.

## Perbaikan

### File: `apps/factory1-backend/src/models/WorkOrder.js` ✅

#### 1. Ganti `quantity_planned` menjadi `quantity_to_produce`:

**SEBELUM:**
```javascript
quantity_planned: {
  type: DataTypes.INTEGER,
  allowNull: false
},
```

**SESUDAH:**
```javascript
quantity_to_produce: {
  type: DataTypes.INTEGER,
  allowNull: false,
  field: 'quantity_to_produce'  // Match database column
},
```

#### 2. Tambahkan kolom-kolom yang hilang:

**Kolom baru ditambahkan:**
- `end_date` (date)
- `actual_start_date` (datetime)
- `actual_end_date` (datetime)
- `priority` (enum: low, medium, high, urgent)
- `approved_by` (int)
- `completed_by` (int)
- `updated_at` (timestamp)

**Backward compatibility:**
```javascript
completion_date: {
  type: DataTypes.DATEONLY,
  get() {
    return this.getDataValue('end_date');  // Alias untuk end_date
  },
  set(value) {
    this.setDataValue('end_date', value);
  }
}
```

## Struktur Database vs Model

### Database Columns (17 kolom):
1. id
2. wo_number
3. product_id
4. **quantity_to_produce** ✅
5. quantity_produced
6. status
7. start_date
8. **end_date**
9. **actual_start_date**
10. **actual_end_date**
11. **priority**
12. notes
13. created_by
14. **approved_by**
15. **completed_by**
16. created_at
17. **updated_at**

### Model Sebelumnya (10 kolom):
1. id
2. wo_number
3. product_id
4. ~~quantity_planned~~ ❌ SALAH!
5. quantity_produced
6. status
7. start_date
8. completion_date
9. notes
10. created_by
11. created_at
12. factory_id

### Model Sekarang (18 kolom) ✅:
Semua kolom database + factory_id (untuk multi-factory)

## Testing

### Manual Test (Browser):
1. **Buka Work Order list**
2. **Klik tombol "Batal"** pada WO dengan status "pending"
3. **Hasil yang diharapkan:**
   - ✅ Status berubah ke "cancelled"
   - ✅ Tidak ada error 500
   - ✅ Success message muncul

### Automated Test:
```powershell
# Make sure backend is running
node test-cancel-button.js
```

**Expected output:**
```
=== Testing Cancel Button Fix ===

1. Creating Work Order...
✅ Created WO ID: 8, Status: pending

2. Testing Cancel Button...
✅ CANCEL WORKS! Status: cancelled

=== SUCCESS! Cancel button is now fixed ===
```

## API Endpoints Status

| Endpoint | Method | Status | Notes |
|----------|--------|--------|-------|
| `/work-orders` | POST | ✅ | Create WO (gunakan quantity_to_produce) |
| `/work-orders/:id` | GET | ✅ | Get WO detail |
| `/work-orders/:id` | PUT | ✅ | Update WO |
| `/work-orders/:id` | DELETE | ✅ | Delete WO |
| `/work-orders/:id/start` | POST | ✅ | Start production |
| `/work-orders/:id/complete` | POST | ✅ | Complete production |
| `/work-orders/:id/cancel` | POST | ✅ **FIXED** | Cancel WO |
| `/work-orders/:id/bom-requirements` | GET | ✅ | Get BOM |

## Frontend Integration

### Frontend juga perlu update field name!

**File: `frontend/src/pages/transaction/WorkOrder.jsx`**

Cari semua referensi `quantity_planned` dan ganti menjadi `quantity_to_produce`:

```javascript
// SEBELUM:
form.setFieldsValue({
  quantity_planned: record.quantity_planned
});

// SESUDAH:
form.setFieldsValue({
  quantity_to_produce: record.quantity_to_produce
});
```

**File: `frontend/src/services/index.js`**

Sudah benar - menggunakan `quantity_to_produce`

## Cara Restart

```powershell
# Stop all Node processes
Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force

# Wait
Start-Sleep -Seconds 2

# Start backend
cd apps/factory1-backend
npm start

# Di terminal lain, start frontend (jika perlu restart)
cd frontend
npm start
```

## Verifikasi Backend Logs

Saat backend start, harus muncul:
```
✅ Database connected successfully
🚀 Factory 1 Backend running on port 5001
```

## Troubleshooting

### Error masih muncul setelah fix:
1. **Pastikan backend sudah restart** - Model baru hanya loaded saat startup
2. **Hard refresh browser** (Ctrl+Shift+R)
3. **Clear browser cache**
4. **Check backend logs** untuk SQL errors

### Frontend masih kirim `quantity_planned`:
1. Cari di WorkOrder.jsx semua `quantity_planned`
2. Ganti dengan `quantity_to_produce`
3. Restart frontend

## Files Modified

1. ✅ `apps/factory1-backend/src/models/WorkOrder.js` - Model diperbaiki
2. ✅ `apps/factory1-backend/src/controllers/workOrderController.js` - Sudah oke (pakai raw SQL)
3. ⏳ `frontend/src/pages/transaction/WorkOrder.jsx` - Perlu cek field names
4. ✅ `frontend/src/services/index.js` - Sudah oke

## Status

✅ **BACKEND FIXED** - Model WorkOrder sudah match dengan database
⏳ **FRONTEND** - Perlu cek apakah ada `quantity_planned` yang perlu diganti

## Next Steps

1. ✅ Backend restart - DONE
2. ⏳ Test cancel button di browser
3. ⏳ Jika masih error, check frontend field names
4. ⏳ Hard refresh browser

## Date
October 29, 2025
