# 🚫 DISABLED MOBILE IMPORTS - RESTORE CHECKLIST

**Date:** October 22, 2025  
**Action:** Mobile features temporarily disabled for security audit

---

## Files with Disabled Mobile Imports

### ✅ Files to Restore Later:

1. **frontend/src/pages/inventory/Materials.jsx**
   ```javascript
   // Line 28: import { useResponsive, useDebounce } from '../../utils/mobileUtils';
   // Line 32: import MobileCard from '../../components/common/MobileCard';
   // Line 33: import EmptyState from '../../components/common/EmptyState';
   ```

2. **frontend/src/components/layout/ResponsiveLayout.jsx**
   ```javascript
   // Line 24: import { useResponsive, useOnlineStatus } from '../../utils/mobileUtils';
   ```

3. **frontend/src/components/common/ResponsiveTable.jsx**
   ```javascript
   // Line 9: import { useResponsive } from '../../utils/mobileUtils';
   // Line 10: import MobileCard, { MobileCardList } from './MobileCard';
   ```

4. **frontend/src/components/common/MobileCard.jsx**
   ```javascript
   // Line 10: import { useHaptic } from '../../utils/mobileUtils';
   // Line 11: import './MobileCard.css';
   ```

5. **frontend/src/components/common/EmptyState.jsx**
   ```javascript
   // Line 5: import './EmptyState.css';
   ```

---

## Restore Command

When ready to re-enable:

```powershell
# 1. Restore files from new_features
Copy-Item -Recurse "new_features\mobile_ui_ux\*" "frontend\src\" -Force

# 2. Uncomment all imports above

# 3. Restart frontend server
cd frontend
npm start
```

---

## Testing After Restore

Run automated tests:
```bash
cd frontend
node test-critical-fixes.js
```

Expected: 6/6 tests PASSED

---

**Status:** AWAITING SECURITY AUDIT COMPLETION
