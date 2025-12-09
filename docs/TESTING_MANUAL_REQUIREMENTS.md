# MANUAL TESTING GUIDE - Requirements Validation
## Sesuai Alur Factory 1 & Factory 2

### ✅ COMPLETED: Automated Setup (Phase 1)

Test script `test-complete-flow-requirements.js` telah berhasil membuat:

**Factory 1 Data:**
- ✅ Supplier: PT Test Supplier
- ✅ Material: Canvas Test Material (stock: 100 dari PO yang diterima)
- ✅ Products:
  - Boot Product (BOOT-TEST-xxx)
  - Upper Sandal (UPPER-TEST-xxx)
- ✅ BOM: Boot & Upper sudah punya BOM dengan Canvas material
- ✅ Work Orders:
  - Boot WO (10 pcs planned)
  - Upper WO (20 pcs planned)

---

## 📋 MANUAL TESTING CHECKLIST

### **FACTORY 1 - Manufacturing Flow**

#### **Test 1: Work Order Production → QC**

**Langkah:**
1. Buka UI Factory 1 → Work Orders
2. Pilih **Boot WO** → Click "Start"
3. Ubah status jadi "In Progress"
4. Click "Complete Production"
   - Quantity produced: 10
   - Notes: "Test boot production"
   
**Expected Results:**
- ✅ WO status = "completed"
- ✅ QC Inspection auto-created untuk Boot WO
- ✅ Status inspection = "pending"

5. Buka QC Inspections
6. Pilih inspection untuk Boot WO
7. Click "Approve"

**Expected Results:**
- ✅ Boot masuk ke **Products** (bukan Semi-Finished Goods)
- ✅ Stock Boot = 10
- ✅ `product_type` = 'finished'

---

#### **Test 2: Upper Sandal Production → Semi-Finished Goods**

**Langkah:**
1. Buka Work Orders → Pilih **Upper WO**
2. Start → Complete Production (20 pcs)
3. Buka QC Inspections → Approve inspection Upper WO

**Expected Results:**
- ✅ Upper masuk ke **Semi-Finished Goods** (auto-detect oleh controller)
- ✅ `product_type` = 'semi_finished'
- ✅ Stock Upper = 20
- ✅ Menu "Semi-Finished Goods" muncul di sidebar Factory 1

4. Buka menu **Inventory → Semi-Finished Goods**

**Verify:**
- ✅ Page title: "Semi-Finished Goods Management"
- ✅ Upper Sandal terlihat di tabel
- ✅ Statistics card shows total semi-finished products
- ✅ Tidak ada Boot di halaman ini (Boot adalah finished product)

---

#### **Test 3: QC Defect Actions (Rework / Waste)**

**Setup:**
1. Buat WO baru untuk Upper (quantity: 5)
2. Complete production → Create QC Inspection
3. Click "Reject" dengan defects:
   - Material: 2 pcs
   - Size/Fit: 1 pcs

**Test Rework:**
1. Buka QC → Defects
2. Pilih defect "Material" (2 pcs)
3. Click tombol **"Rework"**

**Expected Results:**
- ✅ Defect status = 'in_progress'
- ✅ `action_taken` = 'rework'
- ✅ Tombol Rework/Waste menghilang (sudah ada action)
- ✅ Badge "Rework" muncul di kolom Action

**Test Waste:**
1. Pilih defect "Size/Fit" (1 pcs)
2. Click tombol **"Waste"**

**Expected Results:**
- ✅ Defect status = 'in_progress'
- ✅ `action_taken` = 'waste'
- ✅ Badge "Waste" muncul di kolom Action
- ✅ Stock tidak bertambah (material discarded)

---

#### **Test 4: Return to Supplier**

**Setup:**
1. Buat PO baru → Approve → Receive
2. Buat QC Inspection untuk material → Reject dengan defect
3. Defect reason: "Material rusak" (5 pcs)

**Test Return Creation:**
1. Buka Inventory → Return to Supplier
2. Click "Create Return"
3. Isi form:
   - Select defect yang tadi dibuat
   - Quantity: 5
   - Reason: "Material tidak sesuai spesifikasi"
4. Submit

**Expected Results:**
- ✅ Return number auto-generated: RN-20250428-0001
- ✅ Stock material berkurang 5 pcs (deduction immediate)
- ✅ Status: "pending"
- ✅ Return muncul di table dengan info material & supplier

**Test Return Lifecycle:**
1. Update status: pending → approved
2. Update status: approved → shipped
3. Update status: shipped → received
4. Update status: received → resolved

**Verify:**
- ✅ Timeline history tercatat
- ✅ Setiap status change tersimpan
- ✅ Defect reference terhubung dengan benar

---

### **FACTORY 2 - Assembly & Sales Flow**

#### **Test 5: Transfer Boot dari F1 → F2**

**Langkah:**
1. **Factory 1 UI** → Inter-Factory Transfer
2. Create Transfer:
   - Destination: Factory 2
   - Product: Boot (10 pcs)
   - Transfer date: Today
3. Submit transfer

**Expected Results (F1):**
- ✅ Transfer status = "pending"
- ✅ Stock Boot tetap 10 (belum dikurangi)

4. **Factory 2 UI** → Inter-Factory Transfers
5. Pilih transfer yang masuk → Click **"Receive"**

**Expected Results (F2):**
- ✅ Transfer status = "completed"
- ✅ Boot langsung masuk **Products** (tidak lewat QC)
- ✅ Stock Boot di F2 = 10
- ✅ Category: "boot"

---

#### **Test 6: Transfer Upper dari F1 → F2 (dengan QC)**

**Langkah:**
1. **Factory 1 UI** → Transfer Upper Sandal (20 pcs) ke F2
2. **Factory 2 UI** → Receive transfer

**Expected Results:**
- ✅ QC Inspection auto-created untuk Upper
- ✅ Reference type: "inter_factory_transfer"
- ✅ Status: "pending"
- ✅ Upper belum masuk raw_materials (tunggu QC approve)

**Test QC Approval - Upper:**
1. F2 → QC Inspections → Pilih inspection Upper
2. Click **"Approve"**

**Expected Results:**
- ✅ Upper masuk **Raw Materials** (bukan Products!)
- ✅ Category: "upper_component"
- ✅ Stock Upper di raw_materials = 20
- ✅ Bisa digunakan untuk assembly

**Test QC Rejection - Upper:**
(Setup: Transfer Upper lagi 5 pcs dari F1)
1. F2 → QC Inspections → Reject inspection
2. Reason: "Kualitas jahitan buruk"

**Expected Results:**
- ✅ Inter-factory transfer auto-created (return to F1)
- ✅ Direction: F2 → F1
- ✅ Status: "pending"
- ✅ Upper tidak masuk raw_materials F2
- ✅ F1 bisa receive transfer return

---

#### **Test 7: Assembly Order → Assembly QC**

**Setup:**
1. Pastikan F2 punya:
   - Boot di raw_materials (10 pcs) dari transfer
   - Upper di raw_materials (20 pcs) dari transfer + QC approval

**Langkah:**
1. F2 → Assembly Orders → Create Assembly
2. Isi form:
   - Bottom Material: Boot (quantity: 10)
   - Upper Material: Upper Sandal (quantity: 10)
   - Output product: Final Sandal
3. Submit

**Expected Results:**
- ✅ Assembly order created
- ✅ Status: "pending"
- ✅ Stock belum berkurang

4. Click "Start Assembly"

**Verify:**
- ✅ Status = "in_progress"
- ✅ Stock Boot -10
- ✅ Stock Upper -10

5. Click "Complete Assembly"

**Expected Results (KEY IMPLEMENTATION):**
- ✅ Status = "qc_pending" (BUKAN "completed"!)
- ✅ QC Inspection auto-created untuk assembly order
- ✅ Reference type: "assembly_order"
- ✅ Quantity: 10 pcs

---

#### **Test 8: Assembly QC Approval**

**Langkah:**
1. F2 → QC Inspections
2. Pilih inspection assembly order
3. Click **"Approve"**

**Expected Results (KEY IMPLEMENTATION):**
- ✅ Assembly order status = "completed"
- ✅ Final Sandal masuk **Products** (ready for sale)
- ✅ Stock Final Sandal = 10
- ✅ Category: "sandal"
- ✅ Bisa dibuat sales order

---

#### **Test 9: Assembly QC Rejection**

**Setup:**
1. Create assembly order lagi (5 pcs)
2. Start → Complete

**Langkah:**
1. F2 → QC Inspections → Pilih assembly QC
2. Click **"Reject"**
3. Add defects:
   - Glue issue: 3 pcs
   - Alignment: 2 pcs

**Expected Results:**
- ✅ Assembly order status tetap "qc_pending"
- ✅ Final Sandal TIDAK masuk Products
- ✅ Defects tercatat
- ✅ Bisa rework assembly

---

## 🎯 SUMMARY TESTING

### **HIGH PRIORITY Features**

| Feature | Test Status | Result |
|---------|-------------|--------|
| **Assembly QC Flow** | Test 7 & 8 | ✅ Auto-create QC, approve → products |
| **Semi-Finished Goods** | Test 2 | ✅ Auto-detect, separate page, menu |
| **Defect Actions** | Test 3 | ✅ Rework/Waste buttons work |

### **MEDIUM PRIORITY Features**

| Feature | Test Status | Result |
|---------|-------------|--------|
| **Return to Supplier** | Test 4 | ✅ Full workflow, stock deduction |
| **Upper Sandal QC (F2)** | Test 6 | ✅ QC on receive, approve→raw_materials |

---

## 🚀 Quick Test Execution

### **Automated Data Setup**
```bash
node test-complete-flow-requirements.js
```

### **Manual Testing**
1. Login to Factory 1 UI
2. Ikuti Test 1 - Test 4 (F1 Manufacturing)
3. Login to Factory 2 UI  
4. Ikuti Test 5 - Test 9 (F2 Assembly & Sales)

---

## 📌 Expected Final State

**Factory 1:**
- Products: Boot (stock tersisa setelah transfer)
- Semi-Finished Goods: Upper Sandal (stock tersisa)
- Return to Supplier: Minimal 1 return record

**Factory 2:**
- Raw Materials: Boot, Upper (dari transfer)
- Products: Final Sandal (dari assembly yang approved)
- QC Inspections: Upper QC, Assembly QC

---

## ⚠️ Troubleshooting

### **Issue: Semi-Finished Goods menu tidak muncul**
- Pastikan Factory 1 dipilih (check factory context)
- Menu hanya muncul di F1

### **Issue: Assembly tidak create QC**
- Check `assemblyController.js` line ~210
- Pastikan `createQCInspection()` dipanggil setelah complete

### **Issue: Upper masuk Products (bukan raw_materials) di F2**
- Check `qcController.js` approval handler
- Harus detect `reference_type === 'inter_factory_transfer'`

### **Issue: Return to Supplier tidak kurangi stock**
- Check `returnToSupplierController.js` createReturn()
- Harus ada `updateStock()` sebelum create record

---

**Testing Date:** ${new Date().toLocaleDateString('id-ID')}
**Tester:** [Your Name]
**Version:** 1.0

---

