# Prompt untuk LLM: Testing Fitur QC (Quality Control)

## 🎯 CONTEXT & OBJECTIVE

Saya memiliki aplikasi Factory Inventory Management System (Node.js + React) dengan fitur Quality Control (QC) yang baru ditambahkan. Saya ingin Anda melakukan comprehensive testing terhadap fitur ini.

**Backend:** Node.js/Express + Sequelize ORM + MySQL (Port 5000)  
**Frontend:** React + Ant Design (Port 3000)  
**Authentication:** JWT Bearer Token

---

## 📋 FEATURE OVERVIEW

Fitur QC mencakup:
1. **QC Standards** - Standar quality control untuk material/produk
2. **QC Inspections** - Inspeksi quality control
3. **QC Inspection Items** - Detail item yang diinspeksi
4. **QC Defects** - Cacat yang ditemukan
5. **Statistics** - Statistik dan dashboard QC

---

## 🗂️ FILE STRUCTURE

```
backend/
  src/
    controllers/qcController.js       # Main controller (13 functions)
    routes/qc.js                      # API routes
    models/
      qcStandard.js                   # QC Standard model
      qcInspection.js                 # QC Inspection model
      qcInspectionItem.js             # Inspection Item model
      qcDefect.js                     # Defect model
    migrations/
      20240101000013-create-qc-standards.js
      20240101000014-create-qc-inspections.js
      20240101000015-create-qc-inspection-items.js
      20240101000016-create-qc-defects.js
    seeders/
      20240101000001-qc-standards.js  # Sample data

frontend/
  src/
    pages/
      qc/
        QCStandards.jsx               # Standards management page
        QCInspections.jsx             # Inspections management page
    services/
      qcService.js                    # API integration
```

---

## 🔌 API ENDPOINTS TO TEST

### Authentication
```
POST /api/auth/login
Body: { username: "admin", password: "admin123" }
Returns: { success: true, data: { token: "jwt_token_here" } }
```

### QC Standards
```
GET    /api/qc/standards?page=1&limit=10&item_type=material&search=...
POST   /api/qc/standards
GET    /api/qc/standards/:id
PUT    /api/qc/standards/:id
DELETE /api/qc/standards/:id
```

### QC Inspections
```
GET    /api/qc/inspections?page=1&limit=10&status=...&approval_status=...
POST   /api/qc/inspections
GET    /api/qc/inspections/:id
PUT    /api/qc/inspections/:id
POST   /api/qc/inspections/:id/approve
DELETE /api/qc/inspections/:id
```

### QC Statistics
```
GET    /api/qc/statistics?start_date=...&end_date=...&item_type=...
```

---

## 📝 TEST SCENARIOS

### 1. AUTHENTICATION TEST
**Objective:** Verify JWT authentication works  
**Steps:**
1. POST to /api/auth/login dengan credentials valid
2. Verify response contains token
3. Store token untuk request selanjutnya
4. Test tanpa token (expect 401)

**Expected:**
- Status: 200 for valid login
- Response: `{ success: true, data: { token: "..." } }`
- All QC endpoints require Authorization header

---

### 2. QC STANDARDS - CRUD OPERATIONS

#### 2.1 Create Standard
**Request:**
```json
POST /api/qc/standards
Headers: { Authorization: "Bearer <token>" }
Body: {
  "standard_code": "STD-MAT-001",
  "item_type": "material",
  "item_id": 1,
  "parameter_name": "Moisture Content",
  "specification": "Maximum 5%",
  "min_value": 0,
  "max_value": 5,
  "target_value": 2.5,
  "unit": "%",
  "test_method": "Oven drying method",
  "sampling_size": 10,
  "is_active": true,
  "notes": "Test standard"
}
```

**Expected:**
- Status: 201
- Response contains created standard with ID
- `item` property populated dengan data material/product

#### 2.2 Get All Standards
**Request:**
```
GET /api/qc/standards?page=1&limit=10
Headers: { Authorization: "Bearer <token>" }
```

**Expected:**
- Status: 200
- Response: 
```json
{
  "success": true,
  "data": {
    "standards": [...],
    "pagination": {
      "total": 6,
      "page": 1,
      "limit": 10,
      "totalPages": 1
    }
  }
}
```
- Each standard has `item` property (Material or Product data)

#### 2.3 Get Standard by ID
**Request:**
```
GET /api/qc/standards/1
Headers: { Authorization: "Bearer <token>" }
```

**Expected:**
- Status: 200
- Response contains full standard details
- 404 if not found

#### 2.4 Update Standard
**Request:**
```
PUT /api/qc/standards/1
Headers: { Authorization: "Bearer <token>" }
Body: { "max_value": 10, "notes": "Updated" }
```

**Expected:**
- Status: 200
- Response contains updated standard

#### 2.5 Delete Standard
**Request:**
```
DELETE /api/qc/standards/1
Headers: { Authorization: "Bearer <token>" }
```

**Expected:**
- Status: 200
- Subsequent GET returns 404

---

### 3. QC INSPECTIONS - FULL WORKFLOW

#### 3.1 Create Inspection
**Request:**
```json
POST /api/qc/inspections
Headers: { Authorization: "Bearer <token>" }
Body: {
  "inspection_date": "2025-10-20",
  "reference_type": "work_order",
  "reference_id": 1,
  "reference_number": "WO-2025-001",
  "inspector_id": 1,
  "item_type": "material",
  "item_id": 1,
  "batch_number": "BATCH-001",
  "quantity_inspected": 100,
  "notes": "Test inspection",
  "items": [
    {
      "qc_standard_id": 1,
      "parameter_name": "Moisture Content",
      "measured_value": 3.5,
      "result": "pass",
      "notes": "Within spec"
    }
  ]
}
```

**Expected:**
- Status: 201
- Response contains:
  - Auto-generated `inspection_number` (e.g., "INS-2025-001")
  - `status` auto-calculated based on results
  - `items` array populated
  - `item` property with Material/Product data

#### 3.2 Get All Inspections
**Request:**
```
GET /api/qc/inspections?page=1&limit=10&status=pending
Headers: { Authorization: "Bearer <token>" }
```

**Expected:**
- Status: 200
- Response:
```json
{
  "success": true,
  "data": {
    "inspections": [...],
    "pagination": {...}
  }
}
```
- Each inspection includes:
  - `inspector` (User data with full_name)
  - `item` (Material or Product data)
  - `items` (InspectionItem array)
  - `defects` (Defect array if any)

#### 3.3 Get Inspection by ID
**Request:**
```
GET /api/qc/inspections/:id
Headers: { Authorization: "Bearer <token>" }
```

**Expected:**
- Status: 200
- Full inspection details dengan all relations
- `item` property populated

#### 3.4 Approve Inspection
**Request:**
```json
POST /api/qc/inspections/:id/approve
Headers: { Authorization: "Bearer <token>" }
Body: {
  "approval_status": "approved",
  "approved_by": 1,
  "approval_notes": "Approved"
}
```

**Expected:**
- Status: 200
- `approval_status` berubah ke "approved"
- `approved_at` timestamp set
- `approved_by` populated

#### 3.5 Try Update Approved Inspection (Should Fail)
**Request:**
```
PUT /api/qc/inspections/:id
Body: { "notes": "Try to modify" }
```

**Expected:**
- Status: 400 or 403
- Error message: Cannot modify approved inspection

---

### 4. QC STATISTICS

#### 4.1 Get Overall Statistics
**Request:**
```
GET /api/qc/statistics
Headers: { Authorization: "Bearer <token>" }
```

**Expected:**
- Status: 200
- Response:
```json
{
  "success": true,
  "data": {
    "totalInspections": 5,
    "inspectionsByStatus": [
      { "status": "pending", "count": 2 },
      { "status": "passed", "count": 3 }
    ],
    "inspectionsByApproval": [
      { "approval_status": "pending", "count": 1 },
      { "approval_status": "approved", "count": 4 }
    ],
    "defectsByCategory": [...]
  }
}
```

#### 4.2 Statistics with Filters
**Request:**
```
GET /api/qc/statistics?start_date=2025-01-01&end_date=2025-12-31&item_type=material
```

**Expected:**
- Status: 200
- Filtered counts based on date range and item_type

---

### 5. VALIDATION TESTS

#### 5.1 Invalid Item Type
**Request:**
```json
POST /api/qc/standards
Body: { "item_type": "invalid_type" }
```

**Expected:**
- Status: 400 or 422
- Error message about invalid enum value

#### 5.2 Missing Required Fields
**Request:**
```json
POST /api/qc/inspections
Body: { "inspection_date": "2025-10-20" }
```

**Expected:**
- Status: 400
- Validation errors for missing fields

#### 5.3 Invalid Standard ID
**Request:**
```
GET /api/qc/standards/99999
```

**Expected:**
- Status: 404
- Message: Standard not found

---

### 6. EDGE CASES

#### 6.1 Polymorphic Relationships
**Test:** Create inspections for both material and product  
**Verify:** Both return correct `item` data

#### 6.2 Empty Results
**Test:** GET with filters that match nothing  
**Verify:** Empty array returned, not error

#### 6.3 Pagination
**Test:** Request page beyond available data  
**Verify:** Empty array, valid pagination object

---

## 🔍 VALIDATION CHECKLIST

For each endpoint test, verify:

### Response Structure
- [ ] `success` boolean present
- [ ] `data` object/array present
- [ ] `message` on errors
- [ ] `error` details on failures

### HTTP Status Codes
- [ ] 200 for successful GET/PUT/DELETE
- [ ] 201 for successful POST
- [ ] 400 for validation errors
- [ ] 401 for authentication failures
- [ ] 403 for permission denied
- [ ] 404 for not found
- [ ] 500 for server errors

### Data Integrity
- [ ] IDs are integers
- [ ] Dates in ISO format
- [ ] Enums match expected values
- [ ] Foreign keys valid
- [ ] Calculated fields correct (status, quantities)

### Associations
- [ ] `inspector` includes full_name (not name)
- [ ] `approver` includes full_name (not name)
- [ ] `item` populated for polymorphic (Material/Product)
- [ ] `items` array for inspection items
- [ ] `defects` array if present

---

## 🧪 TEST EXECUTION STEPS

### Setup
```bash
# 1. Ensure backend running
cd backend
node src/server.js
# Verify: http://localhost:5000/api

# 2. Ensure frontend running  
cd frontend
npm start
# Verify: http://localhost:3000

# 3. Ensure database seeded
cd backend
npx sequelize-cli db:migrate
npx sequelize-cli db:seed --seed 20240101000001-qc-standards.js
```

### Manual API Testing
```bash
# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Save token from response
TOKEN="your_token_here"

# Test GET Standards
curl http://localhost:5000/api/qc/standards \
  -H "Authorization: Bearer $TOKEN"

# Test POST Standard
curl -X POST http://localhost:5000/api/qc/standards \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{...}'
```

### Automated Testing
```bash
# Run comprehensive test suite
node backend/test-qc-comprehensive.js

# Expected: All tests pass (8/8)
```

---

## 🖥️ FRONTEND TESTING

### QC Standards Page
**URL:** http://localhost:3000/qc/standards

**Test Cases:**
1. **Page Load**
   - [ ] No console errors
   - [ ] Table renders
   - [ ] Shows 6 sample standards (if seeded)

2. **Create Standard**
   - [ ] Click "Add Standard" button
   - [ ] Modal opens
   - [ ] Fill form fields
   - [ ] Submit
   - [ ] Success message shows
   - [ ] Table refreshes with new standard

3. **Search & Filter**
   - [ ] Search by standard code
   - [ ] Filter by item type (material/product)
   - [ ] Filter by active status
   - [ ] Results update correctly

4. **Edit Standard**
   - [ ] Click edit icon
   - [ ] Modal opens with current values
   - [ ] Modify fields
   - [ ] Save
   - [ ] Changes reflected in table

5. **Delete Standard**
   - [ ] Click delete icon
   - [ ] Confirmation modal shows
   - [ ] Confirm delete
   - [ ] Standard removed from table

6. **Pagination**
   - [ ] Shows correct page numbers
   - [ ] Next/Previous work
   - [ ] Page size selector works

### QC Inspections Page
**URL:** http://localhost:3000/qc/inspections

**Test Cases:**
1. **Page Load**
   - [ ] No console errors
   - [ ] Statistics cards show (if data exists)
   - [ ] Table renders

2. **Create Inspection**
   - [ ] Click "New Inspection"
   - [ ] Form opens
   - [ ] Select reference type dropdown works
   - [ ] Select item (material/product) dropdown populated
   - [ ] Date picker works
   - [ ] Add inspection items section
   - [ ] Select QC standards
   - [ ] Enter measured values
   - [ ] Submit creates inspection
   - [ ] Inspection number auto-generated

3. **View Details**
   - [ ] Click inspection row
   - [ ] Detail drawer opens
   - [ ] Shows all inspection data
   - [ ] Shows inspector info
   - [ ] Shows item info (Material/Product)
   - [ ] Shows inspection items table
   - [ ] Shows defects if any

4. **Approve Workflow**
   - [ ] Open pending inspection
   - [ ] "Approve" button visible
   - [ ] Click approve
   - [ ] Confirmation modal
   - [ ] Enter approval notes
   - [ ] Submit
   - [ ] Status changes to "Approved"
   - [ ] Cannot edit anymore

5. **Filters**
   - [ ] Filter by status (pending/passed/failed)
   - [ ] Filter by approval status
   - [ ] Date range filter
   - [ ] Item type filter
   - [ ] Multiple filters work together

---

## 🚨 COMMON ISSUES TO CHECK

### Database Issues
- [ ] Kolom `approved_by` exists di qc_inspections
- [ ] Kolom `full_name` (bukan `name`) di users table
- [ ] Foreign keys properly set
- [ ] Enums match model definitions

### Sequelize Issues
- [ ] Polymorphic associations handled manually (not via includes)
- [ ] User includes use `full_name` not `name`
- [ ] Statistics queries don't use table aliases
- [ ] Response format consistent (`data.standards`, `data.inspections`)

### Frontend Issues
- [ ] API base URL correct (http://localhost:5000/api)
- [ ] Token stored and sent in headers
- [ ] Error handling shows user-friendly messages
- [ ] Loading states work
- [ ] Forms validate before submit

---

## 📊 SUCCESS CRITERIA

### Backend API
- ✅ All 13 endpoints working
- ✅ All validations working
- ✅ Authentication required
- ✅ Error handling proper
- ✅ Response format consistent
- ✅ No SQL errors
- ✅ Polymorphic relationships work

### Frontend UI
- ✅ All pages load without errors
- ✅ CRUD operations work end-to-end
- ✅ Forms validate inputs
- ✅ Success/error messages show
- ✅ Tables with pagination work
- ✅ Filters functional
- ✅ UI responsive

### Integration
- ✅ Full workflow works (create → approve → stats update)
- ✅ Material and Product inspections both work
- ✅ Work Order and Purchase Order references work
- ✅ Statistics accurate

---

## 📈 TEST REPORT FORMAT

Please provide results in this format:

```markdown
## TEST EXECUTION REPORT

### Environment
- Backend: http://localhost:5000 - [✅ Running | ❌ Down]
- Frontend: http://localhost:3000 - [✅ Running | ❌ Down]
- Database: factory_inventory - [✅ Connected | ❌ Error]

### Backend API Tests

#### Authentication
- POST /api/auth/login: [✅ PASS | ❌ FAIL] - Details...

#### QC Standards
- GET /api/qc/standards: [✅ | ❌] - Details...
- POST /api/qc/standards: [✅ | ❌] - Details...
- PUT /api/qc/standards/:id: [✅ | ❌] - Details...
- DELETE /api/qc/standards/:id: [✅ | ❌] - Details...

#### QC Inspections
- GET /api/qc/inspections: [✅ | ❌] - Details...
- POST /api/qc/inspections: [✅ | ❌] - Details...
- GET /api/qc/inspections/:id: [✅ | ❌] - Details...
- PUT /api/qc/inspections/:id: [✅ | ❌] - Details...
- POST /api/qc/inspections/:id/approve: [✅ | ❌] - Details...

#### Statistics
- GET /api/qc/statistics: [✅ | ❌] - Details...

### Frontend UI Tests

#### QC Standards Page
- Page Load: [✅ | ❌]
- Create: [✅ | ❌]
- Edit: [✅ | ❌]
- Delete: [✅ | ❌]
- Search/Filter: [✅ | ❌]

#### QC Inspections Page
- Page Load: [✅ | ❌]
- Create: [✅ | ❌]
- View: [✅ | ❌]
- Approve: [✅ | ❌]
- Filters: [✅ | ❌]

### Issues Found
1. [Description] - Severity: [Critical | Major | Minor]
2. ...

### Summary
- Total Tests: X
- Passed: Y (Z%)
- Failed: A (B%)
- Blocked: C
```

---

## 🎯 YOUR TASK

**Please perform the following:**

1. **Backend API Testing**
   - Test all 13 API endpoints
   - Verify authentication
   - Test validations
   - Test edge cases
   - Check response formats
   - Verify data integrity

2. **Frontend UI Testing**
   - Test QC Standards page (all features)
   - Test QC Inspections page (all features)
   - Test workflows (create → approve)
   - Verify error handling
   - Check console for errors

3. **Integration Testing**
   - Full end-to-end workflow
   - Cross-module integration (Materials, Products, Orders)
   - Statistics accuracy

4. **Report Findings**
   - Document all passed tests
   - Document all failed tests with details
   - Suggest fixes for issues found
   - Rate severity of issues

---

## 📚 REFERENCES

- Implementation Guide: `QC_IMPLEMENTATION_GUIDE.md`
- API Reference: `QC_API_REFERENCE.md`
- Bug Fixes: `QC_BUG_FIX_REPORT.md`
- Testing Report: `QC_TESTING_REPORT_COMPREHENSIVE.md`

---

**Ready to test? Let's ensure this QC feature is production-ready! 🚀**
