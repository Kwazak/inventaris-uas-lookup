# Alur Lengkap Inventory Management Factory 2

## 📦 Material & Product Flow

### 1. **Boots (Produk Jadi dari Factory 1)**

```
FACTORY 1
    ↓ produces boots
Inter-Factory Transfers
    ↓ create transfer
    ↓ approve & ship
FACTORY 2
    ↓
Menu: Inter-Factory > Receive Boots (F1)
    ↓ receive boot transfer
Backend AUTO:
    ↓ insert to inter_factory_inventory (tracking)
    ↓ insert/update to products (finished goods)
    ↓
Lihat di: Inventory > Products ✅
    ↓
Siap dijual di POS
```

**Flow Detail:**
1. Factory 1 buat transfer boot di **Inter-Factory Transfers**
2. Factory 2 approve transfer
3. Factory 2 buka **Inter-Factory > Receive Boots**
4. Klik "Receive Boots from Factory 1"
5. Isi SKU, quantity, dll
6. Submit → Boot **otomatis masuk ke Products**
7. Boot langsung muncul di **Inventory > Products**
8. Siap dijual!

---

### 2. **Uppers (Bahan Baku - via PO)**

```
SUPPLIER
    ↓ supplies upper components
FACTORY 2
    ↓
Menu: Transactions > Purchase Orders
    ↓ create PO for uppers
    ↓ receive PO
Backend AUTO:
    ↓ insert/update to raw_materials (category='upper_component')
    ↓
Lihat di: Inventory > Materials ✅
    ↓
Siap untuk assembly
```

**Flow Detail:**
1. Factory 2 buat **Purchase Order** untuk upper
2. Pilih supplier yang supply upper components
3. Receive PO → Upper masuk ke **Materials (Bahan Baku)**
4. Upper muncul di **Inventory > Materials**
5. Siap dipakai untuk assembly sandal

---

### 3. **Bottoms (Bahan Baku - via PO)**

```
SUPPLIER
    ↓ supplies rubber/sole
FACTORY 2
    ↓
Menu: Transactions > Purchase Orders
    ↓ create PO for bottoms
    ↓ receive PO
Backend AUTO:
    ↓ insert/update to raw_materials
    ↓
Lihat di: Inventory > Materials ✅
    ↓
Siap untuk assembly
```

**Flow Detail:**
1. Factory 2 buat **Purchase Order** untuk bottom material
2. Pilih supplier (rubber, sole, dll)
3. Receive PO → Bottom masuk ke **Materials**
4. Siap dipakai untuk assembly sandal

---

### 4. **Sandals (Produksi/Assembly)**

```
FACTORY 2 Materials:
├─ Upper (from PO)
└─ Bottom (from PO)
    ↓
Menu: Transactions > Pesanan Produksi
    ↓ create production order
    ↓ select upper + bottom
Backend:
    ↓ create assembly_orders (status='planned')
    ↓
User: Click "Start Assembly"
Backend:
    ↓ deduct upper from raw_materials
    ↓ deduct bottom from raw_materials
    ↓ status='in_progress'
    ↓
User: Click "Complete Assembly"
Backend:
    ↓ insert/update to products (finished goods)
    ↓ source_type='assembly'
    ↓ status='completed'
    ↓
Lihat di: Inventory > Products ✅
    ↓
Siap dijual di POS
```

**Flow Detail:**
1. Pastikan ada stock upper & bottom di **Materials**
2. Buka **Transactions > Pesanan Produksi**
3. Klik "Create Production Order"
4. Isi:
   - Final product SKU (e.g., SANDAL-RED-001)
   - Final product name
   - Quantity
   - Select **Upper Material** (category=upper_component)
   - Select **Bottom Material**
5. Submit → Order created (status=**planned**)
6. Klik "Start" → Materials **dideduct** dari stock (status=**in_progress**)
7. Klik "Complete" → Sandal **dibuat di Products** (status=**completed**)
8. Sandal muncul di **Inventory > Products**
9. Siap dijual!

---

## 📊 Inventory Locations

### **Inventory > Materials** (Bahan Baku)
Berisi:
- ✅ Uppers (dari PO, category='upper_component')
- ✅ Bottoms (dari PO, rubber/sole/dll)
- ✅ Bahan baku lainnya (leather, fabric, dll)

### **Inventory > Products** (Produk Jadi)
Berisi:
- ✅ Boots (dari Factory 1, source='inter_factory_transfer')
- ✅ Sandals (hasil assembly, source='assembly')
- ✅ Produk lokal lainnya (source='local_production')

### **Inter-Factory > Receive Boots**
Fungsi:
- Receive boots yang sudah dikirim dari Factory 1
- Auto-add ke Products
- Tracking via inter_factory_inventory table

---

## 🔄 Summary Alur Lengkap

### Boots (Simple):
```
F1 → Transfer → F2 Receive → Products → POS
```

### Sandals (Complex):
```
Supplier → PO Upper → Materials
                ↓
Supplier → PO Bottom → Materials
                ↓
        Assembly Order
                ↓
        Start (deduct)
                ↓
        Complete → Products → POS
```

---

## ✅ Keuntungan Alur Ini:

1. **Konsisten**: Semua bahan baku di Materials (baik upper maupun bottom)
2. **Terpisah**: Boots langsung jadi produk, tidak tercampur dengan bahan baku
3. **Jelas**: Upper via PO (seperti material normal), Boot via Transfer (produk jadi)
4. **Flexible**: Bisa order upper dari supplier mana saja via PO
5. **Trackable**: Source tracking jelas (inter_factory vs assembly vs local)

---

## 📋 Menu Structure

```
Inventory
├─ Materials ← Uppers, Bottoms, bahan baku lainnya
└─ Products  ← Boots, Sandals, produk jadi lainnya

Transactions
├─ Purchase Orders ← Order uppers & bottoms
├─ Pesanan Produksi ← Assembly sandals
└─ Sales Orders ← Jual boots & sandals

Inter-Factory
├─ Transfers ← Kirim/terima transfer F1↔F2
└─ Receive Boots (F1) ← Terima boots dari F1 → auto ke Products
```

---

## 🎯 Key Points:

1. **Upper = Bahan Baku** → Order via **PO** → Masuk ke **Materials**
2. **Boot = Produk Jadi** → Terima dari **F1** → Masuk ke **Products**
3. **Bottom = Bahan Baku** → Order via **PO** → Masuk ke **Materials**
4. **Sandal = Hasil Produksi** → Assembly → Masuk ke **Products**

Sudah jelas dan konsisten! 🎉
