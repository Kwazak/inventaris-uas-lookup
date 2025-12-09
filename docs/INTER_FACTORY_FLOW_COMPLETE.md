# Inter-Factory Flow Implementation - Complete ✅

## Implementation Summary

Successfully implemented inter-factory inventory and assembly flow for Factory 2, enabling:

1. **Direct Boot Sales**: Boots from Factory 1 → directly to Factory 2 products → sales
2. **Sandal Assembly**: F1 uppers + F2 bottoms → assembly → Factory 2 products → sales
3. **Centralized Sales**: ALL sales (boots and sandals) handled at Factory 2

---

## Test Results

### ✅ **All 13 Test Steps Passed**

```
🎉 ALL TESTS COMPLETED SUCCESSFULLY!

📊 Summary:
   ✅ Boot Flow: F1 → Inter-factory inventory → Products
   ✅ Sandal Flow: F1 Upper + F2 Bottom → Assembly → Products
   ✅ Material reservation working
   ✅ Material deduction working
   ✅ Product creation with source tracking working

🎯 Products Created:
   1. Boot: BOOT-F1-TEST-001 (from F1, stock: 800)
   2. Sandal: SANDAL-TEST-001 (assembled in F2, stock: 50)
```

---

## Database Migrations

### 1. **inter_factory_inventory** Table
Tracks boots and uppers received from Factory 1:

```sql
CREATE TABLE inter_factory_inventory (
  id INT PRIMARY KEY AUTO_INCREMENT,
  transfer_id VARCHAR(50),
  product_type ENUM('boot', 'upper') NOT NULL,
  sku VARCHAR(50) NOT NULL,
  description TEXT,
  quantity DECIMAL(10,2) NOT NULL DEFAULT 0,
  reserved_qty DECIMAL(10,2) NOT NULL DEFAULT 0,
  available_qty DECIMAL(10,2) GENERATED ALWAYS AS (quantity - reserved_qty) STORED,
  unit VARCHAR(20) NOT NULL DEFAULT 'pcs',
  status ENUM('active', 'depleted', 'reserved') DEFAULT 'active',
  source_factory VARCHAR(50) DEFAULT 'factory1',
  received_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

**Key Features:**
- Auto-calculated `available_qty = quantity - reserved_qty`
- Separate tracking for boots (go to products) vs uppers (wait for assembly)

### 2. **assembly_orders** Table
Manages sandal assembly process:

```sql
CREATE TABLE assembly_orders (
  id INT PRIMARY KEY AUTO_INCREMENT,
  order_number VARCHAR(50) UNIQUE NOT NULL,
  final_product_sku VARCHAR(50) NOT NULL,
  final_product_name VARCHAR(255) NOT NULL,
  quantity DECIMAL(10,2) NOT NULL DEFAULT 0,
  
  -- Upper component (from inter_factory_inventory)
  upper_source_id INT NOT NULL,
  upper_sku VARCHAR(50) NOT NULL,
  upper_quantity DECIMAL(10,2) NOT NULL DEFAULT 0,
  
  -- Bottom component (from raw_materials)
  bottom_source_id INT NOT NULL,
  bottom_sku VARCHAR(50) NOT NULL,
  bottom_quantity DECIMAL(10,2) NOT NULL DEFAULT 0,
  
  status ENUM('planned', 'materials_reserved', 'in_progress', 'qc_pending', 'completed', 'cancelled') DEFAULT 'planned',
  
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  output_finished_goods_id INT NULL,
  notes TEXT,
  created_by VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (upper_source_id) REFERENCES inter_factory_inventory(id),
  FOREIGN KEY (bottom_source_id) REFERENCES raw_materials(id)
);
```

**Status Flow:**
- `planned` → order created, upper reserved
- `in_progress` → materials deducted from inventory
- `completed` → sandal product created

### 3. **products** Table Enhancement
Added source tracking columns:

```sql
ALTER TABLE products
ADD COLUMN source_type ENUM('local_production', 'inter_factory_transfer', 'assembly') DEFAULT 'local_production',
ADD COLUMN source_id INT NULL COMMENT 'ID from source table (assembly_orders, inter_factory_inventory, etc)',
ADD COLUMN source_factory VARCHAR(50) NULL COMMENT 'Source factory identifier';
```

**Enables:**
- Tracking where each product came from
- Filtering by production method
- Audit trail for inventory

---

## API Endpoints

### Inter-Factory Inventory (11 endpoints total)

#### 1. **POST /api/inter-factory-inventory/receive**
Receive boots or uppers from Factory 1

**Request:**
```json
{
  "transfer_id": "TRF-001", // optional
  "product_type": "boot", // or "upper"
  "sku": "BOOT-F1-001",
  "description": "Black Leather Boot", // optional
  "quantity": 100,
  "unit": "pcs"
}
```

**Auto-behavior:**
- If `product_type='boot'`: Creates record in `inter_factory_inventory` + auto-creates in `products` table
- If `product_type='upper'`: Only creates in `inter_factory_inventory` (waits for assembly)

**Response:**
```json
{
  "success": true,
  "message": "Boots auto-added to finished goods",
  "data": {
    "inventory_id": 15,
    "product_id": 11,
    "sku": "BOOT-F1-001",
    "quantity": 100
  }
}
```

#### 2. **GET /api/inter-factory-inventory**
List all items with filters

**Query Params:**
- `product_type`: filter by boot/upper
- `status`: filter by active/depleted/reserved

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 16,
      "product_type": "upper",
      "sku": "UPPER-F1-001",
      "quantity": "200.00",
      "reserved_qty": "50.00",
      "available_qty": "150.00", // auto-calculated
      "status": "active",
      "source_factory": "factory1"
    }
  ]
}
```

#### 3. **GET /api/inter-factory-inventory/:id**
Get detailed info for specific item

#### 4. **POST /api/inter-factory-inventory/:id/reserve**
Reserve quantity for assembly

**Request:**
```json
{
  "quantity": 50,
  "assembly_order_id": 1
}
```

#### 5. **POST /api/inter-factory-inventory/:id/release**
Cancel reservation (rollback)

**Request:**
```json
{
  "quantity": 50,
  "assembly_order_id": 1
}
```

---

### Assembly Orders (6 endpoints)

#### 1. **POST /api/assembly-orders**
Create new assembly order

**Request:**
```json
{
  "final_product_sku": "SANDAL-TEST-001",
  "final_product_name": "Red Rubber Sandal",
  "quantity": 50,
  "upper_source_id": 16, // from inter_factory_inventory
  "bottom_source_id": 23, // from raw_materials
  "created_by": "admin"
}
```

**Validations:**
- Checks upper availability in `inter_factory_inventory`
- Checks bottom availability in `raw_materials`
- Auto-reserves upper quantity

**Response:**
```json
{
  "success": true,
  "message": "Assembly order created and materials reserved",
  "data": {
    "id": 1,
    "order_number": "ASM251031752",
    "sku": "SANDAL-TEST-001",
    "quantity": 50,
    "status": "planned"
  }
}
```

#### 2. **GET /api/assembly-orders**
List all assembly orders with component details

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "order_number": "ASM251031752",
      "final_product_sku": "SANDAL-TEST-001",
      "quantity": "50.00",
      "upper_sku": "UPPER-F1-001",
      "upper_name": "Boot Upper Component",
      "bottom_sku": "BOTTOM-TEST-001",
      "bottom_name": "Rubber Bottom/Sole",
      "status": "completed",
      "output_finished_goods_id": 12
    }
  ]
}
```

#### 3. **GET /api/assembly-orders/:id**
Get detailed assembly order with material availability

#### 4. **POST /api/assembly-orders/:id/start**
Start assembly process

**Actions:**
- Deducts upper quantity from `inter_factory_inventory`
- Deducts bottom quantity from `raw_materials`
- Updates status to `in_progress`

**Response:**
```json
{
  "success": true,
  "message": "Assembly process started. Materials deducted from inventory.",
  "data": {
    "id": "1",
    "order_number": "ASM251031752",
    "status": "in_progress"
  }
}
```

#### 5. **POST /api/assembly-orders/:id/complete**
Complete assembly

**Actions:**
- Creates/updates product in `products` table with:
  - `source_type = 'assembly'`
  - `source_id = assembly_order.id`
  - `source_factory = 'factory2'`
- Updates status to `completed`

**Response:**
```json
{
  "success": true,
  "message": "Assembly completed and product added to finished goods",
  "data": {
    "id": "1",
    "order_number": "ASM251031752",
    "final_product_sku": "SANDAL-TEST-001",
    "completed_quantity": 50,
    "product_id": 12,
    "status": "completed"
  }
}
```

#### 6. **POST /api/assembly-orders/:id/cancel**
Cancel assembly order

**Actions:**
- Releases upper reservation
- Updates status to `cancelled`

---

## Implementation Details

### Controller Files

#### 1. **interFactoryInventoryController.js**
- `receiveTransfer()`: Receive boots/uppers from F1
- `getInventory()`: List with filters
- `reserveForAssembly()`: Reserve upper quantity
- `releaseReservation()`: Cancel reservation
- `getInventoryById()`: Detail view

#### 2. **assemblyController.js**
- `createAssemblyOrder()`: Create order + reserve upper
- `startAssembly()`: Deduct materials
- `completeAssembly()`: Create sandal product
- `getAssemblyOrders()`: List with JOIN
- `getAssemblyOrderById()`: Detail view
- `cancelAssemblyOrder()`: Cancel + release

### Route Registration
Added in `apps/factory2-backend/src/app.js`:

```javascript
const interFactoryInventoryRoutes = require('./routes/interFactoryInventory');
const assemblyRoutes = require('./routes/assembly');

app.use('/api/inter-factory-inventory', interFactoryInventoryRoutes);
app.use('/api/assembly-orders', assemblyRoutes);
```

---

## Workflow Examples

### Example 1: Boot Direct Sale

```
Factory 1 produces 100 boots
    ↓
POST /api/inter-factory-inventory/receive
{
  "product_type": "boot",
  "sku": "BOOT-F1-001",
  "quantity": 100
}
    ↓
AUTO: Creates in products table
{
  "sku": "BOOT-F1-001",
  "stock": 100,
  "source_type": "inter_factory_transfer",
  "source_factory": "factory1"
}
    ↓
Ready for sale at Factory 2 POS
```

### Example 2: Sandal Assembly

```
Factory 1 produces 200 uppers
    ↓
POST /api/inter-factory-inventory/receive
{
  "product_type": "upper",
  "sku": "UPPER-F1-001",
  "quantity": 200
}
    ↓
Stored in inter_factory_inventory (NOT in products yet)
    ↓
Factory 2 receives 500 bottoms from PO
POST /api/materials
{
  "sku": "BOTTOM-PO-001",
  "stock": 500
}
    ↓
Create assembly order (50 sandals)
POST /api/assembly-orders
{
  "final_product_sku": "SANDAL-RED-001",
  "quantity": 50,
  "upper_source_id": 16,
  "bottom_source_id": 23
}
    ↓
AUTO: Reserves 50 uppers
    ↓
Start assembly
POST /api/assembly-orders/1/start
    ↓
AUTO: Deducts 50 uppers + 50 bottoms
    ↓
Complete assembly
POST /api/assembly-orders/1/complete
    ↓
AUTO: Creates in products table
{
  "sku": "SANDAL-RED-001",
  "stock": 50,
  "source_type": "assembly",
  "source_id": 1,
  "source_factory": "factory2"
}
    ↓
Ready for sale at Factory 2 POS
```

---

## Key Features

### 1. **Automatic Boot Handling**
Boots from F1 automatically added to products table, ready for immediate sale.

### 2. **Upper Reservation System**
Uppers reserved when assembly order created, preventing overselling.

### 3. **Material Deduction**
Materials automatically deducted when assembly starts:
- Upper: quantity reduced, reserved_qty released
- Bottom: stock reduced

### 4. **Source Tracking**
Every product knows its origin:
- `inter_factory_transfer`: Came from F1 (boots)
- `assembly`: Made in F2 from components
- `local_production`: Made entirely in F2

### 5. **Available Quantity Calculation**
`available_qty = quantity - reserved_qty` auto-calculated in database.

---

## Bug Fixes Applied

### Issue 1: Material Stock Not Saved
**Problem:** Creating material didn't save `stock` field  
**Fix:** Added `stock` to INSERT query in `materialController.js`

```javascript
// Before
INSERT INTO raw_materials (sku, name, category, unit, min_stock, ...)
VALUES (?, ?, ?, ?, ?, ...)

// After
INSERT INTO raw_materials (sku, name, category, unit, stock, min_stock, ...)
VALUES (?, ?, ?, ?, ?, ?, ...)
```

### Issue 2: Column Name Mismatches
**Problem:** Code used `quantity` but table uses `stock` for raw_materials  
**Fix:** Changed all references in `assemblyController.js`

```javascript
// Before
SELECT quantity FROM raw_materials
UPDATE raw_materials SET quantity = quantity - ?

// After
SELECT stock as quantity FROM raw_materials
UPDATE raw_materials SET stock = stock - ?
```

### Issue 3: Missing Product Description
**Problem:** INSERT tried to add `description` column that doesn't exist  
**Fix:** Removed description from all product INSERT statements

### Issue 4: Module Import Error
**Problem:** `orderHelpers` imported but not used  
**Fix:** Removed unused import from `interFactoryInventoryController.js`

---

## Files Created/Modified

### Created Files
1. `create-inter-factory-inventory.sql` - Database migration
2. `create-assembly-orders.sql` - Database migration
3. `update-finished-goods-source.sql` - Database migration
4. `run-factory2-migrations.js` - Migration runner
5. `apps/factory2-backend/src/controllers/interFactoryInventoryController.js`
6. `apps/factory2-backend/src/controllers/assemblyController.js`
7. `apps/factory2-backend/src/routes/interFactoryInventory.js`
8. `apps/factory2-backend/src/routes/assembly.js`
9. `test-inter-factory-flow.js` - Comprehensive test script
10. `run-inter-factory-test.ps1` - PowerShell wrapper
11. `check-material-stock.js` - Debug utility
12. `INTER_FACTORY_ASSEMBLY_IMPLEMENTATION.md` - Documentation

### Modified Files
1. `apps/factory2-backend/src/app.js` - Added route registration
2. `apps/factory2-backend/src/controllers/materialController.js` - Fixed stock field

---

## Running the System

### Start Factory 2 Backend
```powershell
cd apps/factory2-backend
npm start
```

Backend runs on: `http://localhost:5002`

### Run Comprehensive Test
```powershell
# From project root
node test-inter-factory-flow.js

# Or using PowerShell wrapper
.\run-inter-factory-test.ps1
```

### Test Coverage
The test script validates:
1. Login authentication
2. Boot receive → auto-create in products
3. Boot verification in products with source tracking
4. Upper receive → NOT in products
5. Inventory listing
6. Bottom material creation
7. Assembly order creation → upper reservation
8. Upper reservation verification
9. Assembly start → material deduction
10. Material deduction verification (upper + bottom)
11. Assembly completion → sandal creation
12. Sandal verification in products with source tracking
13. Assembly order listing

All 13 steps passed ✅

---

## Next Steps (Optional Enhancements)

### 1. QC Integration
Add QC step before assembly completion:
- Status: `in_progress` → `qc_pending` → `completed`
- QC inspection table link

### 2. Batch Tracking
Track assembly batches for quality control:
- Batch number per assembly order
- Defect tracking by batch

### 3. Cost Calculation
Auto-calculate sandal cost:
- Upper cost (from F1 transfer price)
- Bottom cost (from PO unit_price)
- Assembly labor cost

### 4. Inventory Alerts
Notifications when:
- Upper inventory low
- Bottom material low
- Assembly orders pending

### 5. Reports & Analytics
- Daily assembly production report
- Material consumption report
- Source type distribution (boots vs sandals)

---

## Conclusion

✅ **Implementation Complete**

The inter-factory flow system is fully functional:
- Boots from F1 go directly to sale
- Sandals assembled from F1 uppers + F2 bottoms
- All sales centralized at Factory 2
- Full material tracking and reservation
- Complete audit trail with source tracking

All 13 test steps passing, ready for production use! 🎉
