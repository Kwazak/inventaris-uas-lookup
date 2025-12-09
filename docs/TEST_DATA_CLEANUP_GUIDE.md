# Test Data Cleanup Guide

## Overview
Setelah menjalankan test scripts (`test-po-qc-materials.js`, `test-products-crud.js`, dll), data test akan tersimpan di database. Guide ini menjelaskan cara membersihkan data test tersebut.

## Mengapa Data Test Tidak Auto-Delete?

Data test **tidak bisa** dihapus otomatis melalui API karena:

1. **Business Rules**:
   - Purchase Order dengan status `received` tidak bisa dihapus
   - Ini adalah proteksi data untuk workflow production

2. **Foreign Key Constraints**:
   - Material tidak bisa dihapus jika ada PO Items yang mereferensinya
   - Supplier tidak bisa dihapus jika ada PO yang mereferensinya
   - Database akan reject DELETE dengan error: `Cannot delete or update a parent row: a foreign key constraint fails`

3. **Missing Endpoints**:
   - QC Inspection delete endpoint belum diimplementasi dengan mysql2

## Solusi: Cleanup Script Otomatis

### 🚀 Cara Menggunakan

Jalankan script cleanup setelah testing:

```bash
node cleanup-test-data.js
```

### 📋 Apa yang Dilakukan Script?

Script akan menghapus data test dalam urutan yang benar:

```
1. QC Inspections (WHERE inspector_id = 1 OR notes LIKE '%Test%')
2. PO Items (via JOIN dengan purchase_orders)
3. Purchase Orders (WHERE notes LIKE '%Test%' OR created_by = 1)
4. Raw Materials (WHERE name LIKE '%Test%' OR sku LIKE 'MAT-%')
5. Suppliers (WHERE name LIKE '%Test%')
```

### ✅ Output Cleanup Script

```
╔══════════════════════════════════════════════════════════╗
║  CLEANUP TEST DATA                                       ║
║  Database: factory1_inventory                            ║
╚══════════════════════════════════════════════════════════╝

✅ Connected to database

📊 Current counts:
   - QC Inspections: 7
   - PO Items: 17
   - Purchase Orders: 17
   - Materials: 19
   - Suppliers: 20

⚠️  This will delete test data (suppliers/materials created by test scripts)
    Proceeding in 2 seconds...

🗑️  Deleting QC Inspections...
   ✅ Deleted 7 QC inspection(s)
🗑️  Deleting PO Items...
   ✅ Deleted 17 PO item(s)
🗑️  Deleting Purchase Orders...
   ✅ Deleted 17 purchase order(s)
🗑️  Deleting Materials...
   ✅ Deleted 18 material(s)
🗑️  Deleting Suppliers...
   ✅ Deleted 19 supplier(s)

📊 Final counts:
   - QC Inspections: 0 (was 7)
   - PO Items: 0 (was 17)
   - Purchase Orders: 0 (was 17)
   - Materials: 1 (was 19)
   - Suppliers: 1 (was 20)

╔══════════════════════════════════════════════════════════╗
║  ✅ CLEANUP COMPLETED                                    ║
╚══════════════════════════════════════════════════════════╝
```

## Manual Cleanup (Alternatif)

Jika ingin cleanup manual via SQL:

```sql
-- Delete in this order to avoid foreign key errors
DELETE FROM qc_inspections WHERE inspector_id = 1;
DELETE FROM po_items WHERE po_id IN (SELECT id FROM purchase_orders WHERE created_by = 1);
DELETE FROM purchase_orders WHERE created_by = 1;
DELETE FROM raw_materials WHERE sku LIKE 'MAT-%';
DELETE FROM suppliers WHERE name LIKE '%Test%';
```

## Workflow Testing yang Baik

### Before Testing:
```bash
# Optional: Clean database terlebih dahulu
node cleanup-test-data.js
```

### Run Tests:
```bash
# Test PO & QC workflow
node test-po-qc-materials.js

# Test Products CRUD
node test-products-crud.js

# Test Semi-Finished CRUD
node test-semi-finished-crud.js
```

### After Testing:
```bash
# Cleanup test data
node cleanup-test-data.js
```

## Kriteria Data Test

Script cleanup akan menghapus data dengan kriteria:

| Table | Kriteria Penghapusan |
|-------|---------------------|
| qc_inspections | `inspector_id = 1` OR `notes LIKE '%Test%'` |
| po_items | Via JOIN dengan PO yang akan dihapus |
| purchase_orders | `notes LIKE '%Test%'` OR `created_by = 1` |
| raw_materials | `name LIKE '%Test%'` OR `sku LIKE 'MAT-%'` |
| suppliers | `name LIKE '%Test%'` |

## Safety Features

1. **2-Second Delay**: Script memberikan waktu 2 detik untuk cancel (Ctrl+C)
2. **Before/After Counts**: Menampilkan jumlah data sebelum dan sesudah cleanup
3. **Detailed Output**: Menampilkan berapa banyak rows yang dihapus per table
4. **Correct Order**: Menghapus dalam urutan yang aman (child → parent)

## Database Schema Dependencies

```
suppliers (parent)
    ↓ (ON DELETE RESTRICT)
purchase_orders
    ↓
po_items → raw_materials (RESTRICT)
    ↓
qc_inspections
```

## Troubleshooting

### Error: Cannot delete parent row
**Penyebab**: Ada child records yang masih mereferensi parent
**Solusi**: Gunakan cleanup script yang sudah menangani urutan delete yang benar

### Error: QC delete endpoint not implemented
**Penyebab**: QC Inspection delete controller belum migrate ke mysql2
**Solusi**: Cleanup script langsung menghapus via SQL, tidak perlu endpoint

### Data Test Masih Ada
**Penyebab**: Kriteria cleanup tidak match dengan data yang dibuat
**Solusi**: 
1. Check data test mengikuti naming convention: 
   - Supplier: nama harus include "Test"
   - Material: SKU harus format "MAT-[timestamp]"
   - PO: notes harus include "Test" atau created_by = 1
2. Atau gunakan manual SQL cleanup dengan ID spesifik

## Best Practices

1. ✅ **Selalu cleanup setelah testing**
2. ✅ **Gunakan naming convention untuk test data**:
   - Supplier name: "Test Supplier [timestamp]"
   - Material SKU: "MAT-[timestamp]"
   - PO notes: Include "Test" keyword
3. ✅ **Run cleanup sebelum commit code**
4. ✅ **Jangan test di production database**
5. ✅ **Review counts sebelum cleanup untuk verify data test**

## Related Files

- **cleanup-test-data.js** - Main cleanup script
- **test-po-qc-materials.js** - Test script untuk PO & QC workflow
- **test-products-crud.js** - Test script untuk Products CRUD
- **test-semi-finished-crud.js** - Test script untuk Semi-Finished CRUD

## Database Connection

Script menggunakan environment variables atau default values:

```javascript
{
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Kwazak_290906',
  database: process.env.DB_FACTORY_NAME || 'factory1_inventory',
  port: process.env.DB_PORT || 3306
}
```

---

**Last Updated**: 2024-11-02
**Status**: ✅ Working - All cleanup operations successful
