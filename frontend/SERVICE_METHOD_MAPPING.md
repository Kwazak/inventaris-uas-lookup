# Service Method Mapping Fix

## Problem
Pages are calling wrong method names. Services use generic names like `getAll()`, but pages call specific names like `getMaterials()`.

## Correct Method Names in services/index.js:

### materialService
- ❌ `getMaterials()` → ✅ `getAll()`
- ✅ `getById()`
- ✅ `create()`
- ✅ `update()`
- ✅ `delete()`
- ✅ `getLowStock()`

### productService
- ❌ `getProducts()` → ✅ `getAll()`
- ✅ `getById()`
- ✅ `create()`
- ✅ `update()`
- ✅ `delete()`
- ✅ `getLowStock()`

### supplierService
- ❌ `getSuppliers()` → ✅ `getAll()`
- ✅ `getById()`
- ✅ `create()`
- ✅ `update()`
- ✅ `delete()`
- ✅ `getActive()`

### customerService
- ❌ `getCustomers()` → ✅ `getAll()`
- ✅ `getById()`
- ✅ `create()`
- ✅ `update()`
- ✅ `delete()`
- ✅ `getActive()`

### bomService
- ❌ `getBOMs()` → ✅ `getAll()`
- ✅ `getByProductId()`
- ✅ `create()`
- ✅ `update()`
- ✅ `delete()`
- ✅ `calculateRequirements()`

### purchaseOrderService
- ❌ `getPurchaseOrders()` → ✅ `getAll()`
- ✅ `getById()`
- ✅ `create()`
- ✅ `update()`
- ✅ `delete()`
- ✅ `updateStatus()`
- ✅ `receive()`

### salesOrderService
- ❌ `getSalesOrders()` → ✅ `getAll()`
- ✅ `getById()`
- ✅ `create()`
- ✅ `update()`
- ✅ `delete()`
- ✅ `updateStatus()`
- ✅ `ship()`

### workOrderService
- ❌ `getWorkOrders()` → ✅ `getAll()`
- ✅ `getById()`
- ✅ `create()`
- ✅ `update()`
- ✅ `delete()`
- ✅ `updateStatus()`
- ✅ `updateProgress()`
- ✅ `complete()`

### stockService
- ❌ `getStockLogs()` → ✅ `getLogs()`
- ❌ `getStockSummary()` → ✅ TIDAK ADA (perlu ditambahkan atau gunakan endpoint lain)
- ✅ `getMovements()`
- ✅ `adjustStock()`
- ✅ `transferStock()`
- ✅ `getStockReport()`

### dashboardService
- ✅ `getOverview()`
- ✅ `getStats()`
- ✅ `getRecentActivities()`
- ✅ `getLowStockAlerts()`
- ✅ `getProductionStatus()`

## Files Need Update:
1. `pages/inventory/Materials.jsx` - Change `getMaterials()` to `getAll()`
2. `pages/inventory/Products.jsx` - Change `getProducts()` to `getAll()`
3. `pages/inventory/StockLogs.jsx` - Change `getStockLogs()` to `getLogs()`
4. `pages/management/Suppliers.jsx` - Change `getSuppliers()` to `getAll()`
5. `pages/management/Customer.jsx` - Change `getCustomers()` to `getAll()`
6. `pages/management/BOM.jsx` - Change `getBOMs()` to `getAll()`
7. `pages/transaction/PurchaseOrders.jsx` - Change `getPurchaseOrders()` to `getAll()`
8. `pages/transaction/SalesOrders.jsx` - Change `getSalesOrders()` to `getAll()`
9. `pages/transaction/WorkOrder.jsx` - Change `getWorkOrders()` to `getAll()`
10. `pages/dashboard/Dashboard.jsx` - Use `dashboardService.getStats()` instead of `stockService.getStockSummary()`

## Solution: Update services/index.js instead
Lebih mudah untuk menambahkan alias di services/index.js:

```javascript
export const materialService = {
  getAll: (params) => api.get('/materials', { params }),
  getMaterials: (params) => api.get('/materials', { params }), // Alias
  // ... rest
};
```
