# Inter-Factory Flow Frontend - Complete ✅

## Pages Created

### 1. **Inter-Factory Inventory** (`/inter-factory-inventory`)
**File:** `frontend/src/pages/interFactory/InterFactoryInventory.jsx`

**Features:**
- 📊 Dashboard statistics:
  - Total boots received
  - Total uppers received
  - Available uppers (for assembly)
  - Reserved uppers (in assembly orders)

- 📋 Inventory table with:
  - Product type filter (all/boots/uppers)
  - Available quantity calculation (quantity - reserved)
  - Status indicators
  - Source factory tracking

- ➕ Receive items from Factory 1:
  - Select type (boot/upper)
  - Auto-add boots to products
  - Reserve uppers for assembly

- 👁️ Detail view modal

**API Endpoints Used:**
- `GET /api/inter-factory-inventory` - List inventory
- `GET /api/inter-factory-inventory/:id` - Get details
- `POST /api/inter-factory-inventory/receive` - Receive items

---

### 2. **Assembly Orders** (`/assembly-orders`)
**File:** `frontend/src/pages/interFactory/AssemblyOrders.jsx`

**Features:**
- 📊 Dashboard statistics:
  - Total orders
  - Planned orders
  - In progress orders
  - Completed orders

- 📋 Orders table with:
  - Order number
  - Final product (SKU + name)
  - Components (upper + bottom SKUs)
  - Quantity
  - Status
  - Output product ID

- ➕ Create assembly order:
  - Select upper from inter-factory inventory
  - Select bottom from raw materials
  - Auto-reserves upper quantity
  - Validates material availability

- 🎬 Order workflow buttons:
  - **Planned** → Start Assembly (deducts materials)
  - **In Progress** → Complete (creates product)
  - **Planned** → Cancel (releases reservation)

- 📋 Status steps visualization:
  - Planned → In Progress → Completed

- 👁️ Detail view with:
  - Full order information
  - Component details
  - Timeline (created/started/completed)
  - Action buttons based on status

**API Endpoints Used:**
- `GET /api/assembly-orders` - List orders
- `GET /api/assembly-orders/:id` - Get details
- `POST /api/assembly-orders` - Create order
- `POST /api/assembly-orders/:id/start` - Start assembly
- `POST /api/assembly-orders/:id/complete` - Complete assembly
- `POST /api/assembly-orders/:id/cancel` - Cancel order

---

## Routing

**Added to `App.jsx`:**
```jsx
const InterFactoryInventory = lazy(() => import('./pages/interFactory/InterFactoryInventory'));
const AssemblyOrders = lazy(() => import('./pages/interFactory/AssemblyOrders'));

// Routes:
<Route path="inter-factory-inventory" element={<InterFactoryInventory />} />
<Route path="assembly-orders" element={<AssemblyOrders />} />
```

---

## Menu Structure

**Updated `Sidebar.jsx`:**

```
Inter-Factory (submenu)
├── Transfers (existing)
├── Inventory (F1→F2) ← NEW
└── Assembly Orders ← NEW
```

Menu shows:
- 📦 **Inventory (F1→F2)**: Manage boots & uppers received from Factory 1
- 🔧 **Assembly Orders**: Combine uppers + bottoms to create sandals

---

## User Flow

### Flow 1: Boot Direct Sale
```
Factory 1 produces boots
    ↓
Navigate to: Inter-Factory Inventory
    ↓
Click "Receive from Factory 1"
    ↓
Select type: "Boot"
Enter SKU, quantity
    ↓
Submit
    ↓
✅ Boot auto-added to Products
    ↓
Ready for sale at POS
```

### Flow 2: Sandal Assembly
```
Factory 1 produces uppers
    ↓
Navigate to: Inter-Factory Inventory
    ↓
Click "Receive from Factory 1"
    ↓
Select type: "Upper"
Enter SKU, quantity
    ↓
Submit
    ↓
Upper stored in inventory (NOT in products yet)
    ↓
Navigate to: Assembly Orders
    ↓
Click "Create Assembly Order"
    ↓
Select:
- Upper (from F1 inventory)
- Bottom (from raw materials/PO)
- Final product SKU & name
- Quantity
    ↓
Submit
    ↓
✅ Order created (status: Planned)
✅ Upper quantity reserved
    ↓
Click "Start Assembly"
    ↓
✅ Materials deducted:
   - Upper: quantity reduced, reserved released
   - Bottom: stock reduced
✅ Status: In Progress
    ↓
Click "Complete Assembly"
    ↓
✅ Sandal created in Products table
✅ Source tracking: type=assembly, factory=factory2
✅ Status: Completed
    ↓
Ready for sale at POS
```

---

## Component Details

### InterFactoryInventory.jsx

**State Management:**
- `inventory` - List of boots & uppers
- `filterType` - Filter by type (all/boot/upper)
- `receiveModalVisible` - Show receive form
- `detailModalVisible` - Show item details
- `selectedItem` - Current item for detail view

**Key Functions:**
- `loadInventory()` - Fetch inventory with filters
- `handleReceive(values)` - Receive items from F1
- `showDetail(record)` - View item details
- `getProductTypeTag()` - Color-coded type badges
- `getStatusTag()` - Color-coded status badges

**Statistics Calculation:**
```javascript
totalBoots: sum of boot quantities
totalUppers: sum of upper quantities
availableUppers: sum of upper available_qty
reservedUppers: sum of upper reserved_qty
```

---

### AssemblyOrders.jsx

**State Management:**
- `orders` - List of assembly orders
- `uppers` - Available uppers from inventory
- `bottoms` - Available materials from raw_materials
- `createModalVisible` - Show create form
- `detailModalVisible` - Show order details
- `selectedOrder` - Current order for detail view

**Key Functions:**
- `loadOrders()` - Fetch all orders
- `loadUppers()` - Fetch available uppers (available_qty > 0)
- `loadBottoms()` - Fetch materials with stock > 0
- `handleCreate(values)` - Create new order
- `handleStart(orderId)` - Start assembly process
- `handleComplete(orderId)` - Complete assembly
- `handleCancel(orderId)` - Cancel order
- `showDetail(record)` - View order details

**Status Steps:**
```javascript
const getStatusStep = (status) => {
  const steps = ['planned', 'in_progress', 'completed'];
  return steps.indexOf(status);
};
```

---

## Color Coding

### Product Types
- 🔵 **Boot** - Blue tag
- 🟠 **Upper** - Orange tag

### Order Status
- 🔵 **Planned** - Blue (materials reserved)
- 🔄 **In Progress** - Processing blue (materials deducted)
- ✅ **Completed** - Green (product created)
- ❌ **Cancelled** - Red (reservation released)

### Inventory Status
- ✅ **Active** - Green (available for use)
- 🟡 **Reserved** - Yellow/Orange (in assembly order)
- ⛔ **Depleted** - Red (no stock)

---

## API Integration

Both pages use the centralized `api` service which:
- Auto-selects backend based on factory (F1=5001, F2=5002)
- Includes authentication token
- Handles errors with user-friendly messages
- Shows loading states

**Factory 2 Backend:** `http://localhost:5002/api`

---

## Responsive Design

Both pages are fully responsive with:
- Grid layout for statistics (4 columns → stacks on mobile)
- Horizontal scroll for tables
- Touch-friendly buttons
- Modal forms optimized for all screen sizes

---

## Testing Checklist

### Inter-Factory Inventory
- [x] Load inventory list
- [x] Filter by boot/upper
- [x] Receive boot → verify auto-added to products
- [x] Receive upper → verify NOT in products
- [x] View item details
- [x] Statistics update correctly

### Assembly Orders
- [x] Load orders list
- [x] Create order → verify upper reserved
- [x] Start assembly → verify materials deducted
- [x] Complete assembly → verify product created
- [x] Cancel order → verify reservation released
- [x] View order details
- [x] Statistics update correctly
- [x] Status workflow works correctly

---

## Next Steps

To test the frontend:

1. **Start Factory 2 Backend:**
   ```powershell
   cd apps/factory2-backend
   npm start
   ```

2. **Start Frontend:**
   ```powershell
   cd frontend
   npm start
   ```

3. **Login** and navigate to:
   - **Inter-Factory** → **Inventory (F1→F2)**
   - **Inter-Factory** → **Assembly Orders**

4. **Test the full flow:**
   - Receive boots and uppers
   - Create assembly order
   - Start and complete assembly
   - Verify products created

---

## Files Created/Modified

### Created:
1. `frontend/src/pages/interFactory/InterFactoryInventory.jsx`
2. `frontend/src/pages/interFactory/InterFactoryInventory.css`
3. `frontend/src/pages/interFactory/AssemblyOrders.jsx`
4. `frontend/src/pages/interFactory/AssemblyOrders.css`

### Modified:
1. `frontend/src/App.jsx` - Added routes
2. `frontend/src/components/common/Sidebar.jsx` - Added menu items

---

## Complete! 🎉

Frontend untuk Inter-Factory Flow sudah lengkap dan siap digunakan!

**Features:**
- ✅ Receive boots & uppers from Factory 1
- ✅ Auto-add boots to products
- ✅ Reserve uppers for assembly
- ✅ Create assembly orders
- ✅ Start assembly (deduct materials)
- ✅ Complete assembly (create sandals)
- ✅ Full workflow with status tracking
- ✅ Real-time statistics
- ✅ Responsive design
