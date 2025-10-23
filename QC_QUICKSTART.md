# Quick Start Guide - Quality Control (QC) Feature

## 🚀 Cara Cepat Memulai

### 1. Setup Database

```powershell
# Masuk ke folder backend
cd backend

# Jalankan migrasi untuk membuat tabel QC
npx sequelize-cli db:migrate

# (Opsional) Jalankan seeder untuk data contoh
npx sequelize-cli db:seed --seed 20240101000001-qc-standards.js
```

### 2. Start Backend Server

```powershell
# Masih di folder backend
npm run dev
```

Server akan berjalan di `http://localhost:5000`

### 3. Testing API dengan Postman/Thunder Client

#### A. Login untuk mendapatkan token
```
POST http://localhost:5000/api/auth/login
Content-Type: application/json

{
  "email": "your-email@example.com",
  "password": "your-password"
}
```

Simpan token JWT dari response untuk digunakan di request selanjutnya.

#### B. Test Endpoint QC Standards

**Get All Standards:**
```
GET http://localhost:5000/api/qc/standards
Authorization: Bearer YOUR_JWT_TOKEN
```

**Get Standards untuk Material tertentu:**
```
GET http://localhost:5000/api/qc/standards/material/1
Authorization: Bearer YOUR_JWT_TOKEN
```

**Create New Standard:**
```
POST http://localhost:5000/api/qc/standards
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json

{
  "standard_code": "QCS-M-002-TEMP",
  "item_type": "material",
  "item_id": 1,
  "parameter_name": "Temperature",
  "specification": "Storage temperature",
  "min_value": 15,
  "max_value": 25,
  "target_value": 20,
  "unit": "°C",
  "test_method": "Thermometer reading",
  "sampling_size": 1,
  "is_active": true,
  "notes": "Check storage temperature"
}
```

#### C. Test Endpoint QC Inspections

**Create Inspection:**
```
POST http://localhost:5000/api/qc/inspections
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json

{
  "inspection_date": "2025-10-19",
  "reference_type": "purchase_order",
  "reference_id": 1,
  "reference_number": "PO-20251019-0001",
  "item_type": "material",
  "item_id": 1,
  "batch_number": "BATCH-001",
  "quantity_inspected": 100,
  "unit": "kg",
  "notes": "Incoming material inspection",
  "items": [
    {
      "standard_id": 1,
      "parameter_name": "Weight",
      "measured_value": 98.5,
      "min_value": 95,
      "max_value": 105,
      "target_value": 100,
      "unit": "kg",
      "result": "pass",
      "remarks": "Within acceptable range"
    },
    {
      "standard_id": 2,
      "parameter_name": "Moisture Content",
      "measured_value": 3.2,
      "min_value": 0,
      "max_value": 5,
      "target_value": 2.5,
      "unit": "%",
      "result": "pass",
      "remarks": "Acceptable moisture level"
    }
  ],
  "defects": []
}
```

**Get All Inspections:**
```
GET http://localhost:5000/api/qc/inspections
Authorization: Bearer YOUR_JWT_TOKEN
```

**Get Inspection Detail:**
```
GET http://localhost:5000/api/qc/inspections/1
Authorization: Bearer YOUR_JWT_TOKEN
```

**Approve Inspection:**
```
PATCH http://localhost:5000/api/qc/inspections/1/approve
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json

{
  "approval_status": "approved"
}
```

**Get QC Statistics:**
```
GET http://localhost:5000/api/qc/statistics
Authorization: Bearer YOUR_JWT_TOKEN
```

### 4. Filter dan Pagination

Semua GET list endpoints support query parameters:

**Standards dengan filter:**
```
GET http://localhost:5000/api/qc/standards?item_type=material&is_active=true&page=1&limit=10
```

**Inspections dengan filter:**
```
GET http://localhost:5000/api/qc/inspections?status=passed&approval_status=approved&page=1&limit=20
```

**Statistics dengan date range:**
```
GET http://localhost:5000/api/qc/statistics?start_date=2025-10-01&end_date=2025-10-31
```

## 📋 Workflow Proses QC

### Scenario 1: Inspeksi Material Masuk (Incoming Material)

1. **Buat Standar QC untuk Material**
   - Tentukan parameter yang akan diperiksa (berat, dimensi, warna, dll)
   - Set nilai min, max, dan target
   - Tentukan metode pengujian

2. **Buat Inspeksi saat Material Diterima**
   - Pilih Purchase Order sebagai referensi
   - Pilih material yang akan diinspeksi
   - Sistem akan menampilkan standar QC yang sesuai
   - Isi hasil pengukuran untuk setiap parameter

3. **Catat Defect (jika ada)**
   - Jika ditemukan cacat, catat dalam defects array
   - Upload foto defect (fitur upload akan ditambahkan di frontend)
   - Tentukan kategori (critical/major/minor)

4. **Submit Inspeksi**
   - Sistem akan otomatis kalkulasi status (passed/failed/partial)
   - Status approval awal adalah "pending"

5. **Supervisor Approve/Reject**
   - Supervisor review hasil inspeksi
   - Approve jika sesuai atau Reject dengan alasan

### Scenario 2: Inspeksi Produk Jadi (Finished Product)

1. **Buat Standar QC untuk Product**
2. **Buat Inspeksi dengan referensi Work Order**
3. **Isi hasil pemeriksaan kualitas produk**
4. **Submit dan tunggu approval**

## 🔍 Query Parameters Reference

### Standards
- `page` - Nomor halaman (default: 1)
- `limit` - Jumlah data per halaman (default: 10)
- `item_type` - Filter by material/product
- `item_id` - Filter by specific item
- `is_active` - Filter by active status (true/false)
- `search` - Search in code or parameter name

### Inspections
- `page` - Nomor halaman
- `limit` - Jumlah data per halaman
- `status` - Filter by pending/passed/failed/partial
- `approval_status` - Filter by pending/approved/rejected
- `item_type` - Filter by material/product
- `reference_type` - Filter by work_order/purchase_order/stock/other
- `inspector_id` - Filter by inspector
- `start_date` - Filter from date (YYYY-MM-DD)
- `end_date` - Filter to date (YYYY-MM-DD)
- `search` - Search in inspection/reference/batch number

### Statistics
- `start_date` - Statistics from date
- `end_date` - Statistics to date
- `item_type` - Filter by material/product

## 🎯 Status dan Flow

### Inspection Status
- `pending` - Belum ada hasil/baru dibuat
- `passed` - Semua parameter lulus
- `failed` - Semua parameter gagal
- `partial` - Sebagian lulus, sebagian gagal

### Approval Status
- `pending` - Menunggu approval
- `approved` - Sudah disetujui supervisor
- `rejected` - Ditolak supervisor

### Defect Status
- `open` - Defect baru ditemukan
- `in_progress` - Sedang ditangani
- `resolved` - Sudah diperbaiki
- `closed` - Selesai dan closed

### Defect Category
- `critical` - Cacat kritis (harus segera ditangani)
- `major` - Cacat besar (prioritas tinggi)
- `minor` - Cacat kecil (bisa ditolerir)

## ⚠️ Business Rules

1. **Inspeksi yang sudah approved tidak dapat diubah/dihapus**
2. **Standard yang sudah digunakan tidak dapat dihapus** (hanya bisa di-disable)
3. **Semua operasi write menggunakan database transaction**
4. **Nomor inspeksi di-generate otomatis** (Format: QC-YYYYMMDD-XXXX)
5. **Quantity passed/failed dikalkulasi otomatis** dari hasil items
6. **User harus login untuk mengakses semua endpoint**

## 🐛 Troubleshooting

### Error: "Material/Product tidak ditemukan"
- Pastikan item_id yang digunakan ada di tabel materials atau products

### Error: "Standar QC sudah digunakan dalam inspeksi"
- Gunakan is_active = false untuk disable standard, jangan delete

### Error: "Inspeksi QC yang sudah disetujui tidak dapat diubah"
- Inspeksi dengan approval_status = 'approved' bersifat read-only

### Error: "Authentication required"
- Pastikan header Authorization dengan Bearer token disertakan

## 📊 Response Format

Semua endpoint menggunakan format response yang konsisten:

**Success Response:**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... },
  "pagination": { // untuk list endpoints
    "total": 100,
    "page": 1,
    "limit": 10,
    "totalPages": 10
  }
}
```

**Error Response:**
```json
{
  "success": false,
  "message": "Error message",
  "error": "Detailed error information"
}
```

## 📝 Next Steps

1. ✅ Backend API sudah siap digunakan
2. ⏳ Implementasi Frontend UI (in progress)
3. ⏳ Testing integration
4. ⏳ Deploy to production

## 💡 Tips

1. **Testing:** Gunakan Postman Collection atau Thunder Client untuk test API
2. **Data Sample:** Jalankan seeder untuk mendapatkan data contoh
3. **Logging:** Check backend console/logs untuk detail error
4. **Database:** Gunakan MySQL Workbench atau DBeaver untuk inspect database
5. **API Documentation:** Akses `/api` endpoint untuk list semua endpoints

## 🔗 Useful Links

- Backend API Base URL: `http://localhost:5000/api`
- Health Check: `http://localhost:5000/health`
- API Info: `http://localhost:5000/api`

---

**Happy Testing! 🎉**

Jika ada pertanyaan atau issue, silakan check:
1. Backend console logs
2. Database connection
3. JWT token validity
4. Request body format
