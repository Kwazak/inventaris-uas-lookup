# 📊 Alur Lengkap: Produksi → QC Inspection → Defect Tracking → Dashboard

## 🔄 Overview Alur
```
Purchase Order/Work Order → QC Inspection → Failed Items → Auto-Create Defects → Dashboard Analytics
```

---

## 1️⃣ TAHAP PRODUKSI & RECEIVING

### A. Material Receiving (Purchase Order)
```
Supplier → Material Datang → Create QC Inspection
```

**Trigger:**
- Material baru datang dari supplier
- Staff gudang membuat PO receipt
- Sistem otomatis trigger QC inspection requirement

**Data Flow:**
```javascript
// Purchase Order Item
{
  po_id: 1,
  material_id: 1,
  quantity: 1000,
  status: 'pending_qc'
}
```

### B. Produksi (Work Order)
```
Production → Finished Goods → Create QC Inspection
```

**Trigger:**
- Work order selesai produksi
- Product siap untuk QC
- Status work order → 'pending_qc'

**Data Flow:**
```javascript
// Work Order
{
  wo_id: 1,
  product_id: 5,
  quantity_planned: 500,
  quantity_produced: 500,
  status: 'pending_qc'
}
```

---

## 2️⃣ TAHAP QC INSPECTION

### A. Membuat Inspection Record

**Endpoint:** `POST /api/qc/inspections`

**Data:**
```javascript
{
  reference_type: 'purchase_order', // atau 'work_order'
  reference_id: 1,
  reference_number: 'PO-001',
  item_type: 'material', // atau 'product'
  item_id: 1,
  batch_number: 'BATCH-2025-001',
  quantity_inspected: 1000,
  unit: 'kg',
  inspection_date: '2025-10-27',
  notes: 'Regular incoming inspection'
}
```

**Hasil:**
```javascript
{
  success: true,
  data: {
    id: 30,
    inspection_number: 'INS-MAT-202510270001',
    status: 'pending', // Status awal
    approval_status: 'pending'
  }
}
```

### B. Melakukan Inspeksi (QC Staff)

**QC Staff mengukur/memeriksa sesuai QC Standards:**

1. **Dimensional Check:** Ukuran, dimensi, berat
2. **Visual Check:** Warna, permukaan, cacat visual
3. **Functional Check:** Kekuatan, daya tahan, fungsi

**Input Inspection Items:**
```javascript
{
  items: [
    {
      criterion_name: 'Ketebalan',
      criterion_type: 'dimensional',
      standard_value: 2.5, // mm
      actual_value: 2.3,   // mm
      result: 'fail',       // fail karena < standar
      notes: 'Ketebalan kurang 0.2mm'
    },
    {
      criterion_name: 'Warna',
      criterion_type: 'visual',
      standard_value: 100,  // score
      actual_value: 75,     // score
      result: 'fail',
      notes: 'Warna pucat, tidak sesuai standar'
    },
    {
      criterion_name: 'Kekuatan Tarik',
      criterion_type: 'functional',
      standard_value: 100,  // kg
      actual_value: 85,     // kg
      result: 'fail',
      notes: 'Kekuatan kurang 15kg'
    }
  ]
}
```

### C. Complete Inspection

**Endpoint:** `POST /api/qc/inspections/:id/complete`

**Data:**
```javascript
{
  quantity_passed: 700,   // Unit yang lolos
  quantity_failed: 300,   // Unit yang reject
  items: [...],           // Array inspection items (di atas)
  notes: 'Batch quality below standard'
}
```

**Proses Internal:**
```javascript
// 1. Simpan inspection items ke database
// 2. Update inspection status (passed/failed/partial)
// 3. ⚡ AUTO-CREATE DEFECTS untuk failed items
// 4. Update stock (passed items masuk stock)
// 5. Update reference status (PO/WO)
// 6. Commit transaction
```

---

## 3️⃣ TAHAP AUTO-CREATE DEFECTS ⚡

### A. Logic Auto-Create

**File:** `apps/factory2-backend/src/controllers/qc/qcInspectionController.js`

**Lokasi di Code:** Line 820-900 (dalam `completeInspection`)

```javascript
// Setelah inspection items tersimpan...
if (quantity_failed > 0) {
  // 1. Cari semua inspection items yang failed
  const failedItems = await QCInspectionItem.findAll({
    where: {
      inspection_id: id,
      result: ['fail', 'reject']
    },
    transaction
  });

  // 2. Mapping criterion_type ke defect category & severity
  const defectTypes = {
    'dimensional': { 
      type: 'Dimensi Tidak Sesuai', 
      category: 'major',
      desc: 'Ukuran material tidak sesuai spesifikasi' 
    },
    'visual': { 
      type: 'Cacat Permukaan', 
      category: 'minor',
      desc: 'Terdapat cacat pada permukaan material/produk' 
    },
    'functional': { 
      type: 'Komponen Hilang', 
      category: 'critical',
      desc: 'Komponen penting hilang atau tidak berfungsi' 
    },
    'default': { 
      type: 'Kualitas Tidak Sesuai', 
      category: 'major',
      desc: 'Kualitas tidak memenuhi standar' 
    }
  };

  // 3. Create defect untuk setiap failed item
  for (const item of failedItems) {
    const defectInfo = defectTypes[item.criterion_type] || defectTypes['default'];
    
    // Hitung jumlah defect (distribusi proporsional)
    const defectQty = Math.ceil(quantity_failed / failedItems.length);

    // Insert defect record
    await req.factoryDb.query(`
      INSERT INTO qc_defects 
      (inspection_id, inspection_item_id, defect_type, defect_category, 
       description, quantity, location, status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, {
      replacements: [
        inspection.id,
        item.id,
        defectInfo.type,          // 'Dimensi Tidak Sesuai'
        defectInfo.category,      // 'major'
        defectInfo.desc,
        defectQty,                // 100 units
        'Detected during QC',
        'open',                   // Status awal
        `Auto-generated from inspection ${inspection.inspection_number} - ${item.criterion_name}: Expected ${item.standard_value}, Got ${item.actual_value}`
      ],
      transaction
    });
  }
}
```

### B. Contoh Result Auto-Create

**Input:**
- Inspection: INS-TEST-004
- quantity_failed: 300 units
- Failed items: 3 (Ketebalan, Warna, Kekuatan)

**Output Defects:**
```javascript
[
  {
    id: 52,
    inspection_id: 31,
    inspection_item_id: 101,
    defect_type: 'Dimensi Tidak Sesuai',
    defect_category: 'major',
    description: 'Ukuran material tidak sesuai spesifikasi',
    quantity: 100, // 300 / 3 items
    location: 'Detected during QC',
    status: 'open',
    notes: 'Auto-generated from inspection INS-TEST-004 - Ketebalan: Expected 2.5, Got 2.3'
  },
  {
    id: 53,
    inspection_id: 31,
    inspection_item_id: 102,
    defect_type: 'Cacat Permukaan',
    defect_category: 'minor',
    description: 'Terdapat cacat pada permukaan material/produk',
    quantity: 100,
    location: 'Detected during QC',
    status: 'open',
    notes: 'Auto-generated from inspection INS-TEST-004 - Warna: Expected 100, Got 75'
  },
  {
    id: 54,
    inspection_id: 31,
    inspection_item_id: 103,
    defect_type: 'Komponen Hilang',
    defect_category: 'critical',
    description: 'Komponen penting hilang atau tidak berfungsi',
    quantity: 100,
    location: 'Detected during QC',
    status: 'open',
    notes: 'Auto-generated from inspection INS-TEST-004 - Kekuatan Tarik: Expected 100, Got 85'
  }
]
```

---

## 4️⃣ TAHAP DEFECT MANAGEMENT

### A. View Defects

**Endpoint:** `GET /api/qc/defects`

**Filter Options:**
```javascript
{
  severity: 'critical',      // critical/major/minor
  status: 'open',            // open/in_progress/resolved
  item_type: 'material',     // material/product
  inspection_id: 31,
  start_date: '2025-10-01',
  end_date: '2025-10-31'
}
```

**Response:**
```javascript
{
  success: true,
  data: {
    defects: [
      {
        id: 54,
        inspection_number: 'INS-TEST-004',
        item_name: 'Kulit Sapi Premium',
        item_sku: 'F1-KULIT-001',
        defect_type: 'Komponen Hilang',
        severity: 'critical',
        quantity: 100,
        status: 'open',
        created_at: '2025-10-27T15:32:42.000Z'
      }
      // ... more defects
    ],
    pagination: {
      total: 54,
      page: 1,
      limit: 10,
      totalPages: 6
    }
  }
}
```

### B. Manual Create Defect

**Endpoint:** `POST /api/qc/defects`

**Use Case:** Defect ditemukan di luar inspection (customer complaint, warehouse finding, dll)

```javascript
{
  inspection_id: 31,
  defect_type: 'Customer Complaint',
  defect_category: 'major',
  quantity: 50,
  description: 'Warna pudar setelah pemakaian',
  location: 'Customer Return - Jakarta',
  notes: 'Batch BATCH-2025-001 komplain dari Toko ABC'
}
```

### C. Update Defect Status

**Endpoint:** `PUT /api/qc/defects/:id`

**Status Workflow:**
```
open → in_progress → resolved → closed
```

**Update Data:**
```javascript
{
  status: 'in_progress',
  corrective_action: 'Segregate defective items, rework if possible',
  action_taken_by: 5, // User ID
  estimated_completion: '2025-10-30'
}
```

---

## 5️⃣ TAHAP DASHBOARD ANALYTICS

### A. QC Dashboard Stats

**Endpoint:** `GET /api/qc/dashboard/stats`

**File:** `apps/factory2-backend/src/controllers/qc/qcStatisticsController.js`

**Data yang Dikumpulkan:**

```javascript
{
  summary: {
    totalInspections: 150,
    totalPassed: 105,
    totalFailed: 30,
    pendingApprovals: 15,
    passRate: 70.00  // (105/150) * 100
  },
  
  charts: {
    // Chart 1: Inspection Status
    inspectionsByStatus: [
      { status: 'passed', count: 105 },
      { status: 'failed', count: 30 },
      { status: 'partial', count: 10 },
      { status: 'pending', count: 5 }
    ],
    
    // Chart 2: By Item Type
    inspectionsByType: [
      { item_type: 'material', count: 90 },
      { item_type: 'product', count: 60 }
    ]
  },
  
  // Recent 10 inspections
  recentInspections: [
    {
      inspection_number: 'INS-TEST-004',
      item_name: 'Kulit Sapi Premium',
      status: 'partial',
      quantity_inspected: 1000,
      quantity_passed: 700,
      quantity_failed: 300,
      inspection_date: '2025-10-27'
    }
    // ... 9 more
  ],
  
  // Top 5 defects by quantity
  topDefects: [
    {
      defect_name: 'major',      // defect_category
      total_quantity: 1250,
      occurrences: 15           // berapa kali muncul
    },
    {
      defect_name: 'critical',
      total_quantity: 800,
      occurrences: 8
    },
    {
      defect_name: 'minor',
      total_quantity: 450,
      occurrences: 22
    }
  ]
}
```

### B. QC Statistics Detail

**Endpoint:** `GET /api/qc/statistics`

**Query Params:**
```javascript
{
  start_date: '2025-10-01',
  end_date: '2025-10-31',
  item_type: 'material'
}
```

**Response Analytics:**
```javascript
{
  totalInspections: 150,
  passRate: 70.00,
  
  inspectionsByStatus: [
    { status: 'passed', count: 105 },
    { status: 'failed', count: 30 },
    { status: 'partial', count: 10 },
    { status: 'pending', count: 5 }
  ],
  
  inspectionsByApproval: [
    { approval_status: 'approved', count: 120 },
    { approval_status: 'pending', count: 15 },
    { approval_status: 'rejected', count: 10 }
  ],
  
  // Defects grouped by severity
  defectsBySeverity: [
    { severity: 'critical', count: 25 },
    { severity: 'major', count: 85 },
    { severity: 'minor', count: 120 }
  ],
  
  recentInspections: [...],
  
  // Trend data untuk chart
  trend: {
    labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
    passed: [25, 28, 30, 22],
    failed: [8, 5, 10, 7]
  }
}
```

---

## 6️⃣ DATA FLOW DIAGRAM

```
┌─────────────────────────────────────────────────────────────┐
│                    1. PRODUKSI/RECEIVING                     │
├─────────────────────────────────────────────────────────────┤
│  Purchase Order → Material Received                          │
│  Work Order → Production Completed                           │
│                     ↓                                        │
│              Status: pending_qc                              │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────┐
│                   2. QC INSPECTION                           │
├─────────────────────────────────────────────────────────────┤
│  POST /api/qc/inspections                                    │
│    → Create inspection record                                │
│    → Status: pending                                         │
│                     ↓                                        │
│  QC Staff melakukan pemeriksaan                              │
│    → Input inspection items                                  │
│    → Mark result: pass/fail untuk setiap criterion          │
│                     ↓                                        │
│  POST /api/qc/inspections/:id/complete                       │
│    → Input quantity_passed & quantity_failed                 │
│    → Save inspection items                                   │
│    → Calculate status (passed/failed/partial)                │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────┐
│              3. AUTO-CREATE DEFECTS ⚡                        │
├─────────────────────────────────────────────────────────────┤
│  IF quantity_failed > 0:                                     │
│    1. Query failed inspection items                          │
│    2. FOR EACH failed item:                                  │
│       - Map criterion_type → defect category                 │
│         • dimensional → major                                │
│         • visual → minor                                     │
│         • functional → critical                              │
│       - Calculate defect quantity                            │
│       - INSERT INTO qc_defects                               │
│         (inspection_id, item_id, type, category,             │
│          quantity, status='open', notes)                     │
│    3. Log defect creation                                    │
│                     ↓                                        │
│  Result: 3 defect records created                            │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────┐
│                 4. DEFECT MANAGEMENT                         │
├─────────────────────────────────────────────────────────────┤
│  GET /api/qc/defects                                         │
│    → List all defects with filters                           │
│    → Show: inspection info, item info, severity, status      │
│                     ↓                                        │
│  PUT /api/qc/defects/:id                                     │
│    → Update status: open → in_progress → resolved           │
│    → Add corrective action                                   │
│    → Assign action_taken_by                                  │
│                     ↓                                        │
│  Manual defect creation via POST /api/qc/defects             │
│    → For defects found outside inspection                    │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────┐
│                 5. DASHBOARD ANALYTICS                       │
├─────────────────────────────────────────────────────────────┤
│  GET /api/qc/dashboard/stats                                 │
│    → Aggregate inspections by status                         │
│    → Calculate pass rate                                     │
│    → Group defects by severity                               │
│    → Top defects by quantity                                 │
│    → Recent inspections                                      │
│                     ↓                                        │
│  Frontend Dashboard displays:                                │
│    • Summary cards (total, passed, failed, pass rate)        │
│    • Pie chart: Inspections by status                        │
│    • Bar chart: Defects by severity                          │
│    • Table: Top defects                                      │
│    • Table: Recent inspections                               │
│    • Trend chart: Pass rate over time                        │
└─────────────────────────────────────────────────────────────┘
```

---

## 7️⃣ DATABASE SCHEMA RELATIONSHIPS

```sql
-- Inspection (parent)
qc_inspections
  ├─ inspection_number (PK)
  ├─ reference_type (PO/WO)
  ├─ reference_id
  ├─ item_type (material/product)
  ├─ item_id
  ├─ quantity_inspected
  ├─ quantity_passed
  ├─ quantity_failed
  └─ status (pending/passed/failed/partial)

-- Inspection Details (children)
qc_inspection_items
  ├─ inspection_id (FK → qc_inspections)
  ├─ standard_id (FK → qc_standards)
  ├─ parameter_name
  ├─ measured_value
  ├─ target_value
  └─ result (pass/fail/na)

-- Defects (auto-created from failed items)
qc_defects
  ├─ inspection_id (FK → qc_inspections)
  ├─ inspection_item_id (FK → qc_inspection_items)
  ├─ defect_type
  ├─ defect_category (critical/major/minor)
  ├─ quantity
  ├─ status (open/in_progress/resolved/closed)
  └─ notes (auto: "Auto-generated from inspection...")
```

---

## 8️⃣ KEY FEATURES

### ✅ Auto-Defect Creation
- **Trigger:** Inspection complete dengan `quantity_failed > 0`
- **Logic:** Untuk setiap inspection item yang result='fail', create defect record
- **Mapping:** criterion_type → defect category & severity
- **Distribution:** Quantity_failed dibagi proporsional ke failed items

### ✅ Defect Categorization
- **Critical:** Functional failures (komponen hilang, tidak berfungsi)
- **Major:** Dimensional issues (ukuran tidak sesuai)
- **Minor:** Visual defects (cacat permukaan, warna)

### ✅ Traceability
- Setiap defect ter-link ke:
  - Inspection record
  - Inspection item (criterion yang fail)
  - Original material/product
  - Batch number
  - Supplier/Work Order

### ✅ Dashboard Analytics
- Real-time statistics
- Trend analysis
- Top defects tracking
- Pass rate monitoring
- Defect severity distribution

---

## 9️⃣ WORKFLOW STATUS

```
INSPECTION STATUS:
pending → in_progress → completed (passed/failed/partial)
           ↓
    approval_status: pending → approved/rejected

DEFECT STATUS:
open → in_progress → resolved → closed
  ↓         ↓           ↓
notes  corrective   verified
       action
```

---

## 🔟 TESTING RESULTS

**Test Scenario:** Complete inspection dengan 3 failed items (70 passed, 30 failed)

**Input:**
```javascript
POST /api/qc/inspections/31/complete
{
  quantity_passed: 70,
  quantity_failed: 30,
  items: [
    { criterion_type: 'dimensional', result: 'fail', ... },
    { criterion_type: 'visual', result: 'fail', ... },
    { criterion_type: 'functional', result: 'fail', ... }
  ]
}
```

**Result:**
```
✅ Inspection completed: INS-TEST-004
✅ 3 defects auto-created:
   - ID 52: Dimensi Tidak Sesuai (major) - 10 units
   - ID 53: Cacat Permukaan (minor) - 10 units  
   - ID 54: Komponen Hilang (critical) - 10 units
✅ Total defects in system: 54 (was 51)
```

---

## 📝 SUMMARY

**Alur Lengkap:**
1. **Produksi/Receiving** → Material/Product ready for QC
2. **Create Inspection** → Record inspection dengan item details
3. **Perform Inspection** → QC staff input hasil pemeriksaan
4. **Complete Inspection** → Input passed/failed quantities + items
5. **Auto-Create Defects** ⚡ → System otomatis buat defect records untuk failed items
6. **Defect Management** → Track, update, resolve defects
7. **Dashboard Analytics** → Real-time monitoring & reporting

**Key Automation:**
- ⚡ **Auto-defect creation** saat inspection complete
- 🎯 **Smart categorization** berdasarkan criterion type
- 📊 **Real-time dashboard** update
- 🔗 **Full traceability** dari produksi sampai defect resolution

**Benefits:**
- ✅ No manual defect entry needed
- ✅ Consistent defect categorization
- ✅ Complete audit trail
- ✅ Data-driven quality decisions
- ✅ Faster issue identification and resolution
