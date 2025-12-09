# MES Traceability Implementation Summary

## Overview
This document summarizes the implementation of the MES (Manufacturing Execution System) traceability features including Product Genealogy, Return Disposition, Receiving QC, and Assembly Batch Scanning.

## Database Tables Created

### Both Factory Databases (factory1_inventory & factory2_inventory)

| Table | Purpose |
|-------|---------|
| `batches` | Master batch records with quantity tracking and QC status |
| `batch_inventory` | Inventory movement log for each batch |
| `product_genealogy` | Parent-child relationships for traceability |
| `inter_factory_returns` | Return requests from F2 to F1 |
| `inter_factory_return_items` | Line items in return requests |
| `return_disposition_log` | Audit trail for return status changes |
| `receiving_qc_inspections` | QC inspection records for received goods |
| `assembly_sessions` | Assembly process sessions |
| `assembly_input_scans` | Input batch scans during assembly |
| `inter_factory_transfer_items` | Transfer line items with batch tracking |
| `bom_items` | Bill of Materials components |

### Database Views

| View | Purpose |
|------|---------|
| `v_qc_cleared_batches` | Batches that have passed QC and are cleared for sale |
| `v_batch_traceability` | Complete batch traceability with genealogy |

## API Endpoints

### Factory 1 Backend (`/api/...`)

#### Batch Management
- `POST /api/batches` - Create new batch
- `GET /api/batches` - List batches with filters
- `GET /api/batches/:id` - Get batch details with inventory & genealogy
- `GET /api/batches/:id/genealogy` - Get full genealogy tree
- `POST /api/batches/link` - Link parent-child batches
- `POST /api/batches/:id/inventory` - Update batch inventory (IN/OUT/ADJUST)

#### Inter-Factory Returns
- `POST /api/inter-factory-returns` - Create return request
- `GET /api/inter-factory-returns` - List returns
- `GET /api/inter-factory-returns/:id` - Get return details
- `PUT /api/inter-factory-returns/:id/status` - Update status
- `POST /api/inter-factory-returns/:id/disposition` - Make disposition decision
- `POST /api/inter-factory-returns/:id/execute` - Execute disposition

#### Receiving QC
- `POST /api/receiving-qc` - Create QC inspection
- `GET /api/receiving-qc` - List inspections
- `GET /api/receiving-qc/:id` - Get inspection details
- `PUT /api/receiving-qc/:id` - Update inspection
- `POST /api/receiving-qc/:id/complete` - Complete inspection
- `GET /api/receiving-qc/batch/:batch_id/status` - Check batch QC status (BLIND SPOT PROTECTION)
- `GET /api/receiving-qc/cleared` - Get QC cleared batches

#### Assembly with Batch Scanning
- `POST /api/assembly` - Start assembly session
- `GET /api/assembly` - List sessions
- `GET /api/assembly/:id` - Get session with scanned inputs
- `POST /api/assembly/:id/scan` - Scan input batch (MANDATORY)
- `POST /api/assembly/:id/complete` - Complete assembly
- `POST /api/assembly/:id/cancel` - Cancel session

### Factory 2 Backend (`/api/...`)

Same endpoints as Factory 1, plus:
- `POST /api/assembly-sessions` - Assembly sessions with batch scanning (separate from assembly orders)

## Key Features Implemented

### 1. Batch Number Generation
Format: `{TYPE}-F{factory}-{YYYYMMDD}-{SEQ}`
- Types: RM (Raw Material), WIP (Work In Progress), FG (Finished Goods), SEMI (Semi-Finished)
- Example: `FG-F2-20251207-0001`

### 2. Product Genealogy
- Full parent-child tracking between batches
- Recursive tree traversal (up/down/both directions)
- Process type tracking (assembly, transfer, etc.)

### 3. Return Disposition State Machine
```
pending → under_evaluation → decision_made → [repair_in_progress|scrapped|restocked|downgraded] → closed
```
- Full audit trail in `return_disposition_log`
- Item-level disposition decisions

### 4. Receiving QC - Blind Spot Protection
- All received goods must pass QC before sale
- Batch `qc_status` tracking: pending → in_progress → passed/failed/partial
- `v_qc_cleared_batches` view for quick lookup
- API endpoint to check batch clearance status

### 5. Assembly with Mandatory Batch Scanning
- Input batches MUST be scanned before assembly completion
- Automatic quantity deduction from input batches
- Output batch created with genealogy links to all inputs
- QC status check on input batches (rejects non-passed batches)

## Files Created

### Factory 1 Backend
```
src/controllers/
  ├── batchController.js
  ├── interFactoryReturnController.js
  ├── receivingQcController.js
  └── assemblyController.js (for batch scanning)

src/routes/
  ├── batches.js
  ├── interFactoryReturns.js
  ├── receivingQc.js
  └── assembly.js
```

### Factory 2 Backend
```
src/controllers/
  ├── batchController.js
  ├── interFactoryReturnController.js
  ├── receivingQcController.js
  └── assemblySessionController.js

src/routes/
  ├── batches.js
  ├── interFactoryReturns.js
  ├── receivingQc.js
  └── assemblySessions.js
```

### Migration Script
```
migrate-traceability.js - Creates all 11 tables and 2 views in both databases
```

## Usage Examples

### Creating a Batch
```javascript
POST /api/batches
{
  "batch_type": "FG",
  "reference_type": "work_order",
  "reference_id": "wo-123",
  "product_id": "prod-456",
  "quantity": 100,
  "unit": "pcs"
}
```

### Assembly with Batch Scanning
```javascript
// 1. Start session
POST /api/assembly-sessions
{
  "output_product_id": "prod-final",
  "target_quantity": 50
}

// 2. Scan input batches (mandatory)
POST /api/assembly-sessions/:id/scan
{
  "batch_number": "RM-F1-20251207-0001",
  "quantity_used": 25
}

// 3. Complete assembly
POST /api/assembly-sessions/:id/complete
{
  "actual_quantity": 50
}
```

### Checking QC Status Before Sale
```javascript
GET /api/receiving-qc/batch/:batch_id/status
// Response: { cleared_for_sale: true/false, qc_status: "passed/pending/failed" }
```

## Next Steps (Frontend)

1. **Batch Management UI** - Create/view batches with genealogy visualization
2. **Genealogy Tree Viewer** - Interactive tree/sunburst chart
3. **Return Management** - Disposition workflow UI
4. **QC Dashboard** - Pending inspections, pass/fail rates
5. **Assembly Scanner** - Barcode/QR scanning interface for batch input
