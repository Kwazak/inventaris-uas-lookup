# Quality Control (QC) API Reference

## Base URL
```
http://localhost:5000/api/qc
```

## Authentication
All endpoints require JWT authentication. Include the token in the Authorization header:
```
Authorization: Bearer YOUR_JWT_TOKEN
```

---

## QC Standards Endpoints

### 1. Get All Standards
Get list of all QC standards with pagination and filters.

**Endpoint:** `GET /api/qc/standards`

**Query Parameters:**
- `page` (number, optional) - Page number, default: 1
- `limit` (number, optional) - Items per page, default: 10
- `item_type` (string, optional) - Filter by 'material' or 'product'
- `item_id` (number, optional) - Filter by specific item ID
- `is_active` (boolean, optional) - Filter by active status
- `search` (string, optional) - Search in code or parameter name

**Example Request:**
```bash
GET /api/qc/standards?page=1&limit=10&item_type=material&is_active=true
```

**Success Response:** `200 OK`
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "standard_code": "QCS-M-001-WEIGHT",
      "item_type": "material",
      "item_id": 1,
      "parameter_name": "Weight",
      "specification": "Weight measurement standard",
      "min_value": "95.0000",
      "max_value": "105.0000",
      "target_value": "100.0000",
      "unit": "kg",
      "test_method": "Digital scale measurement",
      "sampling_size": 5,
      "is_active": true,
      "notes": "Check weight for every batch",
      "created_at": "2025-10-19T00:00:00.000Z",
      "updated_at": "2025-10-19T00:00:00.000Z",
      "material": {
        "id": 1,
        "material_code": "RM001",
        "name": "Raw Material 1",
        "unit": "kg"
      }
    }
  ],
  "pagination": {
    "total": 50,
    "page": 1,
    "limit": 10,
    "totalPages": 5
  }
}
```

---

### 2. Get Standard by ID
Get detailed information of a specific QC standard.

**Endpoint:** `GET /api/qc/standards/:id`

**Path Parameters:**
- `id` (number, required) - Standard ID

**Example Request:**
```bash
GET /api/qc/standards/1
```

**Success Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "id": 1,
    "standard_code": "QCS-M-001-WEIGHT",
    "item_type": "material",
    "item_id": 1,
    "parameter_name": "Weight",
    "specification": "Weight measurement standard",
    "min_value": "95.0000",
    "max_value": "105.0000",
    "target_value": "100.0000",
    "unit": "kg",
    "test_method": "Digital scale measurement",
    "sampling_size": 5,
    "is_active": true,
    "notes": "Check weight for every batch",
    "material": {
      "id": 1,
      "material_code": "RM001",
      "name": "Raw Material 1",
      "unit": "kg"
    }
  }
}
```

**Error Response:** `404 Not Found`
```json
{
  "success": false,
  "message": "Standar QC tidak ditemukan"
}
```

---

### 3. Get Standards for Specific Item
Get all active standards for a specific material or product.

**Endpoint:** `GET /api/qc/standards/:item_type/:item_id`

**Path Parameters:**
- `item_type` (string, required) - 'material' or 'product'
- `item_id` (number, required) - Item ID

**Example Request:**
```bash
GET /api/qc/standards/material/1
```

**Success Response:** `200 OK`
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "standard_code": "QCS-M-001-WEIGHT",
      "parameter_name": "Weight",
      "min_value": "95.0000",
      "max_value": "105.0000",
      "target_value": "100.0000",
      "unit": "kg",
      "test_method": "Digital scale measurement"
    },
    {
      "id": 2,
      "standard_code": "QCS-M-001-MOISTURE",
      "parameter_name": "Moisture Content",
      "min_value": "0.0000",
      "max_value": "5.0000",
      "target_value": "2.5000",
      "unit": "%",
      "test_method": "Moisture analyzer"
    }
  ]
}
```

---

### 4. Create Standard
Create a new QC standard.

**Endpoint:** `POST /api/qc/standards`

**Request Body:**
```json
{
  "standard_code": "QCS-M-002-TEMP",
  "item_type": "material",
  "item_id": 1,
  "parameter_name": "Temperature",
  "specification": "Storage temperature check",
  "min_value": 15,
  "max_value": 25,
  "target_value": 20,
  "unit": "°C",
  "test_method": "Digital thermometer",
  "sampling_size": 1,
  "is_active": true,
  "notes": "Check every hour"
}
```

**Required Fields:**
- `standard_code` (string)
- `item_type` (string) - 'material' or 'product'
- `item_id` (number)
- `parameter_name` (string)

**Success Response:** `201 Created`
```json
{
  "success": true,
  "message": "Standar QC berhasil dibuat",
  "data": {
    "id": 8,
    "standard_code": "QCS-M-002-TEMP",
    "item_type": "material",
    "item_id": 1,
    "parameter_name": "Temperature",
    ...
  }
}
```

**Error Response:** `400 Bad Request`
```json
{
  "success": false,
  "message": "Kode standar sudah digunakan"
}
```

---

### 5. Update Standard
Update an existing QC standard.

**Endpoint:** `PUT /api/qc/standards/:id`

**Path Parameters:**
- `id` (number, required) - Standard ID

**Request Body:** (all fields optional)
```json
{
  "parameter_name": "Temperature Control",
  "min_value": 18,
  "max_value": 22,
  "target_value": 20,
  "notes": "Updated specification"
}
```

**Success Response:** `200 OK`
```json
{
  "success": true,
  "message": "Standar QC berhasil diperbarui",
  "data": { ... }
}
```

---

### 6. Delete Standard
Delete a QC standard (only if not used in any inspection).

**Endpoint:** `DELETE /api/qc/standards/:id`

**Path Parameters:**
- `id` (number, required) - Standard ID

**Success Response:** `200 OK`
```json
{
  "success": true,
  "message": "Standar QC berhasil dihapus"
}
```

**Error Response:** `400 Bad Request`
```json
{
  "success": false,
  "message": "Standar QC tidak dapat dihapus karena sudah digunakan dalam inspeksi"
}
```

---

## QC Inspections Endpoints

### 7. Get All Inspections
Get list of all QC inspections with pagination and filters.

**Endpoint:** `GET /api/qc/inspections`

**Query Parameters:**
- `page` (number, optional) - Page number, default: 1
- `limit` (number, optional) - Items per page, default: 10
- `status` (string, optional) - 'pending', 'passed', 'failed', 'partial'
- `approval_status` (string, optional) - 'pending', 'approved', 'rejected'
- `item_type` (string, optional) - 'material', 'product'
- `reference_type` (string, optional) - 'work_order', 'purchase_order', 'stock', 'other'
- `inspector_id` (number, optional) - Filter by inspector
- `start_date` (date, optional) - Filter from date (YYYY-MM-DD)
- `end_date` (date, optional) - Filter to date (YYYY-MM-DD)
- `search` (string, optional) - Search in inspection/reference/batch number

**Example Request:**
```bash
GET /api/qc/inspections?status=passed&approval_status=approved&page=1&limit=20
```

**Success Response:** `200 OK`
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "inspection_number": "QC-20251019-0001",
      "inspection_date": "2025-10-19T00:00:00.000Z",
      "reference_type": "purchase_order",
      "reference_id": 1,
      "reference_number": "PO-20251019-0001",
      "item_type": "material",
      "item_id": 1,
      "batch_number": "BATCH-001",
      "quantity_inspected": "100.0000",
      "quantity_passed": "98.0000",
      "quantity_failed": "2.0000",
      "unit": "kg",
      "status": "passed",
      "approval_status": "approved",
      "inspector": {
        "id": 1,
        "name": "John Doe",
        "email": "john@example.com"
      },
      "material": {
        "id": 1,
        "material_code": "RM001",
        "name": "Raw Material 1",
        "unit": "kg"
      },
      "items": [
        {
          "id": 1,
          "parameter_name": "Weight",
          "result": "pass"
        }
      ],
      "defects": []
    }
  ],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 20,
    "totalPages": 5
  }
}
```

---

### 8. Get Inspection by ID
Get detailed information of a specific QC inspection.

**Endpoint:** `GET /api/qc/inspections/:id`

**Path Parameters:**
- `id` (number, required) - Inspection ID

**Example Request:**
```bash
GET /api/qc/inspections/1
```

**Success Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "id": 1,
    "inspection_number": "QC-20251019-0001",
    "inspection_date": "2025-10-19T00:00:00.000Z",
    "reference_type": "purchase_order",
    "reference_id": 1,
    "reference_number": "PO-20251019-0001",
    "inspector_id": 1,
    "item_type": "material",
    "item_id": 1,
    "batch_number": "BATCH-001",
    "quantity_inspected": "100.0000",
    "quantity_passed": "98.0000",
    "quantity_failed": "2.0000",
    "unit": "kg",
    "status": "passed",
    "approval_status": "approved",
    "approved_by": 2,
    "approved_at": "2025-10-19T10:00:00.000Z",
    "notes": "Regular inspection",
    "inspector": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com"
    },
    "approver": {
      "id": 2,
      "name": "Jane Smith",
      "email": "jane@example.com"
    },
    "material": {
      "id": 1,
      "material_code": "RM001",
      "name": "Raw Material 1",
      "unit": "kg",
      "current_stock": "500.0000"
    },
    "purchaseOrder": {
      "id": 1,
      "po_number": "PO-20251019-0001",
      "status": "completed"
    },
    "items": [
      {
        "id": 1,
        "inspection_id": 1,
        "standard_id": 1,
        "parameter_name": "Weight",
        "measured_value": "98.5000",
        "min_value": "95.0000",
        "max_value": "105.0000",
        "target_value": "100.0000",
        "unit": "kg",
        "result": "pass",
        "remarks": "Within acceptable range",
        "standard": {
          "id": 1,
          "standard_code": "QCS-M-001-WEIGHT",
          "specification": "Weight measurement standard",
          "test_method": "Digital scale measurement"
        }
      },
      {
        "id": 2,
        "inspection_id": 1,
        "standard_id": 2,
        "parameter_name": "Moisture Content",
        "measured_value": "3.2000",
        "min_value": "0.0000",
        "max_value": "5.0000",
        "target_value": "2.5000",
        "unit": "%",
        "result": "pass",
        "remarks": "Acceptable level"
      }
    ],
    "defects": []
  }
}
```

---

### 9. Create Inspection
Create a new QC inspection.

**Endpoint:** `POST /api/qc/inspections`

**Request Body:**
```json
{
  "inspection_date": "2025-10-19",
  "reference_type": "purchase_order",
  "reference_id": 1,
  "reference_number": "PO-20251019-0001",
  "item_type": "material",
  "item_id": 1,
  "batch_number": "BATCH-001",
  "quantity_inspected": 100,
  "unit": "kg",
  "notes": "Incoming material inspection",
  "items": [
    {
      "standard_id": 1,
      "parameter_name": "Weight",
      "measured_value": 98.5,
      "min_value": 95,
      "max_value": 105,
      "target_value": 100,
      "unit": "kg",
      "result": "pass",
      "remarks": "Within acceptable range"
    },
    {
      "standard_id": 2,
      "parameter_name": "Moisture Content",
      "measured_value": 3.2,
      "min_value": 0,
      "max_value": 5,
      "target_value": 2.5,
      "unit": "%",
      "result": "pass",
      "remarks": "Good"
    }
  ],
  "defects": [
    {
      "defect_type": "Surface Damage",
      "defect_category": "minor",
      "description": "Small scratch on surface",
      "quantity": 2,
      "location": "Top surface",
      "notes": "Cosmetic only"
    }
  ]
}
```

**Required Fields:**
- `reference_type` (string) - 'work_order', 'purchase_order', 'stock', 'other'
- `item_type` (string) - 'material', 'product'
- `item_id` (number)
- `quantity_inspected` (number)

**Success Response:** `201 Created`
```json
{
  "success": true,
  "message": "Inspeksi QC berhasil dibuat",
  "data": {
    "id": 10,
    "inspection_number": "QC-20251019-0010",
    ...
  }
}
```

---

### 10. Update Inspection
Update an existing QC inspection (only if not approved yet).

**Endpoint:** `PUT /api/qc/inspections/:id`

**Path Parameters:**
- `id` (number, required) - Inspection ID

**Request Body:** (all fields optional)
```json
{
  "quantity_inspected": 105,
  "notes": "Updated notes",
  "items": [ ... ],
  "defects": [ ... ]
}
```

**Success Response:** `200 OK`
```json
{
  "success": true,
  "message": "Inspeksi QC berhasil diperbarui",
  "data": { ... }
}
```

**Error Response:** `400 Bad Request`
```json
{
  "success": false,
  "message": "Inspeksi QC yang sudah disetujui tidak dapat diubah"
}
```

---

### 11. Delete Inspection
Delete a QC inspection (only if not approved yet).

**Endpoint:** `DELETE /api/qc/inspections/:id`

**Path Parameters:**
- `id` (number, required) - Inspection ID

**Success Response:** `200 OK`
```json
{
  "success": true,
  "message": "Inspeksi QC berhasil dihapus"
}
```

**Error Response:** `400 Bad Request`
```json
{
  "success": false,
  "message": "Inspeksi QC yang sudah disetujui tidak dapat dihapus"
}
```

---

### 12. Approve/Reject Inspection
Approve or reject a QC inspection (supervisor only).

**Endpoint:** `PATCH /api/qc/inspections/:id/approve`

**Path Parameters:**
- `id` (number, required) - Inspection ID

**Request Body (Approve):**
```json
{
  "approval_status": "approved"
}
```

**Request Body (Reject):**
```json
{
  "approval_status": "rejected",
  "rejection_reason": "Measurement method not followed correctly"
}
```

**Required Fields:**
- `approval_status` (string) - 'approved' or 'rejected'
- `rejection_reason` (string) - Required if status is 'rejected'

**Success Response:** `200 OK`
```json
{
  "success": true,
  "message": "Inspeksi QC berhasil disetujui",
  "data": {
    "id": 1,
    "inspection_number": "QC-20251019-0001",
    "approval_status": "approved",
    "approved_by": 2,
    "approved_at": "2025-10-19T10:00:00.000Z",
    ...
  }
}
```

**Error Response:** `400 Bad Request`
```json
{
  "success": false,
  "message": "Inspeksi QC sudah approved"
}
```

---

## QC Statistics Endpoint

### 13. Get Statistics
Get comprehensive QC statistics and analytics.

**Endpoint:** `GET /api/qc/statistics`

**Query Parameters:**
- `start_date` (date, optional) - Statistics from date (YYYY-MM-DD)
- `end_date` (date, optional) - Statistics to date (YYYY-MM-DD)
- `item_type` (string, optional) - Filter by 'material' or 'product'

**Example Request:**
```bash
GET /api/qc/statistics?start_date=2025-10-01&end_date=2025-10-31
```

**Success Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "summary": {
      "total_inspections": 150,
      "pass_rate": 92.67,
      "passed_count": 139
    },
    "by_status": [
      {
        "status": "passed",
        "count": "139"
      },
      {
        "status": "failed",
        "count": "8"
      },
      {
        "status": "partial",
        "count": "3"
      }
    ],
    "by_approval": [
      {
        "approval_status": "approved",
        "count": "120"
      },
      {
        "approval_status": "pending",
        "count": "25"
      },
      {
        "approval_status": "rejected",
        "count": "5"
      }
    ],
    "defects_by_category": [
      {
        "defect_category": "critical",
        "count": "2"
      },
      {
        "defect_category": "major",
        "count": "15"
      },
      {
        "defect_category": "minor",
        "count": "45"
      }
    ],
    "recent_inspections": [
      {
        "id": 1,
        "inspection_number": "QC-20251019-0001",
        "inspection_date": "2025-10-19T00:00:00.000Z",
        "status": "passed",
        "inspector": {
          "id": 1,
          "name": "John Doe"
        },
        "material": {
          "id": 1,
          "name": "Raw Material 1"
        }
      }
    ]
  }
}
```

---

## Error Responses

All endpoints may return the following error responses:

### 400 Bad Request
```json
{
  "success": false,
  "message": "Validation error message"
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "message": "Authentication required"
}
```

### 404 Not Found
```json
{
  "success": false,
  "message": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "message": "Internal server error",
  "error": "Detailed error message"
}
```

---

## Data Types & Enums

### item_type
- `material` - Raw material
- `product` - Finished product

### reference_type
- `work_order` - Work Order
- `purchase_order` - Purchase Order
- `stock` - Stock/Inventory
- `other` - Other

### status (Inspection)
- `pending` - Pending/In Progress
- `passed` - All items passed
- `failed` - All items failed
- `partial` - Some passed, some failed

### approval_status
- `pending` - Waiting for approval
- `approved` - Approved by supervisor
- `rejected` - Rejected by supervisor

### result (Inspection Item)
- `pass` - Passed QC
- `fail` - Failed QC
- `na` - Not Applicable

### defect_category
- `critical` - Critical defect
- `major` - Major defect
- `minor` - Minor defect

### defect_status
- `open` - Newly reported
- `in_progress` - Being addressed
- `resolved` - Fixed
- `closed` - Closed/Completed

---

## Notes

1. All numeric values are returned as strings to preserve decimal precision
2. All dates are in ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ)
3. Pagination is available for list endpoints with `page` and `limit` parameters
4. Filters can be combined for more specific queries
5. Approved inspections cannot be modified or deleted
6. Standards in use cannot be deleted (only disabled)

---

**API Version:** 1.0.0  
**Last Updated:** October 19, 2025
