# Defect Return to F1 - Implementation Complete

## Overview
Implemented complete defect return workflow for Factory 2 to return defective items from Factory 1 back to F1 for analysis and corrective action.

## Problem Statement
**Issue Found:** When semi-finished items from F1 fail QC inspection at F2, there was no mechanism to return these defective items back to F1. 

**Example:** 
- Transfer #1: 1000 pcs semi-finished from F1 → F2 (shipped)
- QC Inspection #5 at F2: 800 passed, 200 failed
- Defect #2: 200 pcs "Kualitas Tidak Sesuai" (major)
- **Problem:** No return transfer created for 200 defective units

## Solution Implemented

### Backend (Factory 2)

#### 1. New Controller: `defectReturnController.js`
Location: `apps/factory2-backend/src/controllers/defectReturnController.js`

**Endpoints:**
- `POST /api/qc/defects/:id/return-to-f1` - Create return request
- `GET /api/qc/defects/returns` - List all defect returns
- `POST /api/qc/defects/returns/:id/approve` - Admin approval
- `POST /api/qc/defects/returns/:id/ship` - Ship with surat jalan generation

**Key Features:**
- Creates `inter_factory_transfer` with `reference_type='defect_return'`
- Updates defect `corrective_action` to 'returned_to_f1'
- Approval workflow required before shipping
- Stock reduction on ship (F2 stock -= quantity)
- Generates surat jalan (delivery note) with defect details
- Syncs to F1 database (creates corresponding transfer record)

**Workflow:**
```
1. QC Inspector → Create Return Request (status: pending)
2. Admin → Approve Return (status: approved)
3. Admin → Ship Return + Input Driver/Vehicle (status: shipped)
   - Generate Surat Jalan
   - Reduce F2 stock
   - Sync to F1 database
4. F1 → Receive Return (status: received)
   - Increase F1 stock
```

#### 2. Routes Added
Location: `apps/factory2-backend/src/routes/qc.js`

```javascript
// Defect Returns to F1
router.post('/defects/:id/return-to-f1', defectReturnController.createDefectReturn);
router.get('/defects/returns', defectReturnController.getDefectReturns);
router.post('/defects/returns/:id/approve', defectReturnController.approveDefectReturn);
router.post('/defects/returns/:id/ship', defectReturnController.shipDefectReturn);
```

### Frontend

#### 1. QC Inspections Enhancement
Location: `frontend/src/pages/qc/QCInspections.jsx`

**Changes:**
- Added defect fetching in inspection detail modal
- Added "Return to F1" button for each defect (if not already returned)
- Created defect return modal for QC inspectors to initiate return

**Features:**
- Shows defects table in inspection detail
- Color-coded defect categories (critical=red, major=orange, minor=blue)
- Button disabled if defect already returned
- Simple form with optional notes

#### 2. New Page: Defect Returns Management
Location: `frontend/src/pages/qc/DefectReturns.jsx`

**Purpose:** Admin page to approve and ship defect returns

**Features:**
- Statistics dashboard (total, pending, approved, shipped, received)
- List of all defect returns with status
- Approve modal (admin adds approval notes)
- Ship modal (admin inputs driver name, vehicle number)
- Detail modal (view complete return information)
- Auto-generates surat jalan on ship

**Access:** Factory 2 only (QC Admin role)

**Route:** `/qc/defect-returns`

#### 3. Service Layer
Location: `frontend/src/services/qcService.js`

**New Functions:**
```javascript
getAllDefects(params)           // Get defects for inspection
createDefectReturn(defectId, data)  // Create return request
getDefectReturns(params)        // List all returns
approveDefectReturn(returnId, data) // Approve return
shipDefectReturn(returnId, data)    // Ship return
```

### Database

**Table Used:** `inter_factory_transfers`

**New Fields Utilized:**
- `reference_type` = 'defect_return'
- `reference_id` = defect_id
- `from_factory_id` = 2 (F2)
- `to_factory_id` = 1 (F1)
- `status` = 'pending' | 'approved' | 'shipped' | 'received'
- `driver_name` (for surat jalan)
- `vehicle_number` (for surat jalan)

**Defect Table Update:**
- `corrective_action` = 'returned_to_f1'

## User Workflow

### For QC Inspector (Factory 2):

1. Go to QC Inspections page
2. Click "Detail" on inspection with defects
3. See defects table with "Return to F1" buttons
4. Click "Return to F1" for specific defect
5. Add optional notes
6. Click "Buat Permintaan Return"
7. ✅ Request created, waiting for admin approval

### For Admin (Factory 2):

1. Go to **Defect Returns** page (`/qc/defect-returns`)
2. See pending returns in table
3. Click "Approve" on pending return
4. Add optional approval notes
5. Click "Approve"
6. Status changes to "Approved"
7. Click "Ship" on approved return
8. Input driver name and vehicle number
9. Add optional shipping notes
10. Click "Kirim & Generate Surat Jalan"
11. ✅ Return shipped, surat jalan generated, F2 stock reduced, synced to F1

### For Warehouse (Factory 1):

1. Go to Inter-Factory Transfers page
2. See incoming transfer from F2 (reference_type='defect_return')
3. Click "Receive" button
4. ✅ Return received, F1 stock increased

## Surat Jalan Content

Generated automatically when admin ships return:

```
Surat Jalan: SJ-YYYYMMDD-XXXXX
Tanggal: [Ship Date]
Dari: Factory 2 (Retail)
Ke: Factory 1 (Manufacturing)

Item: [Defect Type]
Quantity: [Defect Quantity] pcs
Kategori Defect: [critical/major/minor]
Deskripsi: [Defect Description]

Driver: [Driver Name]
Kendaraan: [Vehicle Number]

Catatan: [Shipping Notes]
```

## Benefits

1. **Quality Feedback Loop:** F1 receives defective items for analysis
2. **Inventory Accuracy:** Proper tracking of defect movements between factories
3. **Audit Trail:** Complete history of who requested, approved, and shipped
4. **Documentation:** Surat jalan for logistics and compliance
5. **Workflow Control:** Approval required before shipping
6. **Stock Sync:** Automatic stock adjustments in both factories

## Next Steps for User

1. **Test the workflow** with the existing defect #2 (200 pcs)
2. Navigate to QC Inspections
3. View inspection detail for QC-1762614242531
4. Click "Return to F1" on the defect
5. Admin approves and ships
6. F1 receives the return

## Files Modified/Created

### Backend (Factory 2):
- ✅ `apps/factory2-backend/src/controllers/defectReturnController.js` (NEW)
- ✅ `apps/factory2-backend/src/routes/qc.js` (MODIFIED)

### Frontend:
- ✅ `frontend/src/pages/qc/QCInspections.jsx` (MODIFIED)
- ✅ `frontend/src/pages/qc/DefectReturns.jsx` (NEW)
- ✅ `frontend/src/services/qcService.js` (MODIFIED)
- ✅ `frontend/src/App.jsx` (MODIFIED)

## Testing Checklist

- [ ] QC Inspector can create return request
- [ ] Request appears in Defect Returns page (pending)
- [ ] Admin can approve return
- [ ] Admin can ship return with driver/vehicle info
- [ ] Surat jalan is generated
- [ ] F2 stock is reduced on ship
- [ ] Transfer appears in F1 Inter-Factory Transfers
- [ ] F1 can receive the return
- [ ] F1 stock is increased on receive
- [ ] Defect corrective_action updated to 'returned_to_f1'

## Screenshots Guide

### 1. QC Inspection Detail - Defects Section
Look for the "Defect Items" section with "Return to F1" buttons

### 2. Defect Return Modal
Simple form with defect info and notes field

### 3. Defect Returns Page (Admin)
Statistics + table with Approve/Ship actions

### 4. Approve Modal
Admin approval form with defect details

### 5. Ship Modal
Driver, vehicle, and surat jalan generation

---

**Implementation Date:** November 8, 2025
**Status:** ✅ Complete - Ready for Testing
**Factory:** Factory 2 (with F1 integration)
