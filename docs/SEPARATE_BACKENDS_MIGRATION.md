# 🏗️ Separate Backends Migration Plan

## 📋 Overview

Proyek ini sedang dalam proses migrasi dari **single shared backend** menjadi **separate backends** untuk Factory 1 dan Factory 2.

### Arsitektur Baru

```
pros/
├── packages/                  # Shared code (symlinked via npm workspaces)
│   ├── shared-config/        # Database & server config
│   ├── shared-models/        # Sequelize models
│   ├── shared-utils/         # Helper functions
│   └── shared-middleware/    # Auth, error handlers
├── apps/
│   ├── factory1-backend/     # Factory 1 Backend (Manufacturing)
│   │   ├── src/
│   │   │   ├── routes/       # Factory 1 specific routes
│   │   │   ├── controllers/  # Factory 1 controllers
│   │   │   └── server.js
│   │   ├── .env              # PORT=5001, DB=factory_1
│   │   └── package.json
│   ├── factory2-backend/     # Factory 2 Backend (Retail + Manufacturing)
│   │   ├── src/
│   │   │   ├── routes/       # Factory 2 specific routes (includes sales/POS)
│   │   │   ├── controllers/  # Factory 2 controllers
│   │   │   └── server.js
│   │   ├── .env              # PORT=5002, DB=factory_2
│   │   └── package.json
│   └── frontend/             # Existing frontend (moved to apps/)
└── backend/                  # OLD BACKEND (will be archived)
```

## 🎯 Migration Goals

1. **Complete Separation**: Factory 1 & Factory 2 run as independent backends
2. **Code Reusability**: Shared logic in packages (DRY principle)
3. **Independent Scaling**: Each factory can scale independently
4. **Clear Boundaries**: Factory 1 = Manufacturing, Factory 2 = Retail + Manufacturing
5. **No Breaking Changes**: Frontend continues to work with minimal changes

## 📦 Packages Structure

### 1. @pros/shared-config
- Database configurations (Auth, F1, F2)
- Server configurations (JWT, CORS, etc.)
- Environment variable management

### 2. @pros/shared-models
- Sequelize models (User, Material, Product, BOM, etc.)
- Model associations
- Database schema definitions

### 3. @pros/shared-utils
- Pagination helpers
- Order number generator
- BOM calculations
- Stock management
- Excel export

### 4. @pros/shared-middleware
- Authentication (JWT verification)
- Authorization (role-based)
- Error handling
- Logging

## 🏭 Factory 1 Backend

**Purpose**: Manufacturing Hub
**Port**: 5001
**Database**: factory_1

### Features Included:
- ✅ Production Management (Work Orders)
- ✅ BOM Management
- ✅ Raw Materials
- ✅ Purchase Orders
- ✅ QC/QA System
- ✅ Stock Management
- ✅ Inter-factory Transfers (as sender)

### Features Excluded:
- ❌ Sales Orders
- ❌ Customers
- ❌ POS System
- ❌ Direct sales-related endpoints

### API Endpoints:
```
GET    /api/work-orders
POST   /api/work-orders
POST   /api/work-orders/:id/start
POST   /api/work-orders/:id/complete
GET    /api/materials
POST   /api/materials
GET    /api/purchase-orders
POST   /api/purchase-orders
GET    /api/qc/inspections
POST   /api/qc/inspections
```

## 🏬 Factory 2 Backend

**Purpose**: Retail + Light Manufacturing Hub
**Port**: 5002
**Database**: factory_2

### Features Included:
- ✅ Production Management (Light Assembly)
- ✅ BOM Management (Simple products)
- ✅ **Sales Orders** (Unique to F2)
- ✅ **Customers** (Unique to F2)
- ✅ **POS System** (Unique to F2)
- ✅ Stock Management
- ✅ Inter-factory Transfers (as receiver)

### Features Excluded:
- ❌ Heavy raw material procurement
- ❌ Complex manufacturing workflows

### API Endpoints:
```
# All Factory 1 endpoints PLUS:
GET    /api/sales-orders
POST   /api/sales-orders
GET    /api/customers
POST   /api/customers
POST   /api/pos/transactions
GET    /api/pos/transactions
```

## 🔧 Migration Steps

### Phase 1: Setup Monorepo ✅
- [x] Create packages/ directory structure
- [x] Create apps/ directory structure
- [x] Update root package.json for workspaces
- [ ] Install dependencies
- [ ] Test workspace linking

### Phase 2: Extract Shared Code
- [ ] Move models to @pros/shared-models
- [ ] Move utils to @pros/shared-utils
- [ ] Move middleware to @pros/shared-middleware
- [ ] Move config to @pros/shared-config
- [ ] Create package.json for each package
- [ ] Test shared packages independently

### Phase 3: Create Factory 1 Backend
- [ ] Copy backend skeleton to apps/factory1-backend
- [ ] Remove sales/customers/POS routes
- [ ] Update imports to use shared packages
- [ ] Create Factory 1 specific .env
- [ ] Test Factory 1 backend independently
- [ ] Run production workflow tests

### Phase 4: Create Factory 2 Backend
- [ ] Copy backend skeleton to apps/factory2-backend
- [ ] Include ALL routes (production + sales/POS)
- [ ] Update imports to use shared packages
- [ ] Create Factory 2 specific .env
- [ ] Test Factory 2 backend independently
- [ ] Run sales workflow tests

### Phase 5: Update Frontend
- [ ] Move frontend to apps/frontend
- [ ] Update API URL configuration (support multi-backend)
- [ ] Add factory switcher in UI
- [ ] Update authentication flow
- [ ] Test all features end-to-end

### Phase 6: Testing & QA
- [ ] Unit tests for shared packages
- [ ] Integration tests for Factory 1
- [ ] Integration tests for Factory 2
- [ ] End-to-end tests with frontend
- [ ] Load testing
- [ ] Security audit

### Phase 7: Deployment
- [ ] Setup Docker Compose for multi-backend
- [ ] Setup reverse proxy (Nginx/Traefik)
- [ ] Configure environment variables
- [ ] Deploy to staging
- [ ] Deploy to production
- [ ] Archive old backend

## 🚀 Running the Monorepo

```bash
# Install all dependencies
npm run install:all

# Run Factory 1 backend only
npm run dev:f1

# Run Factory 2 backend only
npm run dev:f2

# Run both backends
npm run dev:all

# Run everything (F1 + F2 + Frontend)
npm run dev:full

# Run tests
npm run test:all
```

## 🌐 API Gateway (Optional Future Enhancement)

For future scalability, consider adding an API Gateway:

```
                    ┌─────────────────┐
                    │   API Gateway   │
                    │  (Port 80/443)  │
                    └─────────────────┘
                           │
              ┌────────────┴────────────┐
              ▼                         ▼
    ┌──────────────────┐      ┌──────────────────┐
    │  Factory 1 API   │      │  Factory 2 API   │
    │   Port 5001      │      │   Port 5002      │
    └──────────────────┘      └──────────────────┘
```

Routes:
- `/api/f1/*` → Factory 1 Backend (5001)
- `/api/f2/*` → Factory 2 Backend (5002)

## 📊 Database Architecture

Each backend connects to its own factory database:

```
┌────────────────┐     ┌────────────────┐     ┌────────────────┐
│ factory_auth   │     │   factory_1    │     │   factory_2    │
│   (Shared)     │     │ (Factory 1 DB) │     │ (Factory 2 DB) │
├────────────────┤     ├────────────────┤     ├────────────────┤
│ users          │     │ raw_materials  │     │ raw_materials  │
│ roles          │     │ products       │     │ products       │
│ permissions    │     │ bom            │     │ bom            │
│ factories      │     │ work_orders    │     │ work_orders    │
└────────────────┘     │ qc_inspections │     │ qc_inspections │
                       │ stock_logs     │     │ sales_orders ✨│
                       └────────────────┘     │ customers ✨   │
                                              │ pos_trans ✨   │
                                              └────────────────┘
```

## 🔐 Authentication Flow

1. User logs in → Auth database (factory_auth)
2. JWT token contains `factory_id`
3. Frontend sends request to appropriate backend:
   - Factory 1 user → http://localhost:5001
   - Factory 2 user → http://localhost:5002
4. Backend validates token and processes request

## 📝 Environment Variables

### Factory 1 Backend (.env)
```env
NODE_ENV=development
PORT=5001
FACTORY_ID=1

# Database
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_AUTH_NAME=factory_auth
DB_FACTORY_NAME=factory_1

# JWT
JWT_SECRET=your_secret_here
JWT_EXPIRY=24h
```

### Factory 2 Backend (.env)
```env
NODE_ENV=development
PORT=5002
FACTORY_ID=2

# Database
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_AUTH_NAME=factory_auth
DB_FACTORY_NAME=factory_2

# JWT
JWT_SECRET=your_secret_here
JWT_EXPIRY=24h
```

## 🎓 Team Guidelines

### When to Update Shared Packages
- Database schema changes → Update @pros/shared-models
- Common utility functions → Update @pros/shared-utils
- Auth/middleware changes → Update @pros/shared-middleware
- Config changes → Update @pros/shared-config

### When to Update Factory-Specific Code
- Factory 1 only features → Update apps/factory1-backend
- Factory 2 only features (sales/POS) → Update apps/factory2-backend
- UI changes → Update apps/frontend

### Code Review Checklist
- [ ] Does this affect both factories? → Use shared package
- [ ] Factory-specific feature? → Update specific backend
- [ ] Breaking change? → Update version in package.json
- [ ] Tests passing? → Run `npm run test:all`
- [ ] Documentation updated? → Update README

## 🐛 Troubleshooting

### Workspace not linking packages
```bash
npm run clean
npm install
npm run install:all
```

### Backend not starting
```bash
# Check if packages are built
npm run build:shared

# Check environment variables
cat apps/factory1-backend/.env
cat apps/factory2-backend/.env
```

### Database connection errors
```bash
# Test database connections
node apps/factory1-backend/test-db-connection.js
node apps/factory2-backend/test-db-connection.js
```

## 📚 Resources

- [npm Workspaces Documentation](https://docs.npmjs.com/cli/v8/using-npm/workspaces)
- [Monorepo Best Practices](https://monorepo.tools/)
- [Sequelize Multi-Database Setup](https://sequelize.org/docs/v6/)

## 🎯 Current Status

**Migration Progress**: 10% (Phase 1 in progress)

Last Updated: October 25, 2025
