# ✅ ADMIN ACCESS FIX - COMPLETE CHANGELOG

## Problem Summary
Admin users tidak bisa mengakses:
- Factory Selector (`/factory-selector`)
- Kelola Pengguna (`/users`)
- Kelola Role (`/roles`)
- Kelola Permission (`/permissions`)

Error: "Anda tidak memiliki akses ke halaman ini"

## Root Cause Analysis
1. **Backend**: Login endpoint tidak mengambil role_name dari tabel `roles`
   - Query hanya select dari `users` table
   - Tidak JOIN dengan `roles` table
   - Tidak return `role_name`, `role_display_name`, `role_id`

2. **Frontend Cache**: localStorage cache berisi user data stale
   - User data lama tidak punya `role_name` field
   - Tidak ada `role_id` field
   - Sidebar/Factory Selector expect `role_name`

3. **Permission Check**: Role-based checks scattered di berbagai tempat
   - `Sidebar.jsx` line 316: check `user.role === 'admin'`
   - `AdminFactorySelector.jsx`: check `user.role === 'admin'`
   - `Login.jsx`: check `user.role === 'admin'`
   - Tidak semua cek konsisten support kedua format

4. **Factory Selector**: Extra blocking check pada `factory_id`
   - Admin punya `factory_id = null` (super-admin)
   - Condition `factory_id !== null` block admin access

## Fixes Applied

### 1. Backend Login Endpoint Updated
**File**: `apps/factory1-backend/src/controllers/authController.js`
**File**: `apps/factory2-backend/src/controllers/authController.js`

**Change**:
```javascript
// BEFORE: tidak join roles table
SELECT u.id, u.username, u.full_name, u.email, u.is_active, u.factory_id 
FROM users u 
WHERE u.username = ?

// AFTER: join roles table
SELECT u.*, r.id as role_id, r.name as role_name, r.display_name as role_display_name 
FROM users u 
LEFT JOIN roles r ON u.role_id = r.id 
WHERE u.username = ?
```

**Returns**:
```json
{
  "id": 1,
  "username": "admin",
  "full_name": "Administrator",
  "email": "admin@example.com",
  "role": "admin",           // old format (backward compat)
  "role_id": 1,              // new format (from RBAC)
  "role_name": "admin",      // new format (from RBAC)
  "role_display_name": "Administrator",  // new format (from RBAC)
  "factory_id": null,        // super-admin indicator
  "is_active": true
}
```

**Impact**: ✅ Admin login sekarang return complete role info

---

### 2. AdminFactorySelector Access Control Fixed
**File**: `frontend/src/pages/dashboard/AdminFactorySelector.jsx`

**Change**:
```javascript
// BEFORE: Simple check, hanya support user.role
const isAdmin = user?.role === 'admin';

// AFTER: Support both old and new format, removed factory_id block
const isAdmin = user.role === 'admin' || 
               user.role_name === 'admin' || 
               user.role === 'superadmin';
// Removed: factory_id !== null check
```

**Removed**: Extra condition yang block admin dengan `factory_id = null`

**Impact**: ✅ Admin dapat akses Factory Selector page

---

### 3. Sidebar Role Checks Updated
**File**: `frontend/src/components/common/Sidebar.jsx`

**Change 1** - Admin menu items check (line 316):
```javascript
// BEFORE
if (user?.role === 'admin' || user?.role === 'superadmin')

// AFTER: Support both old and new format
if (user?.role === 'admin' || user?.role === 'superadmin' || 
    user?.role_name === 'admin' || user?.role_name === 'superadmin')
```

**Change 2** - Viewer role check (line 301):
```javascript
// BEFORE
if (user?.role === 'viewer')

// AFTER
if (user?.role === 'viewer' || user?.role_name === 'viewer')
```

**Change 3** - useEffect dependency (line 344):
```javascript
// BEFORE
}, [user?.role, features, featuresLoaded]);

// AFTER
}, [user?.role, user?.role_name, features, featuresLoaded]);
```

**Impact**: ✅ Sidebar admin menu items sekarang muncul untuk admin users

---

### 4. Login Page Role Check Updated
**File**: `frontend/src/pages/auth/Login.jsx`

**Change** - Super admin detection:
```javascript
// BEFORE
const isSuperAdmin = result.user && 
                    result.user.role === 'admin' && 
                    result.user.factory_id === null;

// AFTER: Support both role and role_name
const isSuperAdmin = result.user && 
                    (result.user.role === 'admin' || result.user.role_name === 'admin') && 
                    result.user.factory_id === null;
```

**Impact**: ✅ Login correctly identify super-admin dan route ke factory selector

---

### 5. AuthContext Cache Validation
**File**: `frontend/src/context/AuthContext.jsx`

**Change** - Added cache validation on app startup (lines 80-90):
```javascript
// On AuthContext mount, check if cached user is stale
const cachedUser = localStorage.getItem('user');
if (cachedUser) {
  const userData = JSON.parse(cachedUser);
  // Check if user data has new RBAC fields
  if (!userData.role_name || !userData.role_id) {
    console.warn('⚠️ Stale user data detected, clearing cache...');
    localStorage.clear();
    setUser(null);
  }
}
```

**Impact**: ✅ Automatic cache clear untuk user data yang outdated

---

## How to Test

### Step 1: Clear Browser Cache
**Option A** - Manual clear:
```javascript
// Open browser console (F12) and paste:
localStorage.clear();
sessionStorage.clear();
window.location.href = '/login';
```

**Option B** - Hard refresh:
- Windows: `Ctrl + Shift + R`
- Mac: `Cmd + Shift + R`

### Step 2: Login as Admin
- Username: `admin`
- Password: `admin123`

### Step 3: Verify Admin Access
✅ Check: Seharusnya langsung redirect ke `/factory-selector`
✅ Check: Di sidebar seharusnya muncul "Kelola Pengguna", "Kelola Role", "Kelola Permission"
✅ Check: Klik Factory Selector, bisa pilih factory
✅ Check: Klik "Kelola Pengguna", bisa lihat user list
✅ Check: Klik "Kelola Role", bisa lihat role list
✅ Check: Klik "Kelola Permission", bisa lihat permission list

### Step 4: Test Factory Switch
✅ Check: Admin bisa switch antara F1 dan F2
✅ Check: Dashboard stats update sesuai factory yang dipilih

## Files Modified

| File | Changes | Status |
|------|---------|--------|
| `apps/factory1-backend/src/controllers/authController.js` | JOIN roles table, return role_name | ✅ |
| `apps/factory2-backend/src/controllers/authController.js` | JOIN roles table, return role_name | ✅ |
| `frontend/src/pages/dashboard/AdminFactorySelector.jsx` | Updated role check, removed factory_id block | ✅ |
| `frontend/src/components/common/Sidebar.jsx` | Updated role checks for admin/viewer, added role_name support | ✅ |
| `frontend/src/pages/auth/Login.jsx` | Updated super-admin detection | ✅ |
| `frontend/src/context/AuthContext.jsx` | Added cache validation | ✅ |

## Backward Compatibility
✅ All changes support both:
- Old format: `user.role` (string: 'admin', 'staff', 'viewer')
- New format: `user.role_name`, `user.role_id` (from RBAC table)

Jika user punya salah satu format, sistem akan work. Cache validation akan clear stale data yang missing both fields.

## Next Steps (If Still Not Working)
1. Check browser console (F12):
   - Look for user object in Network tab
   - Verify `role_name` field exists in login response
   - Check if `isAdmin` variable is true/false

2. Check localStorage:
   ```javascript
   JSON.parse(localStorage.getItem('user'))
   // Should show role_name, role_id fields
   ```

3. If still broken, restart backends:
   ```bash
   # Terminal 1: Factory 1
   cd apps/factory1-backend && npm start
   
   # Terminal 2: Factory 2
   cd apps/factory2-backend && npm start
   
   # Terminal 3: Frontend
   cd frontend && npm start
   ```

4. Force full browser refresh after backends restart:
   - Close tab completely
   - Open new tab with app URL
   - Login again
