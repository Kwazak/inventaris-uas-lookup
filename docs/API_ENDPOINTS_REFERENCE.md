# Backend API Endpoints - Complete Reference

## Factory 1 Backend (Port 5001) - Manufacturing Hub

### Base URL
`http://localhost:5001/api`

### Health Check
- `GET /health` - Server health check (no auth required)

### Authentication
- `POST /auth/login` - User login
- `POST /auth/logout` - User logout
- `POST /auth/register` - Register new user
- `GET /auth/me` - Get current user info
- `PUT /auth/profile` - Update user profile
- `PUT /auth/password` - Change password

### User Management (Admin)
- `GET /users` - Get all users
- `GET /users/:id` - Get user by ID
- `POST /users` - Create new user
- `PUT /users/:id` - Update user
- `DELETE /users/:id` - Delete user
- `PATCH /users/:id/activate` - Activate user
- `PATCH /users/:id/deactivate` - Deactivate user
- `PUT /users/:id/reset-password` - Reset user password

### Dashboard
- `GET /dashboard/overview` - Dashboard overview (counts)
- `GET /dashboard/stats` - Dashboard statistics
- `GET /dashboard/activities` - Recent activities
- `GET /dashboard/low-stock` - Low stock alerts
- `GET /dashboard/production` - Production status (work orders)

### Materials
- `GET /materials` - Get all materials
- `GET /materials/:id` - Get material by ID
- `POST /materials` - Create new material
- `PUT /materials/:id` - Update material
- `DELETE /materials/:id` - Delete material
- `GET /materials/low-stock` - Get low stock materials

### Products
- `GET /products` - Get all products
- `GET /products/:id` - Get product by ID
- `POST /products` - Create new product
- `PUT /products/:id` - Update product
- `DELETE /products/:id` - Delete product
- `GET /products/low-stock` - Get low stock products

### Bill of Materials (BOM)
- `GET /bom` - Get all BOMs
- `GET /bom/:id` - Get BOM by ID
- `GET /bom/product/:productId` - Get BOM by product ID
- `POST /bom` - Create new BOM
- `PUT /bom/:id` - Update BOM
- `DELETE /bom/:id` - Delete BOM
- `GET /bom/calculate/:productId` - Calculate material requirements

### Suppliers
- `GET /suppliers` - Get all suppliers
- `GET /suppliers/active` - Get active suppliers only
- `GET /suppliers/:id` - Get supplier by ID
- `POST /suppliers` - Create new supplier
- `PUT /suppliers/:id` - Update supplier
- `DELETE /suppliers/:id` - Delete supplier

### Purchase Orders
- `GET /purchase-orders` - Get all purchase orders
- `GET /purchase-orders/:id` - Get purchase order by ID
- `POST /purchase-orders` - Create new purchase order
- `PUT /purchase-orders/:id` - Update purchase order
- `DELETE /purchase-orders/:id` - Delete purchase order
- `PATCH /purchase-orders/:id/status` - Update PO status
- `POST /purchase-orders/:id/receive` - Receive purchase order

### Work Orders
- `GET /work-orders` - Get all work orders
- `GET /work-orders/:id` - Get work order by ID
- `POST /work-orders` - Create new work order
- `PUT /work-orders/:id` - Update work order
- `DELETE /work-orders/:id` - Delete work order
- `PATCH /work-orders/:id/status` - Update work order status
- `PATCH /work-orders/:id/progress` - Update work order progress
- `POST /work-orders/:id/complete` - Complete work order

### Quality Control (QC)
- `GET /qc/*` - QC related endpoints (various)

### Stock Management
- `GET /stock/logs` - Get stock movement logs
- `GET /stock/movements/:itemType/:itemId` - Get movements for specific item
- `POST /stock/adjust` - Adjust stock quantity
- `POST /stock/transfer` - Transfer stock
- `GET /stock/report` - Get stock report

### Inter-Factory Sync
- `GET /sync/*` - Sync related endpoints
- `POST /sync/*` - Sync data between factories

### Factory Information
- `GET /factory/info` - Get factory configuration and features

---

## Factory 2 Backend (Port 5002) - Retail Hub (Full Features)

### Base URL
`http://localhost:5002/api`

### All Factory 1 Endpoints PLUS:

### Customers (Factory 2 Only)
- `GET /customers` - Get all customers
- `GET /customers/active` - Get active customers only
- `GET /customers/:id` - Get customer by ID
- `POST /customers` - Create new customer
- `PUT /customers/:id` - Update customer
- `DELETE /customers/:id` - Delete customer

### Sales Orders (Factory 2 Only)
- `GET /sales-orders` - Get all sales orders
- `GET /sales-orders/:id` - Get sales order by ID
- `POST /sales-orders` - Create new sales order
- `PUT /sales-orders/:id` - Update sales order
- `DELETE /sales-orders/:id` - Delete sales order
- `PATCH /sales-orders/:id/status` - Update sales order status
- `POST /sales-orders/:id/ship` - Ship sales order

---

## Frontend Service Aliases

The frontend services use these method names which are aliased to the backend endpoints:

### materialService
- `getMaterials()` → `GET /materials`
- `getAll()` → `GET /materials`

### productService
- `getProducts()` → `GET /products`
- `getAll()` → `GET /products`

### supplierService
- `getSuppliers()` → `GET /suppliers`
- `getAll()` → `GET /suppliers`

### customerService
- `getCustomers()` → `GET /customers`
- `getAll()` → `GET /customers`

### bomService
- `getBOMs()` → `GET /bom`
- `getAll()` → `GET /bom`

### purchaseOrderService
- `getPurchaseOrders()` → `GET /purchase-orders`
- `getAll()` → `GET /purchase-orders`

### salesOrderService
- `getSalesOrders()` → `GET /sales-orders`
- `getAll()` → `GET /sales-orders`

### workOrderService
- `getWorkOrders()` → `GET /work-orders`
- `getAll()` → `GET /work-orders`

### stockService
- `getStockLogs()` → `GET /stock/logs`
- `getLogs()` → `GET /stock/logs`
- `getStockSummary()` → `GET /dashboard/stats` (redirected)

---

## Authentication

All endpoints (except `/health`, `/auth/login`, `/auth/register`, and `/factory/info`) require JWT authentication.

**Header Required:**
```
Authorization: Bearer <JWT_TOKEN>
```

**Response Format:**
```json
{
  "success": true|false,
  "data": { ... },
  "message": "Optional message"
}
```

---

## Start/Stop Commands

### Start All Servers
```bash
npm run start:all
```

### Stop All Servers
```bash
npm run stop:all
```

Or manually:
```powershell
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force
```

### Individual Servers
```bash
# Factory 1 Backend
npm run start:f1

# Factory 2 Backend
npm run start:f2

# Frontend
cd frontend && npm start
```

---

## Factory Features Comparison

| Feature | Factory 1 | Factory 2 |
|---------|-----------|-----------|
| Materials Management | ✅ | ✅ |
| Products Management | ✅ | ✅ |
| BOM Management | ✅ | ✅ |
| Suppliers Management | ✅ | ✅ |
| Purchase Orders | ✅ | ✅ |
| Work Orders | ✅ | ✅ |
| QC Module | ✅ | ✅ |
| Stock Management | ✅ | ✅ |
| **Customers Management** | ❌ | ✅ |
| **Sales Orders** | ❌ | ✅ |
| **POS Features** | ❌ | ✅ (planned) |
| Inter-Factory Transfer | ✅ | ✅ |

---

## Recent Updates (October 26, 2025)

✅ **Added Endpoints:**
- `/api/users` - Complete user management CRUD
- `/api/dashboard/overview` - Dashboard metrics
- `/api/dashboard/stats` - Statistics and low stock alerts
- `/api/dashboard/activities` - Recent activity logs
- `/api/dashboard/low-stock` - Low stock items
- `/api/dashboard/production` - Work order status

✅ **Fixed Issues:**
- Authentication middleware properly exported
- Service method aliases added for backward compatibility
- Factory info caching implemented (1 minute TTL)
- All CRUD operations verified working

✅ **Service Scripts:**
- `npm run start:all` - Start all servers in separate windows
- `npm run stop:all` - Stop all running servers by port
- Auto port conflict detection
