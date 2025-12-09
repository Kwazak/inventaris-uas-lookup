# ✅ Supplier Form - Tombol Tunggal untuk Buat Supplier & Material

## 📋 Perubahan

### Sebelumnya
- **2 Tombol Terpisah**:
  1. "Tambahkan Material ke Daftar" - untuk menambahkan material ke tabel preview
  2. "Buat Supplier" - untuk membuat supplier dengan materials yang sudah di preview

### Sekarang
- **1 Tombol Saja**: "Buat Supplier & Tambahkan Material"
  - Langsung membuat material baru (jika toggle ON) atau mengambil material existing (toggle OFF)
  - Menambahkan material tersebut ke daftar
  - Membuat supplier dengan semua materials sekaligus

## 🎯 Cara Kerja

### Workflow Baru:

#### Opsi 1: Dengan Material Baru (Toggle ON)
1. ✅ Isi form supplier (nama, kontak, alamat)
2. ✅ **Toggle ON** "Pilih dari Material yang Ada"
3. ✅ Isi form material baru:
   - SKU (wajib)
   - Nama Material (wajib)
   - Kategori (opsional)
   - Unit (wajib)
   - Harga (wajib)
   - Stok Awal (wajib)
   - Stok Minimum (wajib)
4. ✅ Isi harga & terms dari supplier:
   - Harga dari Supplier
   - Mata Uang (IDR/USD)
   - Lead Time (hari)
   - Min Order
   - Catatan
5. ✅ Klik **"Buat Supplier & Tambahkan Material"**
   - ✅ Material baru dibuat ke database
   - ✅ Supplier dibuat
   - ✅ Material di-link ke supplier dengan harga khusus

#### Opsi 2: Dengan Material Existing (Toggle OFF)
1. ✅ Isi form supplier
2. ✅ **Toggle OFF** "Pilih dari Material yang Ada"
3. ✅ Pilih material dari dropdown
4. ✅ Isi harga & terms dari supplier
5. ✅ Klik **"Buat Supplier & Tambahkan Material"**
   - ✅ Supplier dibuat
   - ✅ Material existing di-link ke supplier

#### Opsi 3: Supplier Tanpa Material (Opsional)
1. ✅ Isi form supplier
2. ✅ **Kosongkan form material** (jangan pilih/isi apapun)
3. ✅ Klik tombol → Akan muncul warning: "Tambahkan minimal 1 material atau isi form material di atas"

## 💡 Fitur Helper Text

Terdapat info box biru di bawah form material yang menjelaskan:
- **Toggle ON**: "Material baru akan dibuat otomatis saat Anda klik tombol 'Buat Supplier & Tambahkan Material' di bawah"
- **Toggle OFF (sudah ada material di tabel)**: "Material yang dipilih akan ditambahkan ke daftar saat Anda klik tombol 'Buat Supplier & Tambahkan Material'"
- **Toggle OFF (belum ada material)**: "Pilih material atau aktifkan toggle untuk membuat material baru"

## 🎨 UI Changes

### Tombol Submit
- **Size**: Large (lebih besar dari sebelumnya)
- **Icon**: Plus icon (⊕)
- **Label Dynamic**: 
  - Tanpa material di tabel: "Buat Supplier & Tambahkan Material"
  - Dengan material di tabel: "Buat Supplier & Tambahkan Material (N+1)"
    - N = jumlah material yang sudah ada di tabel preview
    - +1 = material yang sedang diisi di form
- **Loading State**: Shows loading spinner saat membuat material baru

### Tabel Preview Material
- Tetap ada untuk menampilkan materials yang sudah ditambahkan (dari klik sebelumnya)
- User bisa hapus material dari tabel jika salah

## 🔧 Backend Changes

### `apps/factory1-backend/src/controllers/suppliers.js`

#### Function: `createSupplier`
**Fitur baru**:
- ✅ Accept `materials` array di request body
- ✅ Transaction support untuk atomic operation
- ✅ Loop untuk insert ke `supplier_materials` table
- ✅ Validation untuk setiap material (check if exists)
- ✅ Return message dengan jumlah materials yang ditambahkan

**Contoh Response**:
```json
{
  "success": true,
  "message": "Supplier created successfully with 2 material(s)",
  "data": {
    "id": 14,
    "name": "Pemasok Test",
    "contact": "Budi Santoso",
    ...
  }
}
```

## 🧪 Testing

### Manual Test (Browser)
1. Buka http://localhost:3000
2. Login dengan admin/admin123
3. Go to Manajemen → Pemasok → Tambah Pemasok
4. Isi form supplier
5. Toggle ON untuk material baru
6. Isi semua field material
7. Klik "Buat Supplier & Tambahkan Material"
8. ✅ Verify: Supplier created
9. ✅ Verify: Material created
10. ✅ Verify: Relationship exists

### Automated Test
```bash
node test-complete-supplier-creation.js
```

**Expected Output**:
```
✅ Material created: ID: 31, SKU: TEST-SUPPLIER-xxx
✅ Supplier created: ID: 14, Name: Pemasok Test xxx
✅ Supplier has 1 material(s):
   - Name: Material dari Pemasok Baru
   - Price: IDR 24,000.00
   - Lead Time: 7 days
```

## 📊 Database Schema

### Tables Involved:

1. **`suppliers`** - Data pemasok
2. **`raw_materials`** - Data bahan baku
3. **`supplier_materials`** - Junction table (many-to-many)
   - `supplier_id` → suppliers.id
   - `material_id` → raw_materials.id
   - `price` - Harga khusus dari supplier ini
   - `currency` - IDR/USD
   - `lead_time_days` - Waktu pengiriman
   - `minimum_order_qty` - Minimum order
   - `notes` - Catatan khusus

## ✅ Kesimpulan

**Workflow lebih streamlined**:
- ❌ Sebelumnya: Isi material → Klik "Tambahkan" → Isi supplier → Klik "Buat"
- ✅ Sekarang: Isi supplier & material → Klik 1x langsung jadi!

**User Experience lebih baik**:
- Lebih cepat (1 klik vs 2 klik)
- Lebih jelas (helper text menjelaskan apa yang akan terjadi)
- Lebih visual (tombol size large, icon, label dynamic)

**Data Integrity terjaga**:
- Transaction support di backend
- Rollback otomatis jika ada error
- Validation untuk setiap material
