# Complete End-to-End Inventory Flow - Documentation

## Overview
Sistem testing lengkap untuk alur inventory dari Factory 1 ke Factory 2, mencakup production, QC, transfer, assembly, hingga produk siap jual.

## Test Scripts

### 1. Phase 1: Factory 1 Operations
**File:** `test-complete-end-to-end-flow.js`

**Skenario:**
1. ✅ Clear all data (F1 & F2)
2. ✅ Create suppliers (PT Kain Nusantara untuk Canvas, CV Kulit Jaya untuk Leather)
3. ✅ Create raw materials (Kain Canvas Premium, Kulit Sapi Grade A)
4. ✅ Purchase Orders dan receive
5. ✅ QC Inspection untuk materials (60% pass, 40% fail dengan defect tracking)
6. ✅ Create products:
   - 3 Upper Sandal (Classic, Sport, Premium)
   - 2 Boot (Casual, Outdoor)
7. ✅ Create BOM (Bill of Materials)
   - Upper Sandal: 2 meter Canvas per unit
   - Boot: 3 meter Leather per unit
8. ✅ Create Work Orders
9. ✅ Production completion
10. ✅ QC Production (60% pass, 40% fail dengan defect tracking)
11. ✅ Transfer ke F2:
    - Upper Sandal → sebagai **material** (perlu QC di F2)
    - Boot → sebagai **product** (langsung masuk stock, no QC)

**Run:**
```powershell
node test-complete-end-to-end-flow.js
```

### 2. Phase 2: Factory 2 Operations
**File:** `test-complete-flow-phase2.js`

**Skenario:**
1. ✅ Receive transfers dari F1
2. ✅ QC untuk Upper Sandal (60% pass, 40% fail)
3. ✅ **Return failed items ke F1** (create return transfer)
4. ✅ Boot langsung masuk stock products (no QC needed)
5. ✅ Create supplier bottom sandal (CV Sole Indonesia)
6. ✅ Create raw material (Bottom Sandal EVA)
7. ✅ Purchase Order bottom (20 pcs)
8. ✅ QC bottom (60% pass, 40% fail dengan defect tracking)
9. ✅ Assembly sandal (upper + bottom)
10. ✅ QC Final assembled sandal (60% pass, 40% fail)
11. ✅ **Passed products ready to sell**

**Run:**
```powershell
node test-complete-flow-phase2.js
```

### 3. Complete Flow Runner
**File:** `run-complete-flow-test.ps1`

PowerShell script untuk menjalankan Phase 1 dan Phase 2 secara berurutan.

**Run:**
```powershell
.\run-complete-flow-test.ps1
```

## Frontend - Returns from F2 Page

### Halaman Baru: Pengembalian dari Factory 2
**File:** `frontend/src/pages/interFactory/ReturnsFromF2.jsx`

**URL:** `/returns-from-f2`

**Fitur:**
- ✅ Display returns dari F2 ke F1 (filter: from_factory_id=2, to_factory_id=1)
- ✅ Statistics cards (Total, Pending, Approved, Received)
- ✅ Table view dengan columns:
  - Transfer Number
  - Item Type (Material/Product)
  - Quantity
  - Status
  - Request Notes
  - Tanggal
  - Actions
- ✅ Actions:
  - **Pending:** Setujui / Tolak buttons
  - **Approved/Shipped:** Terima button
  - **Received:** Status tag "Selesai"
  - **Rejected:** Status tag "Ditolak"

**Tech Stack:**
- Ant Design components (Table, Card, Statistic, Tag, Button, etc.)
- React Hooks (useState, useEffect)
- Ant Design message notifications

**Menu Location:**
- Sidebar → "Returns from F2" (dengan icon RollbackOutlined)

## Schema Fixes Applied

Selama development, beberapa perbedaan schema ditemukan dan di-fix:

### 1. Suppliers Table
- ❌ `contact_person` → ✅ `contact`
- ❌ `email` → ✅ (tidak ada di schema)

### 2. Purchase Orders Table
- ❌ `expected_delivery` → ✅ (tidak ada di schema)
- ❌ `status='completed'` → ✅ `status='received'`

### 3. QC Defects Table
- ❌ `severity` → ✅ (tidak ada di schema)
- ❌ `root_cause_6m` → ✅ (tidak ada di schema)
- ✅ `defect_category` adalah ENUM: 'critical', 'major', 'minor'
- ❌ `status='quarantine'` → ✅ `status='open'`
- ❌ `status='rejected'` → ✅ `status='open'`

### 4. Bill of Materials Table
- ❌ `created_at`, `updated_at` → ✅ (tidak ada di schema)

## Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         FACTORY 1 (Phase 1)                      │
├─────────────────────────────────────────────────────────────────┤
│ 1. Suppliers → Materials (Canvas, Leather)                       │
│ 2. PO → Receive → QC (60/40)                                    │
│ 3. Products (3 Upper, 2 Boot) + BOM                             │
│ 4. WO → Production → QC (60/40)                                 │
│ 5. Transfer to F2:                                              │
│    - Upper Sandal (material) → Need QC                          │
│    - Boot (product) → Direct to stock                           │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                         FACTORY 2 (Phase 2)                      │
├─────────────────────────────────────────────────────────────────┤
│ 1. Receive transfers                                            │
│ 2. Upper QC (60/40) → Failed items RETURN to F1 ✨              │
│ 3. Boot → Direct to products stock (no QC) ✨                   │
│ 4. Bottom supplier → PO → QC (60/40)                            │
│ 5. Assembly (Upper + Bottom = Sandal)                           │
│ 6. Final QC (60/40)                                             │
│ 7. ✅ READY TO SELL                                             │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                  F1 - Returns from F2 Page                       │
├─────────────────────────────────────────────────────────────────┤
│ • View rejected items from F2                                   │
│ • Approve/Reject returns                                        │
│ • Receive back to inventory                                     │
└─────────────────────────────────────────────────────────────────┘
```

## Key Features

### 1. QC Inspection with Defect Tracking
- Setiap QC inspection mencatat passed/failed quantities
- Failed items mendapat defect record dengan:
  - Defect type
  - Category (critical/major/minor)
  - Description
  - Corrective action
  - Status

### 2. Inter-Factory Returns
- F2 bisa reject failed items dan return ke F1
- F1 memiliki halaman khusus untuk menerima/menolak returns
- Tracking lengkap dari request hingga receive

### 3. Different Item Type Handling
- **Material:** Perlu QC di receiving factory
- **Product:** Langsung masuk stock (no QC)

### 4. Assembly with BOM
- F2 merakit sandal dari upper + bottom components
- QC final sebelum ready to sell

## Expected Results

Setelah complete flow test berhasil:

### Factory 1:
- ✅ Suppliers: 2 suppliers
- ✅ Raw materials: Canvas (stock setelah QC), Leather (stock setelah QC)
- ✅ Products: 5 products dengan stock setelah production QC
- ✅ QC Inspections: Multiple inspections dengan defects logged
- ✅ Inter-factory transfers: Sent to F2

### Factory 2:
- ✅ Raw materials: Upper components (passed QC only)
- ✅ Products: Boots (dari F1) + Assembled sandals (passed final QC)
- ✅ QC Inspections: Material QC, assembly QC
- ✅ Return transfers: Failed upper components returned to F1
- ✅ **READY TO SELL:** Sandals in products stock

### Returns Page (F1):
- ✅ List of returns from F2
- ✅ Pending returns dapat di-approve/reject
- ✅ Approved returns dapat di-receive
- ✅ Statistics tracking

## How to Test in UI

1. **Start all servers:**
   ```powershell
   .\scripts\force-start-all-servers.ps1
   ```

2. **Run complete flow test:**
   ```powershell
   node test-complete-end-to-end-flow.js
   node test-complete-flow-phase2.js
   ```

3. **Check in Browser:**
   - Login as F1 user
   - Navigate to `/returns-from-f2`
   - Verify rejected items from F2 are shown
   - Test approve/reject/receive actions

4. **Dashboards to Check:**
   - F1 Dashboard: Stock levels after production & transfer
   - F2 Dashboard: Finished products ready to sell
   - QC Dashboard: Inspection statistics
   - Inter-Factory Transfers: Transfer history

## Notes

- ✅ All quantity displays use integers for 'pcs' unit
- ✅ Defect tracking integrated dengan QC inspections
- ✅ Return workflow complete dari F2 ke F1
- ✅ Frontend menggunakan Ant Design (bukan Material-UI)
- ✅ Schema compatibility checked dan di-fix

## Future Enhancements

- [ ] Email notifications untuk returns
- [ ] Automated approval untuk low-value returns
- [ ] Return shipping labels generation
- [ ] Return statistics dashboard
- [ ] Rework tracking untuk failed items
