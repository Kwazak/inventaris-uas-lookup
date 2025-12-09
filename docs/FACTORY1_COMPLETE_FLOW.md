# 🏭 ALUR LENGKAP FACTORY 1: PO Bahan Baku → Transfer ke Factory 2

## 📋 OVERVIEW

Factory 1 adalah **Manufacturing Hub** yang fokus pada produksi komponen. Alur lengkap dari procurement bahan baku hingga transfer finished goods ke Factory 2.

---

## 🔄 COMPLETE WORKFLOW DIAGRAM

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         FACTORY 1 - MANUFACTURING                        │
└─────────────────────────────────────────────────────────────────────────┘

1️⃣ PROCUREMENT (BAHAN BAKU)
   ┌──────────────┐
   │  Supplier    │
   └──────┬───────┘
          │
          ↓
   ┌──────────────────────────────┐
   │ CREATE Purchase Order (PO)    │
   │ - PO Number: PO-YYYY-###      │
   │ - Supplier ID                 │
   │ - Material Items              │
   │ - Quantity & Unit Price       │
   │ - Status: pending/approved    │
   └──────┬───────────────────────┘
          │
          ↓ (Approve PO)
   ┌──────────────────────────────┐
   │ RECEIVE Materials            │
   │ - Update PO status: received │
   │ - Update material stock (+)  │
   │ - Log stock movement (IN)    │
   │ - Create stock_logs record   │
   └──────┬───────────────────────┘
          │
          ↓
   [MATERIAL STOCK UPDATED]

2️⃣ PRODUCTION (MANUFACTURING)
          │
          ↓
   ┌──────────────────────────────┐
   │ CREATE Work Order (WO)       │
   │ - WO Number: WO-###          │
   │ - Product ID                 │
   │ - Quantity Planned           │
   │ - Status: pending            │
   │ - BOM Requirements           │
   └──────┬───────────────────────┘
          │
          ↓ (Start Production)
   ┌──────────────────────────────┐
   │ START Work Order             │
   │ - Check material stock       │
   │ - Calculate BOM requirements │
   │ - Deduct material stock (-)  │
   │ - Log stock movement (OUT)   │
   │ - Status: in_progress        │
   └──────┬───────────────────────┘
          │
          ↓ (Production Complete)
   ┌──────────────────────────────┐
   │ COMPLETE Work Order          │
   │ - Input quantity_produced    │
   │ - Auto-create QC Inspection  │
   │ - Status: completed          │
   │ - QC Status: pending         │
   └──────┬───────────────────────┘
          │
          ↓

3️⃣ QUALITY CONTROL (QC)
          │
          ↓
   ┌──────────────────────────────┐
   │ AUTO-CREATE QC Inspection    │
   │ - Inspection #: QC-YYYYMMDD  │
   │ - Reference: work_order      │
   │ - Item: product              │
   │ - Quantity: produced qty     │
   │ - Status: pending            │
   └──────┬───────────────────────┘
          │
          ↓ (QC Staff Inspect)
   ┌──────────────────────────────┐
   │ PERFORM QC Inspection        │
   │ - Create inspection_items    │
   │ - Measure vs standards       │
   │ - Input passed/failed qty    │
   │ - Status: in_progress        │
   └──────┬───────────────────────┘
          │
          ↓
   ┌──────────────────────────────┐
   │ COMPLETE QC Inspection       │
   │ - Calculate pass/fail        │
   │ - Auto-create defects        │
   │   (if quantity_failed > 0)   │
   │ - Update product stock (+)   │
   │ - Log stock movement (IN)    │
   │ - Status: completed          │
   └──────┬───────────────────────┘
          │
          ↓
   [PRODUCT STOCK UPDATED]

4️⃣ INTER-FACTORY TRANSFER
          │
          ↓
   ┌──────────────────────────────┐
   │ CREATE Transfer Request      │
   │ - Transfer #: TRF-###        │
   │ - Item Type: product         │
   │ - Item ID                    │
   │ - Quantity                   │
   │ - From: Factory 1            │
   │ - To: Factory 2              │
   │ - Status: pending            │
   └──────┬───────────────────────┘
          │
          ↓ (Execute Transfer)
   ┌──────────────────────────────┐
   │ TRANSFER to Factory 2        │
   │                              │
   │ FACTORY 1 DATABASE:          │
   │ - Reduce product stock (-)   │
   │ - Log stock movement (OUT)   │
   │ - Create transfer record     │
   │                              │
   │ FACTORY 2 DATABASE:          │
   │ - Increase product stock (+) │
   │ - Log stock movement (IN)    │
   │ - Create transfer record     │
   │                              │
   │ Status: completed            │
   └──────┬───────────────────────┘
          │
          ↓
   ┌──────────────────┐
   │  FACTORY 2       │
   │  (Sales & Retail)│
   └──────────────────┘
```

---

## 📁 FILE & ENDPOINT MAPPING

### 1️⃣ PROCUREMENT - Purchase Order

#### **Backend Files:**
- **Controller:** `apps/factory1-backend/src/controllers/poController.js`
- **Model:** `apps/factory1-backend/src/models/po.js`, `apps/factory1-backend/src/models/poItem.js`
- **Routes:** `apps/factory1-backend/src/routes/po.js`

#### **Endpoints:**
```javascript
// CREATE Purchase Order
POST /api/purchase-orders
{
  "supplier_id": 1,
  "order_date": "2025-10-28",
  "expected_delivery_date": "2025-11-04",
  "status": "pending",
  "notes": "Bulk order for production",
  "items": [
    {
      "material_id": 1,
      "quantity": 100,
      "unit_price": 15000,
      "notes": "Steel Sheet 1mm"
    }
  ]
}

// RECEIVE Purchase Order (Update Stock)
PATCH /api/purchase-orders/:id
{
  "status": "received"
}
```

#### **Database Tables:**
```sql
-- purchase_orders
po_id, po_number, supplier_id, order_date, expected_delivery_date, 
status (pending/approved/received), total_amount, notes, created_by

-- po_items
id, po_id, material_id, quantity, unit_price, total_price, received_quantity

-- raw_materials (updated on receive)
id, sku, name, stock (+quantity), unit, unit_price

-- stock_logs (created on receive)
id, item_type='material', item_id, movement_type='in', quantity,
reference_type='purchase_order', reference_id=po_id
```

#### **Logic Flow:**
```javascript
// poController.js - receivePurchaseOrder()

1. Validate PO status (must be 'approved')
2. Get PO items (materials + quantities)
3. FOR EACH item:
   - updateStock(db, 'material', material_id, 'in', quantity)
     → UPDATE raw_materials SET stock = stock + quantity
   - logStockMovement(db, 'material', material_id, 'in', quantity, 'purchase_order', po_id)
     → INSERT INTO stock_logs
4. Update PO status to 'received'
5. Commit transaction
```

---

### 2️⃣ PRODUCTION - Work Order

#### **Backend Files:**
- **Controller:** `apps/factory1-backend/src/controllers/workOrderController.js`
- **Model:** `apps/factory1-backend/src/models/workOrder.js`
- **Routes:** `apps/factory1-backend/src/routes/workOrder.js`
- **Helper:** `apps/factory1-backend/src/utils/helpers.js` (calculateBOMRequirements)

#### **Endpoints:**
```javascript
// CREATE Work Order
POST /api/work-orders
{
  "product_id": 5,
  "quantity_planned": 50,
  "start_date": "2025-10-28",
  "target_completion_date": "2025-11-11",
  "status": "pending",
  "priority": "high",
  "notes": "Production order"
}

// START Work Order (Consume Materials)
POST /api/work-orders/:id/start
// No body required - auto-calculates BOM

// COMPLETE Work Order (Auto-create QC)
POST /api/work-orders/:id/complete
{
  "quantity_produced": 50
}
```

#### **Database Tables:**
```sql
-- work_orders
id, wo_number, product_id, quantity_planned, quantity_produced,
status (pending/in_progress/completed), start_date, completion_date

-- bom (Bill of Materials - reference for material requirements)
id, product_id, material_id, quantity (per unit)

-- raw_materials (updated on START)
id, stock (-quantity used)

-- products (updated on QC COMPLETE, not on WO complete!)
id, stock (+quantity_passed from QC)

-- qc_inspections (auto-created on WO COMPLETE)
id, inspection_number, reference_type='work_order', reference_id=wo_id,
item_type='product', item_id=product_id, status='pending'
```

#### **Logic Flow - START Work Order:**
```javascript
// workOrderController.js - startWorkOrder()

1. Validate WO status (must be 'pending')
2. Get BOM requirements:
   - calculateBOMRequirements(db, product_id, quantity_planned)
   - Returns: [{ material_id, required_quantity, available_stock }]
3. Check material availability:
   - IF required_quantity > available_stock → ERROR
4. FOR EACH material in BOM:
   - updateStock(db, 'material', material_id, 'out', required_quantity)
     → UPDATE raw_materials SET stock = stock - required_quantity
   - logStockMovement(db, 'material', material_id, 'out', required_quantity, 'WO', wo_id)
5. Update WO status to 'in_progress'
6. Set start_date = NOW()
7. Commit transaction
```

#### **Logic Flow - COMPLETE Work Order:**
```javascript
// workOrderController.js - completeWorkOrder()

1. Validate WO status (must be 'in_progress')
2. Validate quantity_produced <= quantity_planned
3. Generate QC Inspection Number: QC-YYYYMMDD-####
4. Auto-create QC Inspection:
   INSERT INTO qc_inspections (
     inspection_number,
     reference_type = 'work_order',
     reference_id = wo_id,
     item_type = 'product',
     item_id = product_id,
     batch_number = wo_number,
     quantity_inspected = quantity_produced,
     status = 'pending',
     approval_status = 'pending'
   )
5. Update WO status to 'completed'
6. Set completion_date = NOW()
7. ⚠️ IMPORTANT: Product stock NOT updated yet!
   → Stock only updates AFTER QC passes
8. Commit transaction
```

---

### 3️⃣ QUALITY CONTROL - QC Inspection

#### **Backend Files:**
- **Controller:** `apps/factory1-backend/src/controllers/qc/qcInspectionController.js`
- **Models:** 
  - `apps/factory1-backend/src/models/qcInspection.js`
  - `apps/factory1-backend/src/models/qcInspectionItem.js`
  - `apps/factory1-backend/src/models/qcDefect.js`
  - `apps/factory1-backend/src/models/qcStandard.js`
- **Routes:** `apps/factory1-backend/src/routes/qc.js`

#### **Endpoints:**
```javascript
// GET QC Inspection (auto-created from WO)
GET /api/qc/inspections?status=pending

// COMPLETE QC Inspection
POST /api/qc/inspections/:id/complete
{
  "quantity_passed": 45,
  "quantity_failed": 5,
  "items": [
    {
      "standard_id": 1,
      "parameter_name": "Dimensi",
      "measured_value": 105,
      "result": "pass"
    }
  ]
}
```

#### **Database Tables:**
```sql
-- qc_inspections (created by WO completion)
id, inspection_number, reference_type='work_order', reference_id=wo_id,
item_type='product', item_id, batch_number, quantity_inspected,
quantity_passed, quantity_failed, status, approval_status

-- qc_inspection_items (created during inspection)
id, inspection_id, standard_id, parameter_name, measured_value,
min_value, max_value, result (pass/fail)

-- qc_defects (auto-created if quantity_failed > 0)
id, inspection_id, defect_type, defect_category (minor/major/critical),
quantity, description, location, corrective_action, status

-- qc_standards (reference data)
id, standard_code, item_type, item_id, parameter_name, min_value, max_value

-- products (updated on QC COMPLETE)
id, stock (+quantity_passed)
```

#### **Logic Flow - COMPLETE QC Inspection:**
```javascript
// qcInspectionController.js - completeInspection()

1. Validate inspection status (must be 'pending')
2. Update inspection:
   - quantity_passed (from request)
   - quantity_failed = quantity_inspected - quantity_passed
   - status = 'completed'
   - approval_status = 'approved'
3. Create inspection items (measurements)
4. IF quantity_failed > 0:
   - Auto-create defects:
     → Map criterion types to defect categories:
       - dimensional → major
       - visual → minor
       - functional → critical
     → INSERT INTO qc_defects (inspection_id, defect_type, defect_category, quantity, description)
5. Update product stock (ONLY passed quantity):
   - updateStock(db, 'product', product_id, 'in', quantity_passed)
     → UPDATE products SET stock = stock + quantity_passed
   - logStockMovement(db, 'product', product_id, 'in', quantity_passed, 'qc_inspection', inspection_id)
6. Commit transaction

⚠️ CRITICAL POINT: Stock ONLY updates with quantity_passed
   Failed units do NOT enter inventory!
```

---

### 4️⃣ INTER-FACTORY TRANSFER

#### **Backend Files:**
- **Service:** `apps/factory1-backend/src/services/interFactorySyncService.js`
- **Model:** `apps/factory1-backend/src/models/InterFactoryTransfer.js`
- **Routes:** `apps/factory1-backend/src/routes/sync.js`
- **Helper:** Dual-database transaction handling

#### **Endpoints:**
```javascript
// TRANSFER Material/Product to Factory 2
POST /api/sync/transfer-material
{
  "material_id": 1,
  "quantity": 30,
  "reason": "Transfer for Factory 2 production"
}

POST /api/sync/transfer-product
{
  "product_id": 5,
  "quantity": 25,
  "reason": "Transfer for retail sales"
}
```

#### **Database Tables (Both F1 & F2):**
```sql
-- Factory 1: factory1_inventory
UPDATE products SET stock = stock - quantity  -- Sender reduces
INSERT INTO stock_logs (item_type, movement_type='out', reference_type='transfer')
INSERT INTO inter_factory_transfers (source_factory_id=1, target_factory_id=2)

-- Factory 2: factory2_inventory
UPDATE products SET stock = stock + quantity  -- Receiver increases
INSERT INTO stock_logs (item_type, movement_type='in', reference_type='transfer')
INSERT INTO inter_factory_transfers (source_factory_id=1, target_factory_id=2)
```

#### **Logic Flow - Transfer Product:**
```javascript
// interFactorySyncService.js - transferProduct()

1. START TWO TRANSACTIONS (one per database):
   - transaction1 = sourceDb.transaction()  // Factory 1
   - transaction2 = targetDb.transaction()  // Factory 2

2. FACTORY 1 (Source):
   a. Check stock availability:
      SELECT stock FROM products WHERE id = ? FOR UPDATE
   b. Validate: stock >= quantity
   c. Reduce stock:
      UPDATE products SET stock = stock - quantity
   d. Log movement:
      INSERT INTO stock_logs (item_type='product', movement_type='out', 
                              reference_type='transfer', quantity)
   e. Create transfer record:
      INSERT INTO inter_factory_transfers (
        transfer_number = 'TRF-{timestamp}',
        source_factory_id = 1,
        target_factory_id = 2,
        item_type = 'product',
        item_id,
        quantity,
        status = 'received'
      )

3. FACTORY 2 (Target):
   a. Increase stock:
      UPDATE products SET stock = stock + quantity
   b. Log movement:
      INSERT INTO stock_logs (item_type='product', movement_type='in',
                              reference_type='transfer', quantity)
   c. Create transfer record:
      INSERT INTO inter_factory_transfers (same data as F1)

4. COMMIT BOTH TRANSACTIONS
   - IF any step fails → ROLLBACK both transactions
   - Ensures data consistency across databases

5. Return transfer_number for tracking
```

---

## 🔍 CRITICAL LOGIC POINTS

### ✅ Stock Update Flow

```
MATERIAL STOCK:
└─ Increased: PO Receive (+)
└─ Decreased: WO Start (-)

PRODUCT STOCK:
└─ Increased: QC Complete (+ quantity_passed)
└─ Decreased: Transfer to F2 (-)

❌ NOT UPDATED:
- WO Complete (does NOT update product stock)
- QC Create (inspection only)
- Failed QC items (quantity_failed never enters stock)
```

### ✅ Automatic Processes

```
1. WO Complete → Auto-create QC Inspection
2. QC Complete (if failed) → Auto-create Defects
3. PO Receive → Auto-update Material Stock
4. QC Complete → Auto-update Product Stock
```

### ✅ Transaction Safety

```javascript
// All stock operations use transactions
const transaction = await db.transaction();
try {
  // 1. Update stock
  // 2. Log movement
  // 3. Update status
  await transaction.commit();
} catch (error) {
  await transaction.rollback();
  throw error;
}
```

### ✅ Database Isolation

```
Factory 1: factory1_inventory
Factory 2: factory2_inventory
Auth: factory_auth (shared)

- Separate databases = Factory isolation
- No factory_id filtering needed
- Inter-factory transfer = dual transaction
```

---

## 📊 DATA FLOW EXAMPLE

### Complete Production Cycle:

```javascript
// 1. CREATE PO
POST /api/purchase-orders
→ Material: Steel Sheet 1mm (100 kg)
→ Status: pending

// 2. RECEIVE PO
PATCH /api/purchase-orders/1 { status: 'received' }
→ raw_materials.stock: 0 → 100 kg
→ stock_logs: +100 kg (IN, purchase_order)

// 3. CREATE WO
POST /api/work-orders
→ Product: Industrial Fan 12" (50 units)
→ BOM requires: 2.5 kg steel per unit = 125 kg total
→ Status: pending

// 4. START WO
POST /api/work-orders/1/start
→ raw_materials.stock: 100 → -25 kg (insufficient!)
→ Need to receive more material first!

// After receiving 25 more kg:
→ raw_materials.stock: 125 kg
→ WO starts successfully
→ raw_materials.stock: 125 → 0 kg (consumed)
→ stock_logs: -125 kg (OUT, work_order)
→ Status: in_progress

// 5. COMPLETE WO
POST /api/work-orders/1/complete { quantity_produced: 50 }
→ qc_inspections created (status: pending)
→ products.stock: NOT UPDATED YET!
→ WO status: completed

// 6. PERFORM QC
POST /api/qc/inspections/1/complete
{
  "quantity_passed": 45,
  "quantity_failed": 5,
  "items": [...]
}
→ qc_defects created (5 units failed)
→ products.stock: 0 → 45 units (only passed!)
→ stock_logs: +45 units (IN, qc_inspection)
→ QC status: completed

// 7. TRANSFER TO F2
POST /api/sync/transfer-product
{
  "product_id": 5,
  "quantity": 25
}
→ F1 products.stock: 45 → 20 units
→ F1 stock_logs: -25 units (OUT, transfer)
→ F2 products.stock: 0 → 25 units
→ F2 stock_logs: +25 units (IN, transfer)
→ inter_factory_transfers: TRF-{timestamp}
```

---

## 🧪 TESTING SCRIPT

File: `test-factory1-complete.js`

```javascript
/**
 * Complete Factory 1 Test Flow:
 * 1. Create Supplier
 * 2. Get Material
 * 3. Create Purchase Order
 * 4. Receive Materials (update stock)
 * 5. Get Product
 * 6. Create Work Order
 * 7. Start Production (consume materials)
 * 8. Complete Production (auto-create QC)
 * 9. Complete QC (update product stock)
 * 10. Transfer to Factory 2
 */

// Run: node test-factory1-complete.js
```

---

## ⚠️ COMMON ISSUES & SOLUTIONS

### Issue 1: "Insufficient material stock"
```
Cause: BOM requires more material than available
Solution: 
- Receive more materials via PO
- Check BOM quantities (bom.quantity * wo.quantity_planned)
```

### Issue 2: "Product stock not updated after WO complete"
```
Cause: Expected behavior! Stock updates on QC Complete, not WO Complete
Solution: 
- Complete QC inspection first
- Only quantity_passed enters stock
```

### Issue 3: "Transfer fails with stock error"
```
Cause: Insufficient stock in Factory 1
Solution:
- Ensure QC completed and passed units in stock
- Check current stock: GET /api/products/:id
```

### Issue 4: "Defects not auto-created"
```
Cause: quantity_failed = 0 (all passed)
Solution:
- Defects only created when quantity_failed > 0
- Check inspection_items for 'fail' results
```

---

## 📈 DASHBOARD METRICS

### Factory 1 KPIs:
```javascript
GET /api/qc/dashboard-stats

{
  "total_inspections": 301,
  "passed": 250,
  "failed": 51,
  "total_defects": 415,
  "pass_rate": 83.1%,
  "defect_by_category": {
    "critical": 120,
    "major": 180,
    "minor": 115
  }
}
```

---

## 🎯 BEST PRACTICES

1. **Always use transactions** for stock operations
2. **Validate stock availability** before starting WO
3. **Complete QC** before transferring products
4. **Log all stock movements** for audit trail
5. **Auto-create QC** on production complete (quality gate)
6. **Dual-transaction** for inter-factory transfers (data consistency)

---

## 📝 SUMMARY

```
PO Receive → Material Stock (+)
    ↓
WO Start → Material Stock (-), BOM consumption
    ↓
WO Complete → Auto QC Inspection (product stock NOT updated)
    ↓
QC Complete → Product Stock (+ quantity_passed only)
    ↓
Transfer → F1 Product Stock (-), F2 Product Stock (+)
```

**Key Insight:** Stock is a **quality gate** - only QC-passed items enter inventory!

---

**Generated:** 2025-10-28
**Factory:** Factory 1 (Manufacturing Hub)
**Database:** factory1_inventory
**Port:** 5001
