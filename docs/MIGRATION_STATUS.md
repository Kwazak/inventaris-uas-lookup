# ✅ Separate Backends Setup - Completed

## 🎉 What Has Been Created

Struktur monorepo untuk separate backends sudah berhasil dibuat! Berikut adalah file-file dan folder yang sudah di-setup:

### 📁 Directory Structure

```
pros/
├── packages/                           ✅ Created
│   ├── shared-config/                  ✅ Created
│   │   ├── package.json               ✅ Created
│   │   └── index.js                   ✅ Created (DB & server config)
│   ├── shared-models/                  ✅ Created (empty - to be populated)
│   │   └── package.json               ⏳ Pending
│   ├── shared-utils/                   ✅ Created
│   │   ├── package.json               ✅ Created
│   │   └── index.js                   ✅ Created (helper functions)
│   └── shared-middleware/              ✅ Created
│       └── package.json               ✅ Created
├── apps/
│   ├── factory1-backend/               ✅ Created
│   │   ├── package.json               ✅ Created
│   │   ├── .env                       ✅ Created (PORT=5001)
│   │   └── src/                       ⏳ Pending (copy from backend/)
│   └── factory2-backend/               ✅ Created
│       ├── package.json               ✅ Created
│       ├── .env                       ✅ Created (PORT=5002)
│       └── src/                       ⏳ Pending (copy from backend/)
├── package.json                        ✅ Updated (workspace config)
├── docker-compose.separate.yml         ✅ Created
├── nginx.conf                          ✅ Created
├── SEPARATE_BACKENDS_MIGRATION.md      ✅ Created (full documentation)
├── QUICKSTART_SEPARATE_BACKENDS.md     ✅ Created (quick start guide)
└── migrate-to-separate-backends.js     ✅ Created (migration helper)
```

## 📦 Shared Packages Overview

### 1. @pros/shared-config
**Purpose**: Centralized configuration for all backends
**Contents**:
- Database configurations (Auth, Factory 1, Factory 2)
- Server configurations (JWT, CORS, API prefix)
- Environment variable management

**Exports**:
```javascript
const { 
  getAuthDbConfig, 
  getFactory1DbConfig, 
  getFactory2DbConfig, 
  serverConfig 
} = require('@pros/shared-config');
```

### 2. @pros/shared-utils
**Purpose**: Common utility functions
**Contents**:
- `paginate()` - Pagination helpers
- `paginationMeta()` - Pagination metadata
- `buildSearchQuery()` - Search query builder
- `generateOrderNumber()` - Order number generator
- `calculateBOMRequirements()` - BOM calculations
- `updateStock()` - Stock management
- `logStockMovement()` - Stock logging

**Exports**:
```javascript
const { 
  paginate, 
  calculateBOMRequirements, 
  updateStock 
} = require('@pros/shared-utils');
```

### 3. @pros/shared-middleware
**Purpose**: Common middleware (auth, error handling)
**Status**: Package created, content pending migration

### 4. @pros/shared-models
**Purpose**: Sequelize models shared by both backends
**Status**: Package created, content pending migration

## 🏭 Backend Apps Overview

### Factory 1 Backend (Manufacturing Hub)
**Port**: 5001
**Database**: factory_1
**Features**:
- ✅ Production Management
- ✅ BOM Management
- ✅ Raw Materials
- ✅ Purchase Orders
- ✅ QC System
- ✅ Stock Management
- ❌ NO Sales Orders
- ❌ NO Customers
- ❌ NO POS

### Factory 2 Backend (Retail Hub)
**Port**: 5002
**Database**: factory_2
**Features**:
- ✅ All Factory 1 features PLUS:
- ✅ Sales Orders
- ✅ Customers
- ✅ POS System

## 🚀 Available Commands

```bash
# Development
npm run dev:f1              # Run Factory 1 backend
npm run dev:f2              # Run Factory 2 backend
npm run dev:all             # Run both backends simultaneously
npm run dev:full            # Run backends + frontend

# Production
npm run start:f1            # Start Factory 1 (production)
npm run start:f2            # Start Factory 2 (production)

# Testing
npm run test:f1             # Test Factory 1
npm run test:f2             # Test Factory 2
npm run test:all            # Test all backends

# Maintenance
npm run install:all         # Install all workspace dependencies
npm run build:shared        # Build shared packages
npm run clean               # Remove all node_modules
```

## 📝 Next Steps (Migration Roadmap)

### Phase 1: Complete Shared Packages ⏳
- [ ] Copy models to `packages/shared-models/`
- [ ] Copy middleware to `packages/shared-middleware/`
- [ ] Create proper exports for each package
- [ ] Test shared packages independently

### Phase 2: Setup Factory 1 Backend ⏳
- [ ] Create `apps/factory1-backend/src/` structure
- [ ] Copy routes (excluding sales/customers/POS)
- [ ] Copy controllers (manufacturing only)
- [ ] Update imports to use shared packages
- [ ] Create server.js and app.js
- [ ] Test Factory 1 independently

### Phase 3: Setup Factory 2 Backend ⏳
- [ ] Create `apps/factory2-backend/src/` structure
- [ ] Copy ALL routes (including sales/POS)
- [ ] Copy ALL controllers
- [ ] Update imports to use shared packages
- [ ] Create server.js and app.js
- [ ] Test Factory 2 independently

### Phase 4: Frontend Integration ⏳
- [ ] Move frontend to `apps/frontend/`
- [ ] Update API configuration (multi-backend support)
- [ ] Add factory selector in UI
- [ ] Test end-to-end

### Phase 5: Testing & Deployment ⏳
- [ ] Write unit tests
- [ ] Write integration tests
- [ ] Docker deployment testing
- [ ] Production deployment

## 🔧 How to Continue Migration

### Option 1: Use Migration Helper Script
```bash
node migrate-to-separate-backends.js
```

This will:
- ✅ Verify directory structure
- ✅ Install dependencies
- ✅ Create environment files
- ℹ️  Guide you through next steps

### Option 2: Manual Migration

**Step 1: Install Dependencies**
```bash
npm install
npm run install:all
```

**Step 2: Copy Backend Code**

For Factory 1:
```bash
# Copy source files
cp -r backend/src apps/factory1-backend/src

# Remove sales/customers/POS routes
rm apps/factory1-backend/src/routes/sales.js
rm apps/factory1-backend/src/routes/customers.js
# (if POS exists) rm apps/factory1-backend/src/routes/pos.js
```

For Factory 2:
```bash
# Copy ALL source files
cp -r backend/src apps/factory2-backend/src
```

**Step 3: Update Imports**

In both backends, update imports:
```javascript
// OLD
const { paginate } = require('../utils/helpers');

// NEW
const { paginate } = require('@pros/shared-utils');
```

**Step 4: Test**
```bash
# Test Factory 1
npm run dev:f1

# Test Factory 2
npm run dev:f2
```

## 📚 Documentation Files

1. **SEPARATE_BACKENDS_MIGRATION.md**
   - Complete migration plan
   - Architecture diagrams
   - Phase-by-phase guide
   - Troubleshooting

2. **QUICKSTART_SEPARATE_BACKENDS.md**
   - Quick start instructions
   - API testing examples
   - Docker deployment
   - Common commands

3. **This file (MIGRATION_STATUS.md)**
   - Current status
   - What's been created
   - Next steps

## ⚠️ Important Notes

### Database Setup Required
Before running backends, ensure databases exist:
```sql
CREATE DATABASE factory_auth;
CREATE DATABASE factory_1;
CREATE DATABASE factory_2;
```

### Shared Packages
Packages use npm workspaces - no need to publish to npm registry. They're automatically linked.

### Port Configuration
- Factory 1: http://localhost:5001
- Factory 2: http://localhost:5002
- Frontend: http://localhost:3000

### Environment Variables
Each backend has its own `.env` file:
- `apps/factory1-backend/.env` (PORT=5001, DB=factory_1)
- `apps/factory2-backend/.env` (PORT=5002, DB=factory_2)

## 🎯 Success Criteria

Migration is complete when:
- ✅ Both backends run independently
- ✅ Factory 1 has NO sales/customers/POS routes
- ✅ Factory 2 has ALL features
- ✅ Shared code in packages/ works correctly
- ✅ Frontend can connect to both backends
- ✅ All tests passing
- ✅ Docker deployment working

## 📞 Support

If you encounter issues:
1. Read SEPARATE_BACKENDS_MIGRATION.md
2. Check QUICKSTART_SEPARATE_BACKENDS.md
3. Review this file (MIGRATION_STATUS.md)
4. Check logs: `npm run dev:f1` or `npm run dev:f2`

## 🎉 Current Status

**Setup Progress**: 60% Complete

✅ **Completed**:
- Monorepo structure created
- Shared packages initialized
- Package.json configurations
- Environment files
- Docker Compose config
- Nginx reverse proxy config
- Documentation (3 comprehensive guides)
- Migration helper script

⏳ **Pending**:
- Migrate models to shared-models
- Migrate middleware to shared-middleware
- Copy backend code to factory1-backend
- Copy backend code to factory2-backend
- Update imports in both backends
- Test both backends
- Update frontend

---

**Ready to continue?** Run:
```bash
node migrate-to-separate-backends.js
```

Or read the full guide:
```bash
cat SEPARATE_BACKENDS_MIGRATION.md
cat QUICKSTART_SEPARATE_BACKENDS.md
```

Good luck with the migration! 🚀
