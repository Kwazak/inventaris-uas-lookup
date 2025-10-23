# 🧪 Frontend QC Testing Guide - Manual Testing Checklist

**Date:** October 21, 2025  
**Tester:** [Your Name]  
**Environment:** Development (localhost)  
**Backend:** http://localhost:5000  
**Frontend:** http://localhost:3000  

---

## 📋 Pre-Testing Checklist

### Backend Status
- [ ] Backend running on port 5000
- [ ] Database connected successfully
- [ ] Test with: `curl http://localhost:5000/api` or check terminal logs

### Frontend Status
- [ ] Frontend running on port 3000
- [ ] No build errors in terminal
- [ ] Browser console open (F12) for error monitoring

### Authentication
- [ ] Admin user credentials ready
  - Default: `admin@factory.com` / `Admin123!`
- [ ] Can access login page: http://localhost:3000/login

---

## 🧪 TEST 1: QC Standards Page

**URL:** http://localhost:3000/qc/standards

### 1.1 Page Load & Initial State

**Steps:**
1. Navigate to QC Standards page
2. Observe page load time
3. Check table rendering
4. Check statistics cards

**Expected Results:**
- [ ] Page loads within 2 seconds
- [ ] Table displays with columns: Standard Code, Item, Parameter, Min/Max/Target, Unit, Status
- [ ] Statistics cards show correct counts (Active, Inactive, Total)
- [ ] No console errors (check F12)

**Actual Results:**
```
Status: [ PASS / FAIL ]
Load Time: ___ seconds
Total Standards Shown: ___
Console Errors: [ YES / NO ]
Notes: _________________________________
```

---

### 1.2 Search Functionality

**Steps:**
1. Enter search term in search box (e.g., "weight", "dimension")
2. Press Enter or click search icon
3. Observe filtered results

**Expected Results:**
- [ ] Table updates with filtered results
- [ ] Only matching standards shown
- [ ] Clear button appears to reset search

**Test Cases:**
| Search Term | Expected Count | Actual Count | Pass/Fail |
|-------------|----------------|--------------|-----------|
| "weight"    | ≥1             | ___          | [ ]       |
| "dimension" | ≥1             | ___          | [ ]       |
| "invalid123"| 0              | ___          | [ ]       |

---

### 1.3 Filter by Item Type

**Steps:**
1. Click "Item Type" dropdown
2. Select "Material"
3. Observe filtered results
4. Repeat for "Product"

**Expected Results:**
- [ ] Filter dropdown shows: All, Material, Product
- [ ] Table updates when filter selected
- [ ] Only standards for selected type shown

**Test Results:**
```
Material Filter: [ PASS / FAIL ]
Product Filter: [ PASS / FAIL ]
All (Reset): [ PASS / FAIL ]
```

---

### 1.4 Filter by Status

**Steps:**
1. Click "Status" dropdown
2. Select "Active"
3. Observe filtered results
4. Select "Inactive"

**Expected Results:**
- [ ] Filter dropdown shows: All, Active, Inactive
- [ ] Table updates when filter selected
- [ ] Only standards with matching status shown
- [ ] Active standards have green tag
- [ ] Inactive standards have red tag

**Test Results:**
```
Active Filter: [ PASS / FAIL ]
Inactive Filter: [ PASS / FAIL ]
Status Tags Correct: [ PASS / FAIL ]
```

---

### 1.5 Create New Standard

**Steps:**
1. Click "Buat Standar Baru" button
2. Fill form:
   - Standard Code: `TEST-STD-001`
   - Item Type: Material
   - Item: Select first material
   - Parameter Name: `Test Weight`
   - Min Value: `10`
   - Max Value: `20`
   - Target Value: `15`
   - Unit: `kg`
   - Status: Active
3. Click "Simpan"

**Expected Results:**
- [ ] Modal opens with form
- [ ] All fields are present and labeled
- [ ] Item dropdown populated (materials/products)
- [ ] Validation works (required fields)
- [ ] Success message appears
- [ ] Table refreshes with new standard
- [ ] Modal closes automatically

**Test Results:**
```
Modal Opens: [ PASS / FAIL ]
Form Validation: [ PASS / FAIL ]
Submission Success: [ PASS / FAIL ]
Table Refreshes: [ PASS / FAIL ]
Success Message: [ PASS / FAIL ]

Notes: _________________________________
```

---

### 1.6 Edit Existing Standard

**Steps:**
1. Find the standard created in 1.5
2. Click Edit icon (pencil)
3. Change Parameter Name to `Test Weight Updated`
4. Change Max Value to `25`
5. Click "Simpan"

**Expected Results:**
- [ ] Modal opens with pre-filled data
- [ ] All fields editable
- [ ] Changes save successfully
- [ ] Table reflects updates
- [ ] Success message appears

**Test Results:**
```
Edit Modal Opens: [ PASS / FAIL ]
Data Pre-filled: [ PASS / FAIL ]
Update Success: [ PASS / FAIL ]
Changes Reflected: [ PASS / FAIL ]
```

---

### 1.7 Delete Standard

**Steps:**
1. Find test standard
2. Click Delete icon (trash)
3. Confirm deletion in popup
4. Observe result

**Expected Results:**
- [ ] Confirmation dialog appears
- [ ] Dialog has "Ya" and "Tidak" buttons
- [ ] Clicking "Ya" deletes the standard
- [ ] Success message appears
- [ ] Standard removed from table
- [ ] Statistics updated

**Test Results:**
```
Confirmation Dialog: [ PASS / FAIL ]
Deletion Success: [ PASS / FAIL ]
Table Updates: [ PASS / FAIL ]
Stats Update: [ PASS / FAIL ]
```

---

### 1.8 Pagination

**Steps:**
1. Observe pagination controls
2. Change page size (10, 20, 50)
3. Navigate to next/previous pages
4. Jump to specific page

**Expected Results:**
- [ ] Pagination shows total records
- [ ] Page size selector works
- [ ] Next/Previous buttons enabled/disabled correctly
- [ ] Table updates when changing pages

**Test Results:**
```
Page Size Change: [ PASS / FAIL ]
Navigation Works: [ PASS / FAIL ]
Total Count Correct: [ PASS / FAIL ]
```

---

### 1.9 Console Error Check

**Action:** Check browser console (F12) for any errors during all above tests

**Expected Results:**
- [ ] No JavaScript errors
- [ ] No failed API requests (check Network tab)
- [ ] No React warnings

**Console Output:**
```
JavaScript Errors: [ YES / NO ]
API Failures: [ YES / NO ]
Warnings: [ YES / NO ]

If errors found, paste here:
_________________________________
```

---

## 🧪 TEST 2: QC Inspections Page

**URL:** http://localhost:3000/qc/inspections

### 2.1 Page Load & Statistics

**Steps:**
1. Navigate to QC Inspections page
2. Observe statistics cards
3. Check table rendering

**Expected Results:**
- [ ] Page loads within 2 seconds
- [ ] 4 statistics cards: Total, Pending, Passed, Failed
- [ ] Statistics show correct counts with colors
- [ ] Table displays inspection data

**Test Results:**
```
Page Load: [ PASS / FAIL ]
Statistics Cards: [ PASS / FAIL ]
Table Renders: [ PASS / FAIL ]
Load Time: ___ seconds
```

---

### 2.2 Search & Filters

**Steps:**
1. Test search by inspection number
2. Filter by status (Pending/Passed/Failed)
3. Filter by item type (Material/Product)
4. Filter by approval status

**Expected Results:**
- [ ] Search works for inspection number, batch, reference
- [ ] Status filter updates table
- [ ] Item type filter works
- [ ] Approval status filter works
- [ ] Clear filters button resets all

**Test Cases:**
| Filter Type | Value | Result | Pass/Fail |
|-------------|-------|--------|-----------|
| Status      | Pending | Shows pending only | [ ] |
| Status      | Passed  | Shows passed only  | [ ] |
| Status      | Failed  | Shows failed only  | [ ] |
| Item Type   | Material | Shows materials   | [ ] |
| Item Type   | Product  | Shows products    | [ ] |

---

### 2.3 Create Inspection - Auto-Generate Check

**Steps:**
1. Click "Buat Inspeksi Baru"
2. **DO NOT FILL ANYTHING YET**
3. Observe auto-generated fields

**Expected Results:**
- [ ] Modal opens
- [ ] **Nomor Referensi** auto-filled with format: `STK-YYYYMMDD-XXX`
- [ ] **Nomor Batch** auto-filled with format: `BATCH-YYYYMMDD-XXXX`
- [ ] Reference Type default: "Stock"
- [ ] Item Type default: "Material"
- [ ] Tanggal Inspeksi empty (requires user input)

**Test Results:**
```
Modal Opens: [ PASS / FAIL ]
Ref Number Auto-Generated: [ PASS / FAIL ]
  Format Correct: [ PASS / FAIL ]
  Value: ___________________
Batch Number Auto-Generated: [ PASS / FAIL ]
  Format Correct: [ PASS / FAIL ]
  Value: ___________________
```

---

### 2.4 Create Inspection - Ref Number Dynamic Update

**Steps:**
1. In open modal, change "Tipe Referensi"
2. Select "Work Order"
3. Observe Nomor Referensi
4. Change to "Purchase Order"
5. Change to "Stock"

**Expected Results:**
- [ ] Nomor Referensi updates automatically when type changes
- [ ] Work Order → `WO-YYYYMMDD-XXX`
- [ ] Purchase Order → `PO-YYYYMMDD-XXX`
- [ ] Stock → `STK-YYYYMMDD-XXX`

**Test Results:**
```
Auto-Update Works: [ PASS / FAIL ]
WO Prefix: [ PASS / FAIL ] - Value: ___________
PO Prefix: [ PASS / FAIL ] - Value: ___________
STK Prefix: [ PASS / FAIL ] - Value: ___________
```

---

### 2.5 Create Inspection - Regenerate Buttons

**Steps:**
1. Click reload icon (🔄) next to Nomor Referensi
2. Observe new number generated
3. Click reload icon next to Nomor Batch
4. Observe new number generated

**Expected Results:**
- [ ] Reload icons visible and clickable
- [ ] Clicking generates new random number
- [ ] Format remains correct
- [ ] Numbers are different each time

**Test Results:**
```
Ref Reload Icon: [ PASS / FAIL ]
  Old Value: ___________
  New Value: ___________
Batch Reload Icon: [ PASS / FAIL ]
  Old Value: ___________
  New Value: ___________
```

---

### 2.6 Create Inspection - Item Dropdown (Bug Fix Verification)

**Steps:**
1. Set "Tipe Item" to "Material"
2. Click "Item" dropdown
3. **CHECK CONSOLE** (F12) for logs
4. Count items shown
5. Change to "Product"
6. Click "Item" dropdown again
7. Count items

**Expected Results:**
- [ ] Material dropdown shows 5 materials
- [ ] Console logs show:
  ```
  📦 Materials API Response: {success: true, data: Array(5), ...}
  ✅ Materials Count: 5
  ```
- [ ] Product dropdown shows 5 products
- [ ] Console logs show:
  ```
  📦 Products API Response: {success: true, data: Array(5), ...}
  ✅ Products Count: 5
  ```
- [ ] **NO "Tidak ada data" message**

**Test Results:**
```
Material Dropdown: [ PASS / FAIL ]
  Count: ___
  Console Log OK: [ PASS / FAIL ]
  
Product Dropdown: [ PASS / FAIL ]
  Count: ___
  Console Log OK: [ PASS / FAIL ]

Bug Fixed: [ YES / NO ]
```

**Screenshot Required:** Take screenshot of dropdown with items shown

---

### 2.7 Create Inspection - Complete Form Submission

**Steps:**
1. Fill complete form:
   - Tanggal Inspeksi: Today
   - Tipe Referensi: Work Order
   - Nomor Referensi: (auto-generated)
   - Tipe Item: Material
   - Item: Select "RM-KULIT-001"
   - Nomor Batch: (auto-generated)
   - Jumlah Diperiksa: 100
   - Catatan: "Test inspection"
2. Click "Tambah Item Inspeksi"
3. Fill inspection item:
   - Standar QC: Select any standard
   - Nilai Terukur: 15
   - Hasil: Pass
   - Remarks: "OK"
4. Click "Simpan"

**Expected Results:**
- [ ] All fields accept input
- [ ] Validation works (required fields)
- [ ] Can add multiple inspection items
- [ ] Success message appears
- [ ] Modal closes
- [ ] Table refreshes with new inspection
- [ ] New inspection has "Pending" status

**Test Results:**
```
Form Validation: [ PASS / FAIL ]
Add Item Works: [ PASS / FAIL ]
Submission Success: [ PASS / FAIL ]
Table Refreshes: [ PASS / FAIL ]
Status Correct: [ PASS / FAIL ]

Inspection Number Created: _______________
```

---

### 2.8 Approve Inspection

**Steps:**
1. Find inspection created in 2.7
2. Click "Approve" button (checkmark icon)
3. Confirm action
4. Observe result

**Expected Results:**
- [ ] Approve button visible for pending inspections
- [ ] Confirmation dialog appears (optional)
- [ ] Success message shown
- [ ] Inspection status changes to "Passed" or "Failed" (based on items)
- [ ] Approval status becomes "Approved"
- [ ] Statistics update

**Test Results:**
```
Approve Button: [ PASS / FAIL ]
Status Updates: [ PASS / FAIL ]
Stats Update: [ PASS / FAIL ]

Final Status: ___________
Approval Status: ___________
```

---

### 2.9 Reject Inspection

**Steps:**
1. Create another test inspection (repeat 2.7)
2. Click "Reject" button
3. Enter rejection reason: "Test rejection"
4. Confirm

**Expected Results:**
- [ ] Reject button visible
- [ ] Modal asks for rejection reason
- [ ] Reason field required
- [ ] Success message shown
- [ ] Approval status becomes "Rejected"
- [ ] Rejection reason stored

**Test Results:**
```
Reject Button: [ PASS / FAIL ]
Reason Required: [ PASS / FAIL ]
Status Updates: [ PASS / FAIL ]
Rejection Stored: [ PASS / FAIL ]
```

---

### 2.10 View Inspection Details

**Steps:**
1. Click "View" icon (eye) on any inspection
2. Observe details shown

**Expected Results:**
- [ ] Details page/modal opens
- [ ] Shows all inspection data
- [ ] Shows inspection items with results
- [ ] Shows defects if any
- [ ] Shows approval information

**Test Results:**
```
Details View Opens: [ PASS / FAIL ]
All Data Shown: [ PASS / FAIL ]
Items Displayed: [ PASS / FAIL ]
```

---

### 2.11 Delete Inspection

**Steps:**
1. Find test inspection
2. Click Delete icon
3. Confirm deletion

**Expected Results:**
- [ ] Confirmation dialog appears
- [ ] Deletion succeeds
- [ ] Inspection removed from table
- [ ] Statistics update

**Test Results:**
```
Delete Works: [ PASS / FAIL ]
Stats Update: [ PASS / FAIL ]
```

---

### 2.12 Console Error Check

**Action:** Review browser console for all 2.x tests

**Expected Results:**
- [ ] No JavaScript errors
- [ ] No failed API requests
- [ ] Console logs show correct data (materials/products count)
- [ ] No React warnings

**Console Summary:**
```
Total Errors: ___
Total Warnings: ___
API Failures: ___

Critical Issues:
_________________________________
```

---

## 📊 TEST SUMMARY

### QC Standards Page Results

| Test | Status | Notes |
|------|--------|-------|
| 1.1 Page Load | [ ] | |
| 1.2 Search | [ ] | |
| 1.3 Filter Item Type | [ ] | |
| 1.4 Filter Status | [ ] | |
| 1.5 Create Standard | [ ] | |
| 1.6 Edit Standard | [ ] | |
| 1.7 Delete Standard | [ ] | |
| 1.8 Pagination | [ ] | |
| 1.9 Console Check | [ ] | |

**Overall Score:** ___ / 9 tests passed

---

### QC Inspections Page Results

| Test | Status | Notes |
|------|--------|-------|
| 2.1 Page Load | [ ] | |
| 2.2 Search & Filters | [ ] | |
| 2.3 Auto-Generate | [ ] | |
| 2.4 Dynamic Ref Update | [ ] | |
| 2.5 Regenerate Buttons | [ ] | |
| 2.6 Item Dropdown (Bug Fix) | [ ] | |
| 2.7 Form Submission | [ ] | |
| 2.8 Approve | [ ] | |
| 2.9 Reject | [ ] | |
| 2.10 View Details | [ ] | |
| 2.11 Delete | [ ] | |
| 2.12 Console Check | [ ] | |

**Overall Score:** ___ / 12 tests passed

---

## 🐛 ISSUES FOUND

### Critical Issues (Blockers)
```
1. 
2. 
3. 
```

### Major Issues (Impact functionality)
```
1. 
2. 
3. 
```

### Minor Issues (Cosmetic/UX)
```
1. 
2. 
3. 
```

---

## ✅ SIGN-OFF

**Tested By:** _________________  
**Date:** _________________  
**Time Spent:** _________________  

**Overall Assessment:**
- [ ] Ready for Production
- [ ] Needs Minor Fixes
- [ ] Needs Major Fixes
- [ ] Not Ready

**Comments:**
```
_________________________________
_________________________________
_________________________________
```

---

## 📸 Screenshots Required

Please attach screenshots for:
1. QC Standards page - table view
2. QC Standards - create form
3. QC Inspections page - statistics cards
4. QC Inspections - create form with auto-generated numbers
5. QC Inspections - item dropdown showing materials/products (BUG FIX PROOF)
6. Console logs showing materials/products count
7. Any errors or issues encountered

---

**Document Version:** 1.0  
**Last Updated:** October 21, 2025
