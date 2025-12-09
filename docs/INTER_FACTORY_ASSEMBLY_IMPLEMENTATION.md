# Factory 2 - Inter-Factory Flow Implementation

## ✅ Implementasi Selesai (Backend)

### 📊 Database Migrations
- ✅ **inter_factory_inventory** - Track boots & uppers dari F1
- ✅ **assembly_orders** - Track assembly sandal (upper + bottom)
- ✅ **products** - Added source tracking (source_type, source_id, source_factory)

### 🎯 Controllers Created
1. **interFactoryInventoryController.js**
   - receiveTransfer() - Receive boots/uppers dari F1
   - getInventory() - List all inventory
   - reserveForAssembly() - Reserve upper untuk assembly
   - releaseReservation() - Cancel reservation
   - getInventoryById() - Get detail inventory

2. **assemblyController.js**
   - createAssemblyOrder() - Create assembly order
   - getAssemblyOrders() - List all assembly orders
   - startAssembly() - Start assembly (deduct materials)
   - completeAssembly() - Complete assembly (create product)
   - getAssemblyOrderById() - Get detail assembly order
   - cancelAssemblyOrder() - Cancel assembly order

### 🛣️ API Routes
```
# Inter-Factory Inventory
POST   /api/inter-factory-inventory/receive
GET    /api/inter-factory-inventory
GET    /api/inter-factory-inventory/:id
POST   /api/inter-factory-inventory/:id/reserve
POST   /api/inter-factory-inventory/:id/release

# Assembly Orders
POST   /api/assembly-orders
GET    /api/assembly-orders
GET    /api/assembly-orders/:id
POST   /api/assembly-orders/:id/start
POST   /api/assembly-orders/:id/complete
POST   /api/assembly-orders/:id/cancel
```

---

## 🔄 Product Flow

### Flow 1: Boot (F1 → F2 → Customer)

```
┌──────────────────────────────────────────────────────┐
│ FACTORY 1 (Manufacturing)                           │
│                                                      │
│ 1. Produce boot                                     │
│    - work_orders status: completed                  │
│    - finished_goods type: 'boot'                    │
│                                                      │
│ 2. Create transfer to F2                            │
│    POST /inter-factory-transfers                    │
│    {                                                 │
│      from_factory: 'factory1',                      │
│      to_factory: 'factory2',                        │
│      product_type: 'finished_boot',                 │
│      sku: 'BOOT-001',                               │
│      quantity: 50                                   │
│    }                                                 │
└────────────────┬─────────────────────────────────────┘
                 │
                 │ Transfer
                 ▼
┌──────────────────────────────────────────────────────┐
│ FACTORY 2 (Retail Hub)                              │
│                                                      │
│ 3. Receive boot transfer                            │
│    POST /inter-factory-inventory/receive            │
│    {                                                 │
│      transfer_id: 123,                              │
│      product_type: 'boot',                          │
│      sku: 'BOOT-001',                               │
│      quantity: 50                                   │
│    }                                                 │
│                                                      │
│    ✅ Creates inter_factory_inventory record        │
│    ✅ Auto-creates/updates products table:          │
│       - source_type: 'inter_factory_transfer'       │
│       - source_id: inter_factory_inventory.id       │
│       - source_factory: 'factory1'                  │
│                                                      │
│ 4. Sell to customer                                 │
│    POST /sales-orders                               │
│    {                                                 │
│      customer_id: 1,                                │
│      items: [                                       │
│        { sku: 'BOOT-001', quantity: 10 }            │
│      ]                                               │
│    }                                                 │
│                                                      │
│    ✅ Deducts from products.stock                   │
└──────────────────────────────────────────────────────┘
```

---

### Flow 2: Sandal (F1 Upper + F2 PO Bottom → Assembly → Customer)

```
┌──────────────────────────────────────────────────────┐
│ FACTORY 1 (Manufacturing)                           │
│                                                      │
│ 1. Produce upper                                    │
│    - work_orders status: completed                  │
│    - finished_goods type: 'upper'                   │
│                                                      │
│ 2. Transfer upper to F2                             │
│    POST /inter-factory-transfers                    │
│    {                                                 │
│      product_type: 'upper',                         │
│      sku: 'UPPER-001',                              │
│      quantity: 100                                  │
│    }                                                 │
└────────────────┬─────────────────────────────────────┘
                 │
                 │ Transfer Upper
                 ▼
┌──────────────────────────────────────────────────────┐
│ FACTORY 2 (Assembly + Retail)                       │
│                                                      │
│ 3. Receive upper                                    │
│    POST /inter-factory-inventory/receive            │
│    {                                                 │
│      transfer_id: 124,                              │
│      product_type: 'upper',                         │
│      sku: 'UPPER-001',                              │
│      quantity: 100                                  │
│    }                                                 │
│                                                      │
│    ✅ Creates inter_factory_inventory:              │
│       - product_type: 'upper'                       │
│       - available_qty: 100 (auto-calculated)        │
│       - status: 'received'                          │
│                                                      │
│ 4. Receive bottom from supplier                     │
│    POST /purchase-orders (existing flow)            │
│    POST /purchase-orders/:id/receive                │
│                                                      │
│    ✅ Updates raw_materials.quantity                │
│                                                      │
│ 5. Create assembly order                            │
│    POST /assembly-orders                            │
│    {                                                 │
│      final_product_sku: 'SANDAL-001',               │
│      final_product_name: 'Sandal Model A',          │
│      quantity: 50,                                  │
│      upper_source_id: 5,  // inter_factory_inv ID  │
│      bottom_source_id: 12, // raw_materials ID      │
│      notes: 'Batch 001'                             │
│    }                                                 │
│                                                      │
│    ✅ Validates upper & bottom availability         │
│    ✅ Reserves materials:                           │
│       - inter_factory_inventory.reserved_qty += 50  │
│       - Status: 'planned'                           │
│                                                      │
│ 6. Start assembly                                   │
│    POST /assembly-orders/:id/start                  │
│                                                      │
│    ✅ Deducts materials:                            │
│       - inter_factory_inventory.quantity -= 50      │
│       - inter_factory_inventory.reserved_qty -= 50  │
│       - raw_materials.quantity -= 50                │
│    ✅ Status: 'in_progress'                         │
│                                                      │
│ 7. Complete assembly                                │
│    POST /assembly-orders/:id/complete               │
│    { actual_quantity: 50 }                          │
│                                                      │
│    ✅ Creates/updates products:                     │
│       - sku: 'SANDAL-001'                           │
│       - stock += 50                                 │
│       - source_type: 'assembly'                     │
│       - source_id: assembly_order.id                │
│       - source_factory: 'factory2'                  │
│    ✅ Status: 'completed'                           │
│                                                      │
│ 8. Sell to customer                                 │
│    POST /sales-orders (existing flow)               │
└──────────────────────────────────────────────────────┘
```

---

## 📋 Database Structure

### inter_factory_inventory
```sql
CREATE TABLE inter_factory_inventory (
  id INT PRIMARY KEY AUTO_INCREMENT,
  transfer_id INT,
  product_type ENUM('boot', 'upper', 'other'),
  sku VARCHAR(50),
  description VARCHAR(255),
  quantity DECIMAL(10,2),
  reserved_qty DECIMAL(10,2) DEFAULT 0,
  available_qty DECIMAL(10,2) AS (quantity - reserved_qty) STORED,
  unit VARCHAR(20) DEFAULT 'pcs',
  status ENUM('in_transit', 'received', 'available', 'depleted'),
  source_factory VARCHAR(50) DEFAULT 'factory1',
  destination_factory VARCHAR(50) DEFAULT 'factory2',
  received_date DATETIME,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

### assembly_orders
```sql
CREATE TABLE assembly_orders (
  id INT PRIMARY KEY AUTO_INCREMENT,
  order_number VARCHAR(50) UNIQUE,
  final_product_sku VARCHAR(50),
  final_product_name VARCHAR(255),
  quantity DECIMAL(10,2),
  
  -- Upper component
  upper_source_id INT,  -- from inter_factory_inventory
  upper_sku VARCHAR(50),
  upper_qty DECIMAL(10,2),
  
  -- Bottom component
  bottom_source_id INT,  -- from raw_materials
  bottom_sku VARCHAR(50),
  bottom_qty DECIMAL(10,2),
  
  status ENUM('planned', 'materials_reserved', 'in_progress', 
              'qc_pending', 'completed', 'cancelled'),
  
  planned_date DATE,
  started_at DATETIME,
  completed_at DATETIME,
  output_finished_goods_id INT,  -- products.id after completion
  notes TEXT,
  created_by INT,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

### products (updated)
```sql
ALTER TABLE products
ADD COLUMN source_type ENUM('local_production', 'inter_factory_transfer', 'assembly') 
  DEFAULT 'local_production',
ADD COLUMN source_id INT,
ADD COLUMN source_factory VARCHAR(50);
```

---

## 🧪 Testing

### Test 1: Receive Boot dari F1
```bash
curl -X POST http://localhost:5002/api/inter-factory-inventory/receive \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "transfer_id": 123,
    "product_type": "boot",
    "sku": "BOOT-TEST-001",
    "description": "Black Leather Boot",
    "quantity": 100,
    "unit": "pairs"
  }'
```

**Expected Result:**
```json
{
  "success": true,
  "message": "Boot received and added to products inventory",
  "data": {
    "inventory_id": 1,
    "product_type": "boot",
    "sku": "BOOT-TEST-001",
    "quantity": 100
  }
}
```

✅ **Verification:**
- inter_factory_inventory created with product_type='boot'
- products created/updated with source_type='inter_factory_transfer'

---

### Test 2: Receive Upper dari F1
```bash
curl -X POST http://localhost:5002/api/inter-factory-inventory/receive \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "product_type": "upper",
    "sku": "UPPER-TEST-001",
    "description": "Sandal Upper - Red",
    "quantity": 200
  }'
```

**Expected Result:**
```json
{
  "success": true,
  "message": "Upper received and ready for assembly",
  "data": {
    "inventory_id": 2,
    "product_type": "upper",
    "sku": "UPPER-TEST-001",
    "quantity": 200
  }
}
```

✅ **Verification:**
- inter_factory_inventory created with product_type='upper'
- available_qty = 200 (auto-calculated)
- NOT added to products (waiting for assembly)

---

### Test 3: Create Assembly Order
```bash
curl -X POST http://localhost:5002/api/assembly-orders \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "final_product_sku": "SANDAL-TEST-001",
    "final_product_name": "Red Sandal Model A",
    "quantity": 50,
    "upper_source_id": 2,
    "bottom_source_id": 15,
    "notes": "Test assembly batch"
  }'
```

**Expected Result:**
```json
{
  "success": true,
  "message": "Assembly order created successfully",
  "data": {
    "id": 1,
    "order_number": "ASM251030001",
    "final_product_sku": "SANDAL-TEST-001",
    "quantity": 50,
    "status": "planned"
  }
}
```

✅ **Verification:**
- assembly_orders created with status='planned'
- inter_factory_inventory.reserved_qty = 50
- inter_factory_inventory.available_qty = 150 (auto-calculated)

---

### Test 4: Start Assembly
```bash
curl -X POST http://localhost:5002/api/assembly-orders/1/start \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Result:**
```json
{
  "success": true,
  "message": "Assembly started",
  "data": {
    "id": 1,
    "order_number": "ASM251030001",
    "status": "in_progress"
  }
}
```

✅ **Verification:**
- inter_factory_inventory.quantity -= 50
- inter_factory_inventory.reserved_qty -= 50
- raw_materials.quantity -= 50
- assembly_orders.status = 'in_progress'

---

### Test 5: Complete Assembly
```bash
curl -X POST http://localhost:5002/api/assembly-orders/1/complete \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{ "actual_quantity": 50 }'
```

**Expected Result:**
```json
{
  "success": true,
  "message": "Assembly completed successfully",
  "data": {
    "id": 1,
    "order_number": "ASM251030001",
    "final_product_sku": "SANDAL-TEST-001",
    "completed_quantity": 50,
    "product_id": 25,
    "status": "completed"
  }
}
```

✅ **Verification:**
- products created/updated:
  - sku: 'SANDAL-TEST-001'
  - stock: 50
  - source_type: 'assembly'
  - source_id: 1 (assembly_order.id)
- assembly_orders.status = 'completed'
- assembly_orders.output_finished_goods_id = 25

---

## 📊 Summary

### ✅ Completed Features

**Database:**
- [x] inter_factory_inventory table
- [x] assembly_orders table
- [x] products table updated (source tracking)

**Backend Controllers:**
- [x] interFactoryInventoryController (5 functions)
- [x] assemblyController (6 functions)

**API Routes:**
- [x] /api/inter-factory-inventory (5 endpoints)
- [x] /api/assembly-orders (6 endpoints)

**Workflows:**
- [x] Boot: F1 → F2 inventory → Products → Sales
- [x] Sandal: F1 upper → F2 assembly → Products → Sales

### 📝 Next Steps (Frontend - Optional)

1. **Inter-Factory Inventory Page**
   - List boots & uppers dari F1
   - Filter by type (boot/upper)
   - Show available vs reserved quantities

2. **Assembly Orders Page**
   - Create new assembly order
   - Select upper from inter-factory inventory
   - Select bottom from raw materials
   - Start/complete assembly workflow
   - View assembly history

3. **Products Page Update**
   - Show source type badge (local/F1/assembly)
   - Display source factory
   - Track origin of stock

### 🎯 Current Status

✅ **Backend Implementation: COMPLETE**
- All database tables created
- All controllers implemented
- All routes registered
- Ready for testing

⏳ **Next Action:**
- Restart Factory 2 backend (when Docker running)
- Test APIs with Postman/curl
- Build frontend UI (optional)

---

## 🔧 Files Created/Modified

### New Files:
```
create-inter-factory-inventory.sql
create-assembly-orders.sql
update-finished-goods-source.sql
run-factory2-migrations.js
cleanup-factory2-migrations.js
apps/factory2-backend/src/controllers/interFactoryInventoryController.js
apps/factory2-backend/src/controllers/assemblyController.js
apps/factory2-backend/src/routes/interFactoryInventory.js
apps/factory2-backend/src/routes/assembly.js
```

### Modified Files:
```
apps/factory2-backend/src/app.js (added 2 new route registrations)
```

---

## 💡 Key Features

1. **Auto-Calculated Available Quantity**
   - `available_qty = quantity - reserved_qty` (stored generated column)
   - Real-time visibility of usable inventory

2. **Material Reservation System**
   - Reserve upper before assembly starts
   - Prevent over-commitment of materials
   - Auto-release on cancellation

3. **Product Source Tracking**
   - Know which products came from F1
   - Track assembly vs direct products
   - Audit trail for inventory

4. **Transaction Safety**
   - All critical operations use database transactions
   - Rollback on errors
   - Data consistency guaranteed

5. **Flexible Assembly**
   - Support partial completion (actual_quantity)
   - Cancel before materials consumed
   - Track assembly progress
