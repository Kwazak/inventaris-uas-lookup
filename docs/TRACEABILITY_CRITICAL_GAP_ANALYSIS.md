# 🚨 CRITICAL FINDING: Product Genealogy Gap Analysis
**Date:** December 8, 2025  
**Priority:** HIGH - PRODUCTION BLOCKER  
**Impact:** Traceability tree TIDAK akan ter-generate dari operasi produksi real

---

## ❌ MASALAH KRITIS DITEMUKAN

### **Gap 1: Work Order Completion Tidak Create Batch**

**Location:** `apps/factory1-backend/src/controllers/workOrderController.js` - Line 505-680

**Current Flow:**
```javascript
completeWorkOrder() {
  // ✅ Create QC Inspection record
  INSERT INTO qc_inspections (...)
  
  // ✅ Update work order status
  UPDATE work_orders SET status = 'completed'
  
  // ❌ TIDAK CREATE BATCH!
  // ❌ TIDAK CREATE GENEALOGY!
}
```

**Consequence:**
- Ketika user complete work order, **batch tidak dibuat**
- Tidak ada record di tabel `batches` untuk produk yang dihasilkan
- **Traceability tree kosong** karena tidak ada batch untuk di-trace

---

### **Gap 2: QC Completion Tidak Create Batch & Genealogy**

**Location:** `apps/factory1-backend/src/controllers/qc/qcInspectionController.js` - Line 654-850

**Current Flow:**
```javascript
completeInspection() {
  // ✅ Update QC inspection with passed/failed quantities
  UPDATE qc_inspections SET status = 'completed'
  
  // ✅ Update stock (materials/products table)
  updateStock(item_type, item_id, 'in', quantity_passed)
  
  // ✅ Log stock movement
  logStockMovement(...)
  
  // ✅ Create defect record (if failed)
  INSERT INTO qc_defects (...)
  
  // ❌ TIDAK CREATE BATCH!
  // ❌ TIDAK CREATE GENEALOGY LINKS!
}
```

**Consequence:**
- QC pass → stock bertambah, tapi **tidak ada batch record**
- Tidak ada link antara batch input (raw materials) dengan batch output (finished goods)
- **Traceability putus** di sini!

---

### **Gap 3: Assembly Controller OK, Work Order Controller TIDAK**

**Location:** `apps/factory1-backend/src/controllers/assemblyController.js` - Line 350-450

**✅ Assembly Flow CORRECT:**
```javascript
completeAssemblySession() {
  // ✅ Create output batch
  INSERT INTO batches (
    batch_number, product_id, item_type='finished_goods',
    source_type='assembly', source_reference_id=session_id
  )
  
  // ✅ Create genealogy links for each input
  for (const input of inputs) {
    INSERT INTO product_genealogy (
      parent_batch_id = output_batch,
      child_batch_id = input_batch,
      quantity_used = input.qty,
      assembly_session_id = session_id
    )
  }
  
  // ✅ Update input batch quantities
  UPDATE batches SET current_quantity = current_quantity - qty_used
}
```

**Result:** Assembly operations **AKAN** generate traceability tree dengan benar!

---

## 📊 Impact Analysis

### **Current System State:**

```
User Operations          Batch Created?    Genealogy Created?    Tree Display?
═══════════════════════════════════════════════════════════════════════════════
Purchase Order           ❌ NO              ❌ NO                  ❌ NO
  → Receive PO            (Should create RM batch)

Work Order               ❌ NO              ❌ NO                  ❌ NO
  → Complete WO           (Should create SEMI/FG batch)
  → QC Pass               (Should link RM → SEMI/FG)

Assembly Session         ✅ YES             ✅ YES                 ✅ YES
  → Complete Assembly     (Creates FG batch + links)

Inter-Factory Transfer   ❌ UNKNOWN         ❌ UNKNOWN             ❌ UNKNOWN
  → Receive Transfer      (Need to verify)
```

### **Test Result Prediction:**

**Scenario A: User creates Work Order only**
```
User: Create WO → Assign materials → Complete WO → QC Pass
Result: ❌ NO TRACEABILITY TREE
Reason: No batch created, no genealogy links
```

**Scenario B: User uses Assembly Session**
```
User: Create Assembly → Scan batches → Complete Assembly
Result: ✅ TRACEABILITY TREE WORKS!
Reason: Assembly controller creates batch + genealogy
```

---

## 🔧 REQUIRED FIXES

### **Fix 1: Modify QC Completion to Create Batch & Genealogy**

**File:** `apps/factory1-backend/src/controllers/qc/qcInspectionController.js`

**Location:** After line 736 (after updateStock call)

**Add This Code:**

```javascript
// ============================================
// CREATE BATCH FOR PASSED ITEMS
// ============================================
if (quantity_passed > 0 && inspections.reference_type === 'work_order') {
  const { generateBatchNumber } = require('../../utils/helpers');
  
  // Generate batch number
  const batchNumber = inspections.batch_number || await generateBatchNumber();
  
  // Determine item_type for batch
  let batchItemType;
  if (inspections.item_type === 'material') {
    batchItemType = 'raw_material';
  } else if (inspections.product_type === 'semi_finished' || inspections.item_type === 'semi_finished') {
    batchItemType = 'semi_finished';
  } else {
    batchItemType = 'finished_goods';
  }
  
  // Create batch record
  const [batchResult] = await req.factoryDb.query(
    `INSERT INTO batches (
      batch_number, 
      product_id,
      material_id,
      item_type,
      initial_quantity,
      current_quantity,
      manufactured_date,
      factory_id,
      source_type,
      source_reference_id,
      source_reference_type,
      status,
      created_by,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    {
      replacements: [
        batchNumber,
        inspections.item_type !== 'material' ? inspections.item_id : null,
        inspections.item_type === 'material' ? inspections.item_id : null,
        batchItemType,
        quantity_passed,
        quantity_passed,
        new Date().toISOString().split('T')[0],  // Today's date
        req.factoryId || 1,
        'production',  // or 'purchase' for materials
        inspections.reference_id,  // work_order_id
        inspections.reference_type,  // 'work_order'
        'available',
        req.user?.id || 1
      ],
      type: QueryTypes.INSERT,
      transaction
    }
  );
  
  const outputBatchId = batchResult[0];
  
  logger.info(`Created batch ${batchNumber} (ID: ${outputBatchId}) for ${quantity_passed} passed items`);
  
  // ============================================
  // CREATE GENEALOGY LINKS
  // ============================================
  if (inspections.reference_type === 'work_order' && batchItemType !== 'raw_material') {
    // Get work order materials used
    const [woMaterials] = await req.factoryDb.query(
      `SELECT wom.*, b.id as batch_id, b.batch_number, b.item_type
       FROM work_order_materials wom
       LEFT JOIN batches b ON b.material_id = wom.material_id 
         AND b.status = 'consumed'
         AND b.source_reference_type = 'work_order'
         AND b.source_reference_id = wom.wo_id
       WHERE wom.wo_id = ?
       ORDER BY b.created_at DESC`,
      {
        replacements: [inspections.reference_id],
        type: QueryTypes.SELECT,
        transaction
      }
    );
    
    // Create genealogy link for each material
    for (const mat of woMaterials) {
      if (mat.batch_id) {
        await req.factoryDb.query(
          `INSERT INTO product_genealogy (
            parent_batch_id,
            parent_batch_number,
            child_batch_id,
            child_batch_number,
            child_product_id,
            child_material_id,
            child_item_type,
            quantity_used,
            work_order_id,
            assembly_date,
            assembled_by,
            factory_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
          {
            replacements: [
              outputBatchId,
              batchNumber,
              mat.batch_id,
              mat.batch_number,
              inspections.item_type !== 'material' ? inspections.item_id : null,
              inspections.item_type === 'material' ? inspections.item_id : null,
              mat.item_type || 'raw_material',
              mat.quantity_used || mat.required_quantity,
              inspections.reference_id,
              req.user?.id || 1,
              req.factoryId || 1
            ],
            type: QueryTypes.INSERT,
            transaction
          }
        );
        
        logger.info(`Created genealogy link: ${batchNumber} (parent) → ${mat.batch_number} (child)`);
      }
    }
  }
}
```

---

### **Fix 2: Modify Purchase Order Receive to Create Batch**

**File:** `apps/factory1-backend/src/controllers/purchaseOrderController.js`

**Location:** When receiving PO (receivePO or updatePOStatus)

**Add This Code:**

```javascript
// When receiving purchase order items
for (const item of poItems) {
  // Create batch for received material
  const batchNumber = await generateBatchNumber('RM');
  
  await req.factoryDb.query(
    `INSERT INTO batches (
      batch_number,
      material_id,
      item_type,
      initial_quantity,
      current_quantity,
      manufactured_date,
      factory_id,
      source_type,
      source_reference_id,
      source_reference_type,
      status,
      created_by
    ) VALUES (?, ?, 'raw_material', ?, ?, ?, ?, 'purchase', ?, 'purchase_order', 'available', ?)`,
    {
      replacements: [
        batchNumber,
        item.material_id,
        item.quantity_received,
        item.quantity_received,
        new Date().toISOString().split('T')[0],
        req.factoryId,
        poId,
        req.user?.id
      ],
      type: QueryTypes.INSERT,
      transaction
    }
  );
}
```

---

### **Fix 3: Verify Transfer Controller**

**File:** `apps/factory2-backend/src/controllers/transferController.js`

**Check:** Does receiveTransfer() create batch for received items?

**Required Behavior:**
```javascript
receiveTransfer() {
  // ✅ Should create batch with source_type='transfer'
  // ✅ Should preserve genealogy from source factory
  // ✅ Should link to original batch if possible
}
```

---

## 📋 Implementation Checklist

### **Phase 1: Critical Fixes (High Priority)**

- [ ] **QC Controller** - Add batch creation + genealogy links in completeInspection()
  - [ ] Create batch for passed items
  - [ ] Query work_order_materials to get input batches
  - [ ] Create product_genealogy links (parent=output, child=inputs)
  - [ ] Test: Complete WO → QC Pass → Search batch → Verify tree

- [ ] **Purchase Order Controller** - Add batch creation in receivePO()
  - [ ] Create RM batch for each received item
  - [ ] Set source_type='purchase', item_type='raw_material'
  - [ ] Test: Receive PO → Search batch → Verify batch exists

### **Phase 2: Verification (Medium Priority)**

- [ ] **Transfer Controller** - Verify receiveTransfer() creates batch
  - [ ] Check if batch created with source_type='transfer'
  - [ ] Verify genealogy preserved/linked
  - [ ] Test: Transfer F1→F2 → Search batch → Verify tree

- [ ] **Work Order Material Assignment** - Verify materials consume batches
  - [ ] Check if assigning materials to WO links to specific batches
  - [ ] Verify batch status changes to 'consumed'
  - [ ] Test: Assign material → Check batch_id in work_order_materials

### **Phase 3: Testing (Low Priority)**

- [ ] End-to-end test: PO → WO → Assembly → Search
  - [ ] Create PO, receive (should create RM batch)
  - [ ] Create WO, assign materials, complete (should create SEMI/FG batch)
  - [ ] Search batch, verify tree shows RM → SEMI/FG
  - [ ] Create assembly, scan batches, complete (should create FG batch)
  - [ ] Search assembly batch, verify tree shows SEMI → FG

---

## 🎯 Expected Outcome After Fixes

### **Complete Data Flow:**

```
User Action                    System Action                          Traceability Impact
═══════════════════════════════════════════════════════════════════════════════════════════
1. Receive PO                  → INSERT batches (RM)                  ✅ RM batch created
                                 batch_number: BATCH-RM-xxx
                                 item_type: 'raw_material'

2. Complete WO                 → INSERT qc_inspections                ✅ QC record created
   (Production)                  status: 'pending'

3. Complete QC (Pass)          → INSERT batches (SEMI/FG)            ✅ Output batch created
                                 batch_number: BATCH-SEMI/FG-xxx      ✅ Genealogy links created
                                 item_type: 'semi_finished/finished'
                               → INSERT product_genealogy (×N)
                                 parent_batch_id = output
                                 child_batch_id = RM inputs

4. Complete Assembly           → INSERT batches (FG)                  ✅ Assembly batch created
                                 batch_number: BATCH-FG-xxx           ✅ Genealogy links created
                               → INSERT product_genealogy (×N)
                                 parent_batch_id = assembly output
                                 child_batch_id = SEMI inputs

5. Search Batch                → SELECT with recursive genealogy     ✅ Tree displays correctly
   "BATCH-FG-xxx"                buildTree() traverses links          ✅ Shows full lineage:
                                                                          FG → SEMI → RM
```

### **Traceability Tree Example:**

```
Search: "BATCH-FG-2025-001" (Sepatu Boot)
Result:
  📦 BATCH-FG-2025-001 - Sepatu Boot (95 pcs) [FG]
    ├─ Used: 60 pcs from 📦 BATCH-SEMI-2025-010 - Upper Boot [SEMI]
    │   ├─ Used: 120 kg from 📦 BATCH-RM-2025-005 - Kulit [RM]
    │   ├─ Used: 80 kg from 📦 BATCH-RM-2025-006 - Karet [RM]
    │   └─ Used: 50 pcs from 📦 BATCH-RM-2025-007 - Sol [RM]
    ├─ Used: 70 pcs from 📦 BATCH-SEMI-2025-011 - Lining [SEMI]
    │   ├─ Used: 90 kg from 📦 BATCH-RM-2025-008 - Tekstil [RM]
    │   └─ Used: 40 kg from 📦 BATCH-RM-2025-009 - Foam [RM]
    └─ Used: 80 pcs from 📦 BATCH-SEMI-2025-012 - Insole [SEMI]
        └─ Used: 100 kg from 📦 BATCH-RM-2025-010 - EVA [RM]
```

---

## ⚡ Quick Win: Minimum Fix

**If time is limited, prioritize this ONE fix:**

### **Fix QC Completion Only** ✨

**File:** `qcInspectionController.js` - `completeInspection()`

**Why:** This is the bottleneck. Work orders already create QC inspections. If QC completion creates batches + genealogy, traceability akan langsung berfungsi untuk semua WO yang sudah ada.

**Impact:** 
- ✅ All existing WO data can be traced
- ✅ Future WO completions auto-generate tree
- ✅ Assembly already works
- ⚠️ Purchase orders masih manual (tapi bisa dihandle temporary)

**Code:** See "Fix 1" above (lines 738-850 in qcInspectionController.js)

---

## 📊 Verification Commands

### **Check if batches are created:**
```sql
SELECT COUNT(*), item_type, source_type 
FROM batches 
GROUP BY item_type, source_type;
```

### **Check if genealogy links exist:**
```sql
SELECT COUNT(*) as total_links,
       COUNT(DISTINCT parent_batch_id) as unique_parents,
       COUNT(DISTINCT child_batch_id) as unique_children
FROM product_genealogy;
```

### **Test a specific traceability query:**
```sql
-- Get tree for a finished goods batch
SELECT 
  pb.batch_number as parent_batch,
  pb.item_type as parent_type,
  cb.batch_number as child_batch,
  cb.item_type as child_type,
  pg.quantity_used
FROM product_genealogy pg
JOIN batches pb ON pg.parent_batch_id = pb.id
JOIN batches cb ON pg.child_batch_id = cb.id
WHERE pb.item_type = 'finished_goods'
LIMIT 10;
```

---

## 🎉 Conclusion

### **Current State: ⚠️ PARTIALLY WORKING**

- ✅ Assembly operations create proper genealogy
- ❌ Work Order operations DO NOT create batches/genealogy
- ❌ Purchase Order operations DO NOT create batches
- ❓ Transfer operations status unknown

### **Root Cause:**

**Design Decision:** System was designed to wait for QC approval before creating batches. However, **QC completion only updates stock, not batches**.

This creates a **broken chain**:
```
WO Complete → QC Created → QC Pass → Stock Updated
                                    ❌ NO BATCH
                                    ❌ NO GENEALOGY
```

### **Solution:**

**Modify QC Completion** to create batch + genealogy when QC passes. This will:
1. Create output batch for passed items
2. Link output batch to input batches (from work_order_materials)
3. Enable full traceability from RM → SEMI → FG

### **Priority:**

🔴 **CRITICAL** - Without this fix, traceability feature is non-functional for production operations.

---

**Prepared by:** AI Assistant  
**Date:** December 8, 2025  
**Status:** **ACTION REQUIRED** 🚨  
**Estimated Fix Time:** 2-4 hours for QC controller modification
