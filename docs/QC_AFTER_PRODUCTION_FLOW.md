# 🏭 Alur QC Setelah Produksi Selesai

## 📋 Overview

**JAWABAN SINGKAT:** Produk **OTOMATIS** masuk ke sistem QC **TANPA** user menambahkannya manual. Produk diberi status "Pending QC" dan **TIDAK LANGSUNG MASUK STOCK** sampai QC selesai.

---

## 🔄 Alur Lengkap: Produksi → QC → Stock

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         PRODUCTION PROCESS                               │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
                            ┌───────────────┐
                            │  Work Order   │
                            │   Created     │
                            │ (Status: DRAFT)│
                            └───────┬───────┘
                                    │
                                    ▼
                            ┌───────────────┐
                            │  Production   │
                            │    Started    │
                            │ (IN_PROGRESS) │
                            └───────┬───────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    PRODUCTION COMPLETED                                  │
│                                                                          │
│  POST /api/work-orders/:id/complete                                     │
│  {                                                                       │
│    "quantity_produced": 100                                             │
│  }                                                                       │
│                                                                          │
│  ✅ Work Order status: COMPLETED                                        │
│  ✅ QC Inspection: AUTO-CREATED (status: PENDING)                       │
│  ❌ Stock: NOT UPDATED YET!                                             │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      AUTO QC INSPECTION CREATED                          │
│                                                                          │
│  Table: qc_inspections                                                  │
│  ┌────────────────────────────────────────────────────────────┐        │
│  │ inspection_number: QC-20251028-0001                        │        │
│  │ batch_number: BATCH-20251028-001                           │        │
│  │ reference_type: 'work_order'                               │        │
│  │ reference_id: [work_order.id]                              │        │
│  │ reference_number: [wo_number]                              │        │
│  │ item_type: 'product'                                       │        │
│  │ item_id: [product_id]                                      │        │
│  │ quantity_inspected: 100                                    │        │
│  │ quantity_passed: 0 (belum di-QC)                           │        │
│  │ quantity_failed: 0 (belum di-QC)                           │        │
│  │ status: 'pending' ⏳                                       │        │
│  │ inspector_id: NULL (belum ada inspector)                   │        │
│  └────────────────────────────────────────────────────────────┘        │
│                                                                          │
│  Table: work_orders (updated)                                           │
│  ┌────────────────────────────────────────────────────────────┐        │
│  │ status: 'completed'                                        │        │
│  │ qc_required: true ✅                                       │        │
│  │ qc_status: 'pending' ⏳                                    │        │
│  │ qc_inspection_id: [inspection_id]                          │        │
│  │ quantity_produced: 100                                     │        │
│  └────────────────────────────────────────────────────────────┘        │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   PRODUK MUNCUL DI QC DASHBOARD                          │
│                                                                          │
│  🖥️  UI: QC Inspector membuka halaman "QC Inspection"                  │
│                                                                          │
│  Produk otomatis terlihat di list:                                      │
│  ┌────────────────────────────────────────────────────────────┐        │
│  │ ⏳ QC-20251028-0001                                        │        │
│  │    Product: Upper Sepatu Sport                            │        │
│  │    Batch: BATCH-20251028-001                              │        │
│  │    Quantity: 100 pcs                                      │        │
│  │    Status: PENDING QC                                     │        │
│  │    From: Work Order WO-F1-2025-1028-001                   │        │
│  │    [START INSPECTION] button                              │        │
│  └────────────────────────────────────────────────────────────┘        │
│                                                                          │
│  ❌ TIDAK PERLU MANUAL INPUT!                                           │
│  ✅ SUDAH OTOMATIS MUNCUL!                                              │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
                      ┌─────────────────────────┐
                      │  QC Inspector Assigned  │
                      │  (User memilih inspector)│
                      └───────────┬─────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        QC INSPECTION PROCESS                             │
│                                                                          │
│  1. Inspector melakukan pemeriksaan fisik                               │
│  2. Input hasil inspeksi per kriteria (dimensional, visual, functional) │
│  3. Catat defects jika ditemukan                                        │
│  4. Complete inspection dengan hasil:                                   │
│     - quantity_passed: 95 pcs ✅                                        │
│     - quantity_failed: 5 pcs ❌                                         │
│     - status: 'partial' atau 'passed' atau 'failed'                     │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      QC COMPLETED - AUTO UPDATE                          │
│                                                                          │
│  Table: qc_inspections (updated)                                        │
│  ┌────────────────────────────────────────────────────────────┐        │
│  │ quantity_passed: 95                                        │        │
│  │ quantity_failed: 5                                         │        │
│  │ status: 'partial' ✅                                       │        │
│  │ inspector_id: 2 (QC Inspector)                             │        │
│  │ inspection_date: 2025-10-28                                │        │
│  └────────────────────────────────────────────────────────────┘        │
│                                                                          │
│  Table: qc_defects (auto-created if failed)                             │
│  ┌────────────────────────────────────────────────────────────┐        │
│  │ defect_type: 'Cacat Permukaan'                             │        │
│  │ defect_category: 'minor'                                   │        │
│  │ quantity: 5                                                │        │
│  │ location: 'Production Line A - Station 5'                  │        │
│  │ status: 'open'                                             │        │
│  └────────────────────────────────────────────────────────────┘        │
│                                                                          │
│  Table: work_orders (updated)                                           │
│  ┌────────────────────────────────────────────────────────────┐        │
│  │ qc_status: 'completed' ✅                                  │        │
│  └────────────────────────────────────────────────────────────┘        │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    🎯 STOCK UPDATED AUTOMATICALLY                        │
│                                                                          │
│  HANYA SETELAH QC COMPLETED!                                            │
│                                                                          │
│  Table: stocks (updated)                                                │
│  ┌────────────────────────────────────────────────────────────┐        │
│  │ product_id: [product_id]                                   │        │
│  │ quantity: +95 (hanya yang PASSED!)                         │        │
│  │ location: 'Finished Goods Warehouse'                       │        │
│  └────────────────────────────────────────────────────────────┘        │
│                                                                          │
│  Table: stock_movements (log created)                                   │
│  ┌────────────────────────────────────────────────────────────┐        │
│  │ movement_type: 'in'                                        │        │
│  │ item_type: 'product'                                       │        │
│  │ item_id: [product_id]                                      │        │
│  │ quantity: 95                                               │        │
│  │ reference_type: 'qc_inspection'                            │        │
│  │ reference_id: [inspection_id]                              │        │
│  │ notes: 'QC Passed - from WO-F1-2025-1028-001'              │        │
│  └────────────────────────────────────────────────────────────┘        │
│                                                                          │
│  ❌ 5 pcs yang FAILED: Tidak masuk stock!                               │
│  ✅ Masuk ke Defect Management untuk rework/scrap                       │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
                            ┌───────────────┐
                            │  Product      │
                            │  Available    │
                            │  for Sale     │
                            └───────────────┘
```

---

## 🔑 Key Points

### 1. **Produk TIDAK Langsung Masuk Stock**
```javascript
// ❌ TIDAK ADA kode ini di completeWorkOrder():
await Stock.update({ 
  quantity: quantity + quantity_produced 
});

// ✅ Yang ada adalah:
await QCInspection.create({
  status: 'pending',
  quantity_inspected: quantity_produced
});
```

### 2. **QC Inspection Otomatis Dibuat**
Saat `POST /api/work-orders/:id/complete`, sistem otomatis:
- ✅ Generate inspection number: `QC-20251028-0001`
- ✅ Generate batch number: `BATCH-20251028-001`
- ✅ Link ke work order: `reference_type='work_order'`
- ✅ Set status: `pending`
- ✅ Update work_order: `qc_required=true`, `qc_status='pending'`

### 3. **Produk Otomatis Muncul di QC Dashboard**
QC Inspector **TIDAK PERLU** membuat inspection manual, karena:
- ✅ Record sudah ada di `qc_inspections` table
- ✅ Status `pending` muncul di filter "Pending Inspection"
- ✅ Linked ke work order untuk traceability
- ✅ Batch number untuk batch tracking

### 4. **Stock Hanya Update Setelah QC Pass**
```javascript
// Dalam completeInspection():
if (status === 'passed' || status === 'partial') {
  await Stock.update({
    quantity: quantity + quantity_passed // HANYA yang passed!
  });
}
```

---

## 📊 Data Flow Example

### Production Complete:
```json
POST /api/work-orders/123/complete
{
  "quantity_produced": 100
}

Response:
{
  "success": true,
  "message": "Work order completed! Produk akan masuk QC inspection terlebih dahulu sebelum masuk stock.",
  "data": {
    "workOrder": {
      "id": 123,
      "wo_number": "WO-F1-2025-1028-001",
      "status": "completed",
      "qc_required": true,
      "qc_status": "pending",
      "quantity_produced": 100
    },
    "qcInspection": {
      "id": 456,
      "inspection_number": "QC-20251028-0001",
      "batch_number": "BATCH-20251028-001",
      "status": "pending"
    }
  }
}
```

### QC Inspector View:
```
GET /api/qc/inspections?status=pending

Response:
{
  "data": {
    "inspections": [
      {
        "id": 456,
        "inspection_number": "QC-20251028-0001",
        "item_type": "product",
        "product_name": "Upper Sepatu Sport",
        "batch_number": "BATCH-20251028-001",
        "quantity_inspected": 100,
        "status": "pending",
        "reference_type": "work_order",
        "reference_number": "WO-F1-2025-1028-001",
        "created_at": "2025-10-28T08:00:00Z"
      }
    ]
  }
}
```

---

## 🎯 Benefits of This Flow

### 1. **Quality Gate Enforcement**
- ❌ Produk cacat tidak bisa masuk stock
- ✅ Hanya produk yang lulus QC yang dijual
- ✅ Traceability lengkap dari produksi ke QC ke stock

### 2. **Automatic Record Keeping**
- ✅ Tidak perlu manual input QC inspection
- ✅ Link otomatis ke work order
- ✅ Batch tracking otomatis

### 3. **Inventory Accuracy**
- ✅ Stock hanya bertambah untuk produk yang lulus
- ✅ Defect quantity tercatat terpisah
- ✅ Stock movements ter-audit lengkap

### 4. **Process Efficiency**
- ✅ QC Inspector langsung lihat pending inspections
- ✅ Tidak ada manual data entry untuk inspection record
- ✅ Workflow otomatis dari produksi ke QC

---

## 🔍 Code Implementation

### File: `apps/factory1-backend/src/controllers/workOrderController.js`

```javascript
const completeWorkOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    // ... validation ...
    
    // Generate QC Inspection Number
    const inspectionNumber = `QC-${dateStr}-${qcCount}`;
    const batchNumber = `BATCH-${dateStr}-${batchCount}`;
    
    // Create QC Inspection record (OTOMATIS!)
    const [qcInspectionId] = await req.factoryDb.query(`
      INSERT INTO qc_inspections (
        inspection_number, reference_type, reference_id,
        item_type, item_id, batch_number,
        quantity_inspected, status, notes
      ) VALUES (?, 'work_order', ?, 'product', ?, ?, ?, 'pending', ?)
    `, [
      inspectionNumber, workOrder.id, workOrder.product_id,
      batchNumber, quantity_produced,
      `QC for production: ${workOrder.wo_number}`
    ]);
    
    // Update work order (TIDAK UPDATE STOCK!)
    await req.factoryDb.query(`
      UPDATE work_orders 
      SET status = 'completed',
          qc_required = true,
          qc_status = 'pending',
          qc_inspection_id = ?
      WHERE id = ?
    `, [qcInspectionId, workOrder.id]);
    
    await transaction.commit();
    
    res.json({
      message: 'Work order completed! Produk akan masuk QC inspection terlebih dahulu sebelum masuk stock.'
    });
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};
```

---

## ✅ Summary

| Stage | Status | Stock Updated? | User Action Required? |
|-------|--------|----------------|----------------------|
| Production Complete | Work Order: `completed`<br>QC: `pending` | ❌ NO | ✅ Automatic |
| QC Pending | QC visible in dashboard | ❌ NO | ❌ No - already visible |
| QC In Progress | Inspector assigned | ❌ NO | ✅ Inspector does inspection |
| QC Complete (Passed) | QC: `passed`/`partial` | ✅ YES (passed qty only) | ✅ Automatic after QC |
| QC Complete (Failed) | QC: `failed` | ❌ NO | Manual decision (rework/scrap) |

**JAWABAN FINAL:** Produk **otomatis masuk ke halaman QC** saat produksi selesai, **TANPA** perlu user menambahkannya manual. Produk diberi label "Pending QC" dan **TIDAK langsung masuk stock** sampai QC inspection selesai dan lulus.
