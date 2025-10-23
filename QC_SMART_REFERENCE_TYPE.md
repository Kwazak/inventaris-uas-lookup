# 🔄 QC Inspection Form - Smart Reference Type Logic

## 📋 Update Summary

**Date:** October 21, 2025  
**Feature:** Auto-select Item Type based on Reference Type  
**File:** `frontend/src/pages/qc/QCInspections.jsx`

---

## 🎯 Business Logic

### **Tipe Referensi (Reference Type) Explained:**

| Tipe Referensi | Asal Item | Item Type | Contoh Use Case |
|----------------|-----------|-----------|-----------------|
| **Work Order** | Hasil Produksi | **Product** (Auto) | Sandal selesai diproduksi, perlu QC sebelum masuk gudang |
| **Purchase Order** | Pembelian dari Supplier | **Material** (Auto) | Kulit diterima dari supplier, perlu QC sebelum digunakan |
| **Stock** | Inventory/Gudang | Material/Product (Manual) | Cek berkala item yang sudah ada di gudang |
| **Lainnya** | Ad-hoc/Khusus | Material/Product (Manual) | Inspeksi spot check atau permintaan khusus |

---

## ✅ What Changed

### **1. Auto-Select Item Type**

**Before:**
- User harus pilih "Tipe Item" manual untuk semua reference type
- Tidak ada guidance

**After:**
- **Work Order** → Otomatis pilih **"Product"** (field disabled)
- **Purchase Order** → Otomatis pilih **"Material"** (field disabled)
- **Stock/Other** → User bisa pilih manual (field enabled)

### **2. Updated UI/UX**

#### **Info Alert (Top of Form):**
```
Tipe Referensi:
• Work Order: Inspeksi produk hasil produksi → Item otomatis Product
• Purchase Order: Inspeksi bahan baku dari supplier → Item otomatis Material
• Stock: Inspeksi item yang sudah ada di gudang → Pilih Material atau Product
• Lainnya: Inspeksi ad-hoc → Pilih Material atau Product
```

#### **Tipe Item Field:**
- Added tooltip: "Work Order = Product, Purchase Order = Material, Stock/Other = Pilih manual"
- Labels updated: "Material (Bahan Baku)" dan "Product (Hasil Produksi)"
- Field disabled saat WO/PO dipilih

#### **Item Dropdown:**
- Dynamic label: "Pilih Material" atau "Pilih Product"
- Dynamic placeholder berdasarkan item type
- Better "No Data" message dengan instruction

---

## 🔧 Technical Implementation

### **Function: handleReferenceTypeChange**

```javascript
const handleReferenceTypeChange = (value) => {
  const newReferenceNumber = generateReferenceNumber(value);
  
  // Auto-set item type based on reference type
  let autoItemType = null;
  if (value === 'work_order') {
    autoItemType = 'product';  // WO → Product
  } else if (value === 'purchase_order') {
    autoItemType = 'material';  // PO → Material
  }
  // Stock dan Other tetap bisa pilih manual
  
  const updates = { reference_number: newReferenceNumber };
  
  if (autoItemType) {
    updates.item_type = autoItemType;
    setSelectedItemType(autoItemType);
    setSelectedItemId(null);
    updates.item_id = undefined;
    updates.items = [];
  }
  
  form.setFieldsValue(updates);
};
```

### **Key Logic:**
1. Generate nomor referensi sesuai tipe (WO-xxx, PO-xxx, STK-xxx)
2. Jika WO → set item_type = 'product'
3. Jika PO → set item_type = 'material'
4. Jika Stock/Other → biarkan user pilih manual
5. Clear item selection dan inspection items saat ganti type

---

## 📊 User Flow Examples

### **Example 1: Work Order Inspection**

**Scenario:** Selesai produksi 100 unit Sandal Pria, perlu QC

**Steps:**
1. Klik "Buat Inspeksi Baru"
2. **Pilih Tipe Referensi:** "Work Order"
   - ✅ Nomor Referensi: `WO-20251021-001` (auto-generated)
   - ✅ Tipe Item: **Product** (auto-selected, disabled)
3. **Pilih Item:** "PRD-SENDAL-001 - Sandal Pria Casual"
4. **Isi data:** Batch number, quantity, dll
5. **Tambah inspection items** dengan standar QC
6. Submit

**Result:** Inspection created untuk product hasil produksi

---

### **Example 2: Purchase Order Inspection**

**Scenario:** Terima 500kg kulit dari supplier, perlu QC

**Steps:**
1. Klik "Buat Inspeksi Baru"
2. **Pilih Tipe Referensi:** "Purchase Order"
   - ✅ Nomor Referensi: `PO-20251021-002` (auto-generated)
   - ✅ Tipe Item: **Material** (auto-selected, disabled)
3. **Pilih Item:** "RM-KULIT-001 - Kulit Sintetis Grade A"
4. **Isi data:** Batch number, quantity, dll
5. **Tambah inspection items** dengan standar QC
6. Submit

**Result:** Inspection created untuk material dari supplier

---

### **Example 3: Stock Inspection**

**Scenario:** Inspeksi berkala item di gudang

**Steps:**
1. Klik "Buat Inspeksi Baru"
2. **Pilih Tipe Referensi:** "Stock"
   - ✅ Nomor Referensi: `STK-20251021-003` (auto-generated)
   - ⏳ Tipe Item: **Enabled** (user pilih manual)
3. **Pilih Tipe Item:** Material atau Product (sesuai kebutuhan)
4. **Pilih Item:** Dari dropdown
5. **Isi data:** Batch number, quantity, dll
6. Submit

**Result:** Inspection created untuk stock check

---

## 🎨 UI Changes Summary

### **Before:**
```
Tipe Referensi: [Dropdown]
Tipe Item: [Dropdown] ← Selalu enabled
Item: [Dropdown]
```

### **After:**
```
Tipe Referensi: [Dropdown] ← Trigger auto-select
  ↓ (jika WO/PO)
Tipe Item: [Dropdown - DISABLED] ← Auto-filled & locked
  ↓
Item: [Dropdown - Filtered] ← Hanya materials ATAU products
```

---

## 🧪 Testing Checklist

### Test Case 1: Work Order → Product
- [ ] Select "Work Order" → Tipe Item = "Product" (disabled)
- [ ] Reference Number prefix = "WO-"
- [ ] Item dropdown hanya show products (5 items)
- [ ] Cannot change Tipe Item

### Test Case 2: Purchase Order → Material
- [ ] Select "Purchase Order" → Tipe Item = "Material" (disabled)
- [ ] Reference Number prefix = "PO-"
- [ ] Item dropdown hanya show materials (5 items)
- [ ] Cannot change Tipe Item

### Test Case 3: Stock → Manual Select
- [ ] Select "Stock" → Tipe Item enabled
- [ ] Reference Number prefix = "STK-"
- [ ] Can change Tipe Item to Material or Product
- [ ] Dropdown updates accordingly

### Test Case 4: Other → Manual Select
- [ ] Select "Lainnya" → Tipe Item enabled
- [ ] Reference Number prefix = "REF-"
- [ ] Can change Tipe Item to Material or Product
- [ ] Dropdown updates accordingly

### Test Case 5: Switch Between Types
- [ ] Start with "Stock" → Select Material → Select item
- [ ] Change to "Work Order"
- [ ] Verify: Tipe Item changes to Product, item cleared
- [ ] Change back to "Stock"
- [ ] Verify: Tipe Item enabled again

---

## 💡 Why This Improvement?

### **Problem Before:**
1. ❌ User confused: "Tipe referensi itu apa?"
2. ❌ No guidance on what item type to use
3. ❌ Can mistakenly select Material for Work Order
4. ❌ Can mistakenly select Product for Purchase Order
5. ❌ Logic inconsistency with business process

### **Benefits After:**
1. ✅ Clear explanation in info alert
2. ✅ Auto-select prevents mistakes
3. ✅ Matches real business flow:
   - WO produces products
   - PO receives materials
4. ✅ Faster data entry (one less click)
5. ✅ Better UX with tooltips and labels
6. ✅ Dropdown shows only relevant items

---

## 🚀 Additional Enhancements

### **Future Improvements (Optional):**

1. **Link to WO/PO:**
   - Fetch actual WO/PO from system
   - Pre-fill item based on WO/PO data
   - Auto-populate quantity

2. **Batch Number from WO:**
   - If reference type = WO, fetch batch from work order
   - If reference type = PO, fetch batch from PO receiving

3. **Smart Standards:**
   - Auto-suggest QC standards based on item selected
   - Pre-populate inspection items with default standards

4. **Validation:**
   - Verify reference number exists in system
   - Check if item matches the actual WO/PO item

---

## 📝 User Documentation

Add to user guide:

### **Membuat Inspeksi QC**

**1. Pilih Tipe Referensi:**
- **Work Order (WO):** Untuk produk yang baru selesai diproduksi
  - Sistem otomatis memilih "Product"
  - Pilih produk yang baru diproduksi
- **Purchase Order (PO):** Untuk bahan baku yang baru diterima
  - Sistem otomatis memilih "Material"
  - Pilih material yang diterima dari supplier
- **Stock:** Untuk inspeksi item yang sudah ada di gudang
  - Pilih Material atau Product sesuai kebutuhan
- **Lainnya:** Untuk inspeksi khusus/ad-hoc
  - Pilih Material atau Product sesuai kebutuhan

**2. Field Otomatis:**
- Nomor Referensi: Auto-generated dengan prefix sesuai tipe (WO-/PO-/STK-/REF-)
- Nomor Batch: Auto-generated dengan format BATCH-YYYYMMDD-XXXX
- Tipe Item: Auto-select untuk WO dan PO

**3. Isi Data Inspeksi:**
- Tanggal inspeksi
- Pilih item (material/product)
- Jumlah yang diinspeksi
- Tambah item inspeksi dengan standar QC
- Submit

---

## ✅ Implementation Status

- ✅ Auto-select logic implemented
- ✅ UI updated with tooltips
- ✅ Info alert added with explanation
- ✅ Field labels improved
- ✅ Dropdown placeholders updated
- ✅ Disabled state for WO/PO
- ✅ Import QuestionCircleOutlined icon
- ⏳ Testing required
- ⏳ User documentation to be updated

---

**Updated by:** Assistant  
**Date:** October 21, 2025  
**Status:** ✅ IMPLEMENTED - Ready for testing
