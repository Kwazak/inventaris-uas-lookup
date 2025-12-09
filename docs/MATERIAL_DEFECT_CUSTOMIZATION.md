# Material Defect Tracking Customization

## Overview
Customized the Material Defect Tracking workflow to reflect the business process where material defects can only be returned to suppliers (not reworked internally) and require official documentation (surat jalan).

## Business Logic

### Material vs Product Defects
- **Material Defects**: 
  - Cannot be reworked internally
  - Must be returned to supplier
  - Require surat jalan (return document) in PDF format
  - Auto-created from QC Inspection failures
  - Users only edit to complete details

- **Product Defects**: 
  - Can be reworked internally
  - Can be scrapped/wasted
  - May be returned to supplier if applicable
  - Can be manually created

## Implementation Changes

### 1. Hide "Add Defect" Button for Materials
**File**: `frontend/src/pages/qc/QCDefects.jsx`

**Change**: The "Add Defect" button is now conditionally rendered:
```jsx
{itemType !== 'material' && (
  <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
    Add Defect
  </Button>
)}
```

**Reason**: Material defects are automatically created from QC Inspection failures. Users don't need to manually create them.

### 2. Action Buttons - Material vs Product
**File**: `frontend/src/pages/qc/QCDefects.jsx`

**Material Defects**: Only show "Return to Supplier" button
```jsx
{isMaterial ? (
  <Tooltip title="Return to Supplier">
    <Button
      type="primary"
      size="small"
      onClick={() => handleReturnToSupplier(record)}
      style={{ backgroundColor: '#722ed1', borderColor: '#722ed1' }}
    >
      Return to Supplier
    </Button>
  </Tooltip>
) : (
  // Product defects show Rework and Waste buttons
)}
```

**Product Defects**: Show "Rework" and "Waste" buttons as before

### 3. PDF Surat Jalan Generation
**File**: `frontend/src/pages/qc/QCDefects.jsx`

**New Function**: `handleReturnToSupplier(defect)`

**Features**:
- Generates professional PDF return document (surat jalan)
- Includes:
  - Company and supplier information
  - Defect details (code, inspection number, PO number)
  - Material details (name, SKU, quantity)
  - Defect type and severity
  - Root cause and description
  - Signature sections for QC and supplier
- Automatically updates defect status to `return_to_supplier` and `closed`
- Downloads PDF with filename: `Surat_Jalan_Retur_[DEFECT_CODE]_[TIMESTAMP].pdf`

**PDF Contents**:
1. **Header**: "SURAT JALAN RETUR BAHAN BAKU" with date
2. **From/To**: Company address → Supplier information
3. **Detail Retur**: 
   - Nomor Defect
   - Nomor Inspeksi
   - Nomor PO
   - Material name and SKU
   - Quantity returned
   - Defect type and severity
4. **Root Cause**: Reason for defect
5. **Description**: Detailed defect description
6. **Signatures**: QC officer and supplier receiver with dates
7. **Footer**: Official note about return document

### 4. Dependencies Added
**Package**: `jspdf` (installed in frontend)
```bash
npm install jspdf
```

**Import**:
```jsx
import jsPDF from 'jspdf';
```

## Complete Flow

### Material Defect Tracking Flow
1. **QC Inspection** → Material fails inspection
2. **Auto-create Defect** → System creates defect record with quantity_failed
3. **User Edits Defect** → User completes defect details (root cause, description, etc.)
4. **Return to Supplier** → Click button to:
   - Generate PDF surat jalan
   - Download document
   - Update defect status to `return_to_supplier` and `closed`
5. **Physical Return** → Use printed surat jalan for actual material return to supplier

### Product Defect Tracking Flow (Unchanged)
1. **QC Inspection** → Product fails inspection OR manual defect creation
2. **User Edits Defect** → Complete defect details
3. **Choose Action**:
   - **Rework** → Mark for internal rework
   - **Waste** → Mark as scrap/waste
   - **Return to Supplier** → If applicable (generates same PDF)

## Testing Checklist

### Material Defect Testing
- [ ] Navigate to "Defect Tracking Bahan Baku" (Material Defects)
- [ ] Verify "Add Defect" button is hidden
- [ ] Create a PO → Receive → QC Inspection → Mark as Failed
- [ ] Verify defect auto-created in Material Defects
- [ ] Edit defect to complete details
- [ ] Click "Return to Supplier" button
- [ ] Verify PDF downloads with correct information
- [ ] Verify defect status updates to "return_to_supplier"
- [ ] Check PDF content: company info, supplier info, material details, signatures

### Product Defect Testing
- [ ] Navigate to "Defect Tracking Produk" (Product Defects)
- [ ] Verify "Add Defect" button is visible
- [ ] Create product defect (manual or from QC)
- [ ] Verify "Rework" and "Waste" buttons visible
- [ ] Test Rework action
- [ ] Test Waste action

## Files Modified
1. `frontend/src/pages/qc/QCDefects.jsx`
   - Added jsPDF import
   - Conditional "Add Defect" button rendering
   - Conditional action buttons (material vs product)
   - New `handleReturnToSupplier()` function with PDF generation

## Database Impact
- No database schema changes required
- Uses existing `qc_defects.action_taken` field with value `'return_to_supplier'`
- Uses existing `qc_defects.status` field with value `'closed'`

## UI/UX Improvements
1. **Clearer Workflow**: Material defects now have distinct, simplified actions
2. **Prevents Errors**: Can't manually add material defects (auto-created only)
3. **Professional Documentation**: PDF surat jalan provides official return document
4. **Audit Trail**: All returns documented with timestamp and defect details

## Future Enhancements (Optional)
1. Email surat jalan directly to supplier
2. Track supplier acknowledgment of returns
3. Link returned materials to replacement POs
4. Generate periodic return reports
5. Multi-language support for PDF (English/Indonesian toggle)
6. Custom company logo and letterhead in PDF
7. QR code for document verification
8. Digital signatures integration

## Notes
- PDF generation happens client-side using jsPDF
- No backend changes required for PDF generation
- Surat jalan is in Indonesian as per business requirements
- Signature sections are blank for manual signing after printing
- Each PDF has unique filename to prevent overwrites
