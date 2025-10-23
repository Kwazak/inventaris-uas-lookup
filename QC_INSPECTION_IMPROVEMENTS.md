# QC Inspection Form - Improvements

## 📋 Ringkasan Perbaikan

File yang diubah: `frontend/src/pages/qc/QCInspections.jsx`

### ✅ Fitur yang Ditambahkan:

1. **Auto-Generate Nomor Referensi** (Reference Number)
2. **Auto-Generate Nomor Batch** (Batch Number)  
3. **Tombol Regenerate** untuk kedua field
4. **Debug Logging** untuk troubleshooting data materials/products
5. **Error Handling** yang lebih baik

---

## 🔢 1. Auto-Generate Nomor Referensi

### Format:
```
{PREFIX}-{YYYYMMDD}-{XXX}
```

### Prefix berdasarkan Reference Type:
- `work_order` → **WO**-20251021-001
- `purchase_order` → **PO**-20251021-001
- `stock` → **STK**-20251021-001
- `other` → **REF**-20251021-001

### Cara Kerja:
```javascript
const generateReferenceNumber = (referenceType) => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  
  const prefixMap = {
    work_order: 'WO',
    purchase_order: 'PO',
    stock: 'STK',
    other: 'REF'
  };
  
  const prefix = prefixMap[referenceType] || 'REF';
  return `${prefix}-${year}${month}${day}-${random}`;
};
```

### Kapan Di-Generate:
1. **Saat buka modal** - auto-generate dengan prefix "STK" (default)
2. **Saat ganti reference type** - auto-generate dengan prefix sesuai tipe
3. **Klik tombol refresh** - manual regenerate

---

## 📦 2. Auto-Generate Nomor Batch

### Format:
```
BATCH-{YYYYMMDD}-{XXXX}
```

### Contoh:
- **BATCH-20251021-0001**
- **BATCH-20251021-0567**
- **BATCH-20251021-9999**

### Cara Kerja:
```javascript
const generateBatchNumber = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  
  return `BATCH-${year}${month}${day}-${random}`;
};
```

### Kapan Di-Generate:
1. **Saat buka modal** - auto-generate
2. **Klik tombol refresh** - manual regenerate

---

## 🔄 3. Tombol Regenerate

Kedua field (Reference Number dan Batch Number) sekarang memiliki tombol **reload icon** (🔄) di sebelah kanan:

```jsx
<Input 
  placeholder="Auto-generated" 
  addonAfter={
    <ReloadOutlined 
      onClick={() => {
        const newBatch = generateBatchNumber();
        form.setFieldsValue({ batch_number: newBatch });
      }}
      style={{ cursor: 'pointer' }}
    />
  }
/>
```

### Fungsi:
- Klik icon reload untuk generate nomor baru
- Berguna jika user ingin nomor yang berbeda
- Tidak perlu tutup dan buka modal lagi

---

## 🐛 4. Debug untuk Materials/Products Kosong

### Masalah:
Dropdown "Item" kosong - tidak ada materials atau products yang muncul.

### Penyebab Potensial:
1. API response structure berbeda dari yang diharapkan
2. Data di database kosong
3. API endpoint bermasalah
4. Auth token tidak valid

### Solusi Debug yang Ditambahkan:

```javascript
const fetchMaterials = async () => {
  try {
    const response = await materialService.getAll({ limit: 1000 });
    console.log('Materials API Response:', response);
    const materialsData = response.data?.materials || response.data || [];
    console.log('Materials Data:', materialsData);
    setMaterials(Array.isArray(materialsData) ? materialsData : []);
  } catch (error) {
    console.error('Error fetching materials:', error);
    message.error('Gagal memuat data material');
  }
};
```

### Cara Cek:
1. Buka browser console (F12)
2. Klik "Buat Inspeksi Baru"
3. Lihat log di console:
   - **Materials API Response** - Response dari API
   - **Materials Data** - Data setelah di-parse
4. Cek apakah data kosong atau ada error

---

## 🎯 5. Cara Penggunaan Baru

### Langkah-langkah:

1. **Klik "Buat Inspeksi Baru"**
   - Modal terbuka
   - Nomor Batch & Reference Number **otomatis ter-generate**

2. **Pilih Tanggal Inspeksi** (wajib)

3. **Pilih Reference Type** (default: Stock)
   - Saat ganti tipe, nomor referensi akan **auto-update prefixnya**
   - WO untuk Work Order, PO untuk Purchase Order, dll

4. **Nomor Referensi & Batch Number**
   - Sudah terisi otomatis
   - Bisa di-edit manual jika perlu
   - Klik icon 🔄 untuk generate ulang

5. **Pilih Item Type** (Material/Product)

6. **Pilih Item** dari dropdown
   - Jika kosong → Cek console log untuk debug

7. **Isi Jumlah Diperiksa & Catatan**

8. **Tambah Item Inspeksi**
   - Pilih standar QC
   - Isi nilai terukur
   - Pilih hasil (Pass/Fail/N/A)

9. **Simpan**

---

## 🔍 Troubleshooting: Item Dropdown Kosong

### Step 1: Cek Console Log
```bash
# Buka browser console (F12)
# Look for:
Materials API Response: {...}
Materials Data: [...]
Products API Response: {...}
Products Data: [...]
```

### Step 2: Cek Database
```sql
-- Apakah ada data materials?
SELECT COUNT(*) FROM raw_materials;

-- Apakah ada data products?
SELECT COUNT(*) FROM products;
```

### Step 3: Cek API Endpoint Manual
```bash
# Test dengan curl/Postman
GET http://localhost:5000/api/materials?limit=1000
GET http://localhost:5000/api/products?limit=1000

# Cek response structure:
{
  "success": true,
  "data": {
    "materials": [...],  # atau langsung array?
    "pagination": {...}
  }
}
```

### Step 4: Cek Auth Token
```javascript
// Di browser console
localStorage.getItem('token')
// Pastikan ada token
```

### Step 5: Solusi Berdasarkan Hasil

#### Jika database kosong:
```bash
# Seed data materials dan products
cd backend
npm run seed
```

#### Jika API response berbeda:
```javascript
// Update parsing di frontend
// File: QCInspections.jsx
const materialsData = response.data?.materials || // Try this first
                      response.data?.data || // Then this
                      response.data || // Finally this
                      [];
```

#### Jika auth error:
```javascript
// Login ulang di frontend
// Atau restart backend
```

---

## 📝 Catatan Penting

### Backend (Sudah Ada):
- ✅ **Inspection Number** sudah auto-generate di backend
- ✅ Format: `QC-YYYYMMDD-XXXX`
- ✅ Sequential per hari

### Frontend (Baru Ditambahkan):
- ✅ **Reference Number** auto-generate di frontend
- ✅ **Batch Number** auto-generate di frontend
- ✅ Keduanya bisa di-regenerate
- ✅ User masih bisa edit manual

### Alasan Generate di Frontend:
1. **Flexibility** - User bisa ubah kapan saja
2. **UX** - Instant feedback tanpa API call
3. **Backend** - Inspection number tetap di-generate backend untuk keunikan

---

## ✅ Testing Checklist

- [ ] Buka modal → Cek batch & reference number terisi otomatis
- [ ] Ganti reference type → Cek prefix berubah
- [ ] Klik icon reload → Cek nomor berubah
- [ ] Pilih material → Cek dropdown terisi
- [ ] Pilih product → Cek dropdown terisi
- [ ] Submit form → Cek data tersimpan dengan benar
- [ ] Cek console log → Pastikan tidak ada error

---

## 🚀 Next Steps

1. **Test form di browser** - Cek auto-generate bekerja
2. **Cek console log** - Debug materials/products kosong
3. **Seed database** - Jika data kosong
4. **Submit test inspection** - Pastikan API berfungsi
5. **Verify data** - Cek di database

---

**Update:** 21 Oktober 2025
**Status:** ✅ IMPLEMENTED - Ready for testing
