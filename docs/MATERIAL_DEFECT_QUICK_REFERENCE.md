# Material Defect Tracking - Quick Reference

## What Changed?

### 1. UI Changes - Material Defects Only

#### Before:
```
┌─────────────────────────────────────────┐
│ Defect Tracking Bahan Baku              │
│                    [+ Add Defect] ←─────┼── Button always visible
├─────────────────────────────────────────┤
│ Table with actions:                     │
│ [Rework] [Waste] [Edit] [Delete] ←──────┼── All actions available
└─────────────────────────────────────────┘
```

#### After:
```
┌─────────────────────────────────────────┐
│ Defect Tracking Bahan Baku              │
│                    (no Add button) ←────┼── Hidden for materials
├─────────────────────────────────────────┤
│ Table with actions:                     │
│ [Return to Supplier] [Edit] [Delete] ←──┼── Only return action
└─────────────────────────────────────────┘
```

### 2. Workflow Changes

#### Material Defect Flow:
```
PO Receive
    ↓
Create QC Inspection (auto)
    ↓
Complete Inspection → Fail
    ↓
Create Defect (auto) ← USER CANNOT MANUALLY CREATE
    ↓
User Edits Defect (complete details)
    ↓
Click "Return to Supplier"
    ↓
Generate PDF Surat Jalan ← NEW FEATURE
    ↓
Update Status: return_to_supplier
```

#### Product Defect Flow (unchanged):
```
QC Inspection Fail OR Manual Creation ← CAN MANUALLY CREATE
    ↓
User Edits Defect
    ↓
Choose Action:
  - Rework
  - Waste
  - Return to Supplier (optional)
```

## Code Changes Summary

### File: frontend/src/pages/qc/QCDefects.jsx

#### 1. Added Import
```javascript
import jsPDF from 'jspdf';
```

#### 2. Conditional Add Button (Line ~595)
```jsx
{itemType !== 'material' && (
  <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
    Add Defect
  </Button>
)}
```

#### 3. Conditional Action Buttons (Line ~420)
```jsx
render: (_, record) => {
  const isMaterial = record.item_type === 'material';
  
  return (
    <Space>
      {(!record.action_taken || record.action_taken === 'pending') && (
        <>
          {isMaterial ? (
            // Only Return to Supplier for materials
            <Button onClick={() => handleReturnToSupplier(record)}>
              Return to Supplier
            </Button>
          ) : (
            // Rework and Waste for products
            <>
              <Button onClick={() => handleActionTaken(record.id, 'rework')}>
                Rework
              </Button>
              <Button onClick={() => handleActionTaken(record.id, 'scrap')}>
                Waste
              </Button>
            </>
          )}
        </>
      )}
      {/* Edit and Delete always available */}
    </Space>
  );
}
```

#### 4. New Function: handleReturnToSupplier (Line ~255)
```javascript
const handleReturnToSupplier = async (defect) => {
  // 1. Fetch full defect details
  const response = await api.get(`/qc/defects/${defect.id}`);
  const fullDefect = response.data;

  // 2. Create PDF using jsPDF
  const pdf = new jsPDF();
  
  // 3. Add content to PDF
  // - Header: SURAT JALAN RETUR BAHAN BAKU
  // - Company info → Supplier info
  // - Defect details
  // - Material details
  // - Root cause & description
  // - Signature sections
  
  // 4. Save PDF
  pdf.save(`Surat_Jalan_Retur_${defect.defect_code}_${Date.now()}.pdf`);
  
  // 5. Update defect status
  await api.patch(`/qc/defects/${defect.id}`, {
    action_taken: 'return_to_supplier',
    status: 'closed'
  });
  
  // 6. Refresh table
  fetchDefects();
};
```

## PDF Surat Jalan Contents

```
╔════════════════════════════════════════════════════════╗
║        SURAT JALAN RETUR BAHAN BAKU                   ║
║              Tanggal: 1 Januari 2024                  ║
╠════════════════════════════════════════════════════════╣
║                                                        ║
║ Dari:                      Kepada Supplier:           ║
║ PT. Manufacturing Factory  [Supplier Name]            ║
║ Jl. Industri No. 123       [Contact Person]          ║
║ Jakarta, Indonesia                                    ║
║                                                        ║
╠════════════════════════════════════════════════════════╣
║ Detail Retur:                                         ║
║                                                        ║
║ Nomor Defect:      [DEF-20240101-0001]               ║
║ Nomor Inspeksi:    [QC-20240101-0001]                ║
║ Nomor PO:          [PO-20240101-0001]                ║
║ Nama Material:     [Material Name]                    ║
║ SKU Material:      [MAT-001]                          ║
║ Jumlah Retur:      [100 kg]                           ║
║ Tipe Defect:       [Quality]                          ║
║ Severity:          [Critical]                         ║
║                                                        ║
║ Penyebab Defect:                                      ║
║ [Supplier quality control issue]                      ║
║                                                        ║
║ Deskripsi:                                            ║
║ [Detailed description of the defect]                  ║
║                                                        ║
╠════════════════════════════════════════════════════════╣
║ Tanda Tangan:                                         ║
║                                                        ║
║ Petugas QC:           Penerima (Supplier):           ║
║                                                        ║
║ ________________      ________________                ║
║ Tanggal: 1/1/2024     Tanggal: __________            ║
║                                                        ║
╠════════════════════════════════════════════════════════╣
║ Catatan: Surat jalan ini merupakan bukti retur       ║
║ bahan baku yang tidak memenuhi standar kualitas.     ║
╚════════════════════════════════════════════════════════╝
```

## Testing Commands

### Start the application:
```powershell
# Terminal 1 - Factory 1 Backend
cd apps\factory1-backend
npm start

# Terminal 2 - Factory 2 Backend
cd apps\factory2-backend
npm start

# Terminal 3 - Frontend
cd frontend
npm start
```

### Access URLs:
- Frontend: http://localhost:3000
- F1 Backend: http://localhost:5001
- F2 Backend: http://localhost:5002

### Test Navigation:
1. Login to application
2. Navigate to: QC → Defect Tracking Bahan Baku
3. Verify: No "Add Defect" button
4. Verify: Only "Return to Supplier" in actions
5. Click "Return to Supplier" on a defect
6. Verify: PDF downloads

## Key Benefits

### Business Benefits:
✅ **Accurate Workflow**: Materials can't be reworked internally, only returned
✅ **Official Documentation**: PDF surat jalan provides audit trail
✅ **Reduced Errors**: Can't manually create material defects
✅ **Clear Process**: Simple, guided workflow for QC staff

### Technical Benefits:
✅ **No Backend Changes**: PDF generated client-side
✅ **Conditional UI**: Dynamic based on item type
✅ **Reusable Pattern**: Same pattern can apply to other workflows
✅ **Type Safety**: Uses existing itemType field

## Rollback (If Needed)

If issues occur, rollback steps:
```powershell
# 1. Restore previous QCDefects.jsx
cd frontend\src\pages\qc
git checkout HEAD~1 QCDefects.jsx

# 2. Uninstall jsPDF (optional)
cd frontend
npm uninstall jspdf

# 3. Restart frontend
npm start
```

## Next Steps

Optional enhancements:
1. Add company logo to PDF header
2. Email PDF to supplier automatically
3. Track supplier acknowledgment
4. Multi-language PDF support
5. Digital signature integration
6. QR code for document verification
