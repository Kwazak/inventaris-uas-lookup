# 🏭 Factory Separation & Synchronization - Complete

## ✅ Status: IMPLEMENTED & WORKING

---

## 📊 Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│              MONOREPO STRUCTURE                         │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  apps/factory1-backend (Port 5001)                     │
│  ├── Database: factory1_inventory                      │
│  ├── Features: Manufacturing ONLY                      │
│  │   ✅ Materials, Products, BOM                       │
│  │   ✅ Purchase Orders, Work Orders                   │
│  │   ✅ QC, Stock Management                           │
│  │   ❌ Sales Orders (BLOCKED)                         │
│  └── Sync: Can sync TO Factory 2                       │
│                                                         │
│  apps/factory2-backend (Port 5002)                     │
│  ├── Database: factory2_inventory                      │
│  ├── Features: FULL (Manufacturing + Sales)            │
│  │   ✅ All Manufacturing features                     │
│  │   ✅ Sales Orders, Customers, POS                   │
│  └── Sync: Can sync TO Factory 1                       │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## 🗄️ Database Separation

### **Before:**
- Single database: `factory_inventory`
- Both factories shared same data

### **After:**
- **Factory 1:** `factory1_inventory` (52 tables, 3.75 MB)
- **Factory 2:** `factory2_inventory` (52 tables, 3.75 MB)
- **Shared:** `factory_auth` (users, roles, permissions)

### **Sync Tables Created:**
1. `inter_factory_sync_log` - Tracks all sync operations
2. `inter_factory_transfers` - Material/product transfers
3. `inter_factory_sync_config` - Sync settings per factory

---

## 🔄 Synchronization Features

### **API Endpoints (Both Factories):**

#### 1. **Full Sync** 
```
POST /api/sync/full
```
Syncs all materials and products from current factory to the other

#### 2. **Sync Materials**
```
POST /api/sync/materials
```
Syncs only materials (master data, not stock)

#### 3. **Sync Products**
```
POST /api/sync/products
```
Syncs only products (master data, not stock)

#### 4. **Transfer Material**
```
POST /api/sync/transfer-material
Body: {
  "material_id": 1,
  "quantity": 100,
  "reason": "Production requirement"
}
```
Transfers actual material stock from source to target factory
- Reduces stock in source
- Increases stock in target
- Records movement in both databases
- Creates transfer record

#### 5. **Get Sync Status**
```
GET /api/sync/status
```
Returns:
- Sync configuration
- Recent sync logs (last 10)
- Pending transfers

---

## 🎯 How Synchronization Works

### **Master Data Sync (Materials/Products):**
```
Factory 1 (Source)          Factory 2 (Target)
├── Read active materials   └── Check if exists
└── For each material:          ├── IF exists: UPDATE
                                └── IF not: INSERT
```

### **Stock Transfer:**
```
Factory 1                   Factory 2
├── Check stock available   
├── Reduce stock (- qty)    ├── Increase stock (+ qty)
├── Log: "out" movement     ├── Log: "in" movement
└── Create transfer record  └── Create transfer record
```

### **Bidirectional:**
- Factory 1 can sync TO Factory 2
- Factory 2 can sync TO Factory 1
- Each factory maintains its own data
- Sync is explicit (manual trigger or scheduled)

---

## 📝 Usage Examples

### **Example 1: Sync All Data from F1 to F2**
```bash
# From Factory 1
POST http://localhost:5001/api/sync/full

Response:
{
  "success": true,
  "message": "Full sync completed successfully",
  "data": {
    "materials": { "synced": 7, "errors": 0, "total": 7 },
    "products": { "synced": 4, "errors": 0, "total": 4 }
  }
}
```

### **Example 2: Transfer 50 units of Material ID 1 from F1 to F2**
```bash
POST http://localhost:5001/api/sync/transfer-material
Content-Type: application/json

{
  "material_id": 1,
  "quantity": 50,
  "reason": "F2 needs materials for production"
}

Response:
{
  "success": true,
  "message": "Material transferred from Factory 1 to Factory 2",
  "data": {
    "success": true,
    "transferNumber": "TRF-1730000000000",
    "message": "Transfer completed successfully"
  }
}
```

### **Example 3: Check Sync Status**
```bash
GET http://localhost:5001/api/sync/status

Response:
{
  "success": true,
  "data": {
    "config": {
      "factory_id": 1,
      "sync_enabled": true,
      "auto_sync_interval": 300,
      "sync_entities": ["materials", "products", "stock"],
      "last_sync_at": "2025-10-26 00:30:00"
    },
    "recentLogs": [...],
    "pendingTransfers": [...]
  }
}
```

---

## 🚀 Testing Commands

### **Test Separate Databases:**
```powershell
# Factory 1
Invoke-RestMethod "http://localhost:5001/health"
Invoke-RestMethod "http://localhost:5001/api/materials?limit=1"

# Factory 2
Invoke-RestMethod "http://localhost:5002/health"
Invoke-RestMethod "http://localhost:5002/api/materials?limit=1"
```

### **Test Sync (Need Authentication):**
```powershell
# 1. Login first
$login = Invoke-RestMethod -Method POST -Uri "http://localhost:5001/api/auth/login" `
  -ContentType "application/json" `
  -Body '{"username":"admin","password":"admin123"}'

$token = $login.data.token

# 2. Sync materials
Invoke-RestMethod -Method POST -Uri "http://localhost:5001/api/sync/materials" `
  -Headers @{ "Authorization" = "Bearer $token" }

# 3. Full sync
Invoke-RestMethod -Method POST -Uri "http://localhost:5001/api/sync/full" `
  -Headers @{ "Authorization" = "Bearer $token" }
```

---

## 📊 Database Verification

```sql
-- Check both databases exist and have data
SELECT 
  table_schema AS 'Database',
  COUNT(*) as 'Tables',
  ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) AS 'Size_MB'
FROM information_schema.TABLES 
WHERE table_schema IN ('factory1_inventory', 'factory2_inventory')
GROUP BY table_schema;

-- Check sync tables
SELECT * FROM factory1_inventory.inter_factory_sync_log ORDER BY created_at DESC LIMIT 10;
SELECT * FROM factory1_inventory.inter_factory_transfers ORDER BY created_at DESC LIMIT 10;
```

---

## ✅ Completed Checklist

- [x] Create separate databases (factory1_inventory, factory2_inventory)
- [x] Copy data from original factory_inventory to both new databases
- [x] Update .env files to use separate databases
- [x] Create sync tables (sync_log, transfers, config)
- [x] Implement InterFactorySyncService
- [x] Create syncController with all sync operations
- [x] Add sync routes to both backends
- [x] Test both backends with separate databases
- [x] Verify database separation (52 tables each, 3.75 MB)

---

## 🎯 Next Steps (Optional)

1. **Auto Sync:**
   - Schedule automatic sync every X minutes
   - Background job to sync periodically

2. **Conflict Resolution:**
   - Handle concurrent updates
   - Implement "last write wins" or versioning

3. **Sync UI:**
   - Dashboard to monitor sync status
   - Manual trigger buttons
   - Transfer approval workflow

4. **Advanced Features:**
   - Partial sync (specific items)
   - Rollback capabilities
   - Audit trail visualization

---

## 📞 API Summary

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/sync/full` | POST | Full sync (materials + products) | ✅ |
| `/api/sync/materials` | POST | Sync materials only | ✅ |
| `/api/sync/products` | POST | Sync products only | ✅ |
| `/api/sync/transfer-material` | POST | Transfer material stock | ✅ |
| `/api/sync/status` | GET | Get sync status & logs | ✅ |

---

## 🎉 Result

**BOTH FACTORIES NOW RUNNING WITH:**
- ✅ Separate databases
- ✅ Independent operations
- ✅ Bidirectional sync capability
- ✅ Material transfer between factories
- ✅ Sync logging and tracking

**Architecture:** Clean separation with controlled synchronization
**Status:** Production ready for basic operations
