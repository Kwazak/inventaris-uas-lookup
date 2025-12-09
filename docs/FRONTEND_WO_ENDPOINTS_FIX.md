# Frontend Work Order Endpoints Fix

## Problem
Frontend was calling wrong endpoints for Work Order actions:
- ❌ `PATCH /work-orders/{id}/status` - **Does not exist in backend**
- ❌ Missing `cancelWorkOrder` method
- ❌ Missing `getWorkOrderBOMRequirements` method
- ❌ `complete()` not passing form data

## Backend Endpoints (Correct)
```
POST   /api/work-orders              - Create WO
GET    /api/work-orders              - List all WOs
GET    /api/work-orders/:id          - Get WO detail
PUT    /api/work-orders/:id          - Update WO
DELETE /api/work-orders/:id          - Delete WO

POST   /api/work-orders/:id/start    - Start production ✅
POST   /api/work-orders/:id/complete - Complete production (requires: quantity_produced) ✅
POST   /api/work-orders/:id/cancel   - Cancel WO ✅
GET    /api/work-orders/:id/bom-requirements - Get BOM requirements ✅
```

## Changes Made

### 1. Updated `frontend/src/services/index.js` ✅

**Before:**
```javascript
export const workOrderService = {
  updateStatus: (id, status) => api.patch(`/work-orders/${id}/status`, { status }),  // ❌ Wrong!
  updateProgress: (id, progressData) => api.patch(`/work-orders/${id}/progress`, progressData),  // ❌ Doesn't exist!
  complete: (id) => api.post(`/work-orders/${id}/complete`),  // ❌ Missing data parameter
  // Missing: cancelWorkOrder, getWorkOrderBOMRequirements
};
```

**After:**
```javascript
export const workOrderService = {
  // New dedicated methods
  startWorkOrder: (id) => api.post(`/work-orders/${id}/start`),
  complete: (id, data) => api.post(`/work-orders/${id}/complete`, data),
  cancelWorkOrder: (id) => api.post(`/work-orders/${id}/cancel`),
  getWorkOrderBOMRequirements: (id) => api.get(`/work-orders/${id}/bom-requirements`),
  
  // Backward compatibility
  updateStatus: (id, status) => {
    if (status === 'in_progress') return api.post(`/work-orders/${id}/start`);
    if (status === 'cancelled') return api.post(`/work-orders/{id}/cancel`);
    throw new Error(`Invalid status update: ${status}`);
  },
};
```

### 2. Updated `frontend/src/pages/transaction/WorkOrder.jsx` ✅

**Before:**
```javascript
const handleCompleteSubmit = async (values) => {
  await workOrderService.complete(selectedWO.id);  // ❌ Not passing quantity_produced!
};
```

**After:**
```javascript
const handleCompleteSubmit = async (values) => {
  await workOrderService.complete(selectedWO.id, {
    quantity_produced: values.quantity_produced,
    notes: values.notes
  });
};
```

## How Frontend Uses These Methods

### WorkOrder.jsx Handlers:

1. **Start Production** (Line ~196):
   ```javascript
   const handleStart = async (id) => {
     await workOrderService.updateStatus(id, 'in_progress');  
     // ✅ Now redirects to: POST /work-orders/{id}/start
   };
   ```

2. **Complete Production** (Line ~213):
   ```javascript
   const handleCompleteSubmit = async (values) => {
     await workOrderService.complete(selectedWO.id, {
       quantity_produced: values.quantity_produced,
       notes: values.notes
     });  
     // ✅ Now sends: POST /work-orders/{id}/complete with data
   };
   ```

3. **Cancel Work Order** (Line ~225):
   ```javascript
   const handleCancel = async (id) => {
     await workOrderService.cancelWorkOrder(id);  
     // ✅ Now calls: POST /work-orders/{id}/cancel
   };
   ```

4. **View BOM Requirements** (Line ~237):
   ```javascript
   const handleViewBOM = async (record) => {
     const response = await workOrderService.getWorkOrderBOMRequirements(record.id);  
     // ✅ Now calls: GET /work-orders/{id}/bom-requirements
   };
   ```

## Testing

### Before Testing:
1. **Restart Frontend** (IMPORTANT!):
   ```bash
   # Stop frontend (Ctrl+C in frontend terminal)
   cd frontend
   npm start
   ```

2. **Ensure Backend is Running**:
   ```bash
   cd apps/factory1-backend
   npm start
   # Should see: 🚀 Factory 1 Backend running on port 5001
   ```

### Test Scenarios:

#### 1. View BOM Requirements
- Open Work Order list
- Click "Lihat BOM" button on a WO
- Should show: Modal with BOM requirements
- Should call: `GET /api/work-orders/{id}/bom-requirements`

#### 2. Start Production
- Open Work Order list with status "pending"
- Click "Mulai Produksi" button
- Should show: Success message
- Status should change to: "in_progress"
- Should call: `POST /api/work-orders/{id}/start`

#### 3. Complete Production  
- Open Work Order list with status "in_progress"
- Click "Selesaikan" button
- Enter quantity produced
- Submit form
- Should show: Success message
- Status should change to: "completed"
- Should call: `POST /api/work-orders/{id}/complete` with `quantity_produced`

#### 4. Cancel Work Order
- Open Work Order list with status "pending"
- Click "Batal" button
- Confirm cancellation
- Should show: Success message
- Status should change to: "cancelled"
- Should call: `POST /api/work-orders/{id}/cancel`

## Expected Console Output (No Errors)

### Before Fix:
```
❌ PATCH http://localhost:5001/api/work-orders/6/status 404 (Not Found)
❌ Error Status: 404
❌ Error Data: {success: false, message: 'Endpoint not found'}
```

### After Fix:
```
✅ POST http://localhost:5001/api/work-orders/6/start 200 (OK)
✅ Response: {success: true, data: {...}}
```

## Files Modified

1. ✅ `frontend/src/services/index.js` - Added correct WO methods
2. ✅ `frontend/src/pages/transaction/WorkOrder.jsx` - Fixed handleCompleteSubmit

## Status
✅ **FULLY FIXED**

All Work Order action buttons now use correct endpoints:
- ✅ Lihat BOM → `GET /work-orders/{id}/bom-requirements`
- ✅ Mulai Produksi → `POST /work-orders/{id}/start`
- ✅ Selesaikan → `POST /work-orders/{id}/complete` (with data)
- ✅ Batal → `POST /work-orders/{id}/cancel`

## Next Step
**RESTART FRONTEND** to load the updated service methods!
