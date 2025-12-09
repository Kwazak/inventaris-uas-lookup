# 🚀 Quick Start Guide - Separate Backends

## Prerequisites

- Node.js 18+ installed
- MySQL 8.0+ installed and running
- npm or yarn package manager

## Step 1: Install Dependencies

```bash
# Install root dependencies
npm install

# Install workspace dependencies
npm run install:all
```

## Step 2: Database Setup

Make sure you have three databases created:

```sql
CREATE DATABASE factory_auth;
CREATE DATABASE factory_1;
CREATE DATABASE factory_2;
```

Run migrations (from old backend for now):

```bash
cd backend
# Run your migration scripts here
```

## Step 3: Configure Environment

Environment files should be auto-created. Verify:

- `apps/factory1-backend/.env` (PORT=5001)
- `apps/factory2-backend/.env` (PORT=5002)

Update database credentials if needed.

## Step 4: Run Development Servers

### Option A: Run All Backends

```bash
npm run dev:all
```

This starts:
- Factory 1 Backend on http://localhost:5001
- Factory 2 Backend on http://localhost:5002

### Option B: Run Individual Backends

```bash
# Terminal 1 - Factory 1
npm run dev:f1

# Terminal 2 - Factory 2
npm run dev:f2
```

### Option C: Run Everything (Backends + Frontend)

```bash
npm run dev:full
```

## Step 5: Test the APIs

### Factory 1 API (Manufacturing)

```bash
# Login
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Get work orders
curl http://localhost:5001/api/work-orders \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "X-Factory-ID: 1"

# Try to access sales orders (should fail - not available for F1)
curl http://localhost:5001/api/sales-orders \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "X-Factory-ID: 1"
# Expected: 404 Not Found
```

### Factory 2 API (Retail)

```bash
# Login
curl -X POST http://localhost:5002/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Get work orders (available for F2)
curl http://localhost:5002/api/work-orders \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "X-Factory-ID: 2"

# Get sales orders (available for F2)
curl http://localhost:5002/api/sales-orders \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "X-Factory-ID: 2"
# Expected: 200 OK with sales orders
```

## Step 6: Docker Deployment (Optional)

```bash
# Build and run with Docker Compose
docker-compose -f docker-compose.separate.yml up --build

# Or run in background
docker-compose -f docker-compose.separate.yml up -d

# View logs
docker-compose -f docker-compose.separate.yml logs -f

# Stop all services
docker-compose -f docker-compose.separate.yml down
```

## API Endpoints Comparison

### Factory 1 Backend (Port 5001)

**Available Endpoints:**
- ✅ `/api/auth/*` - Authentication
- ✅ `/api/work-orders` - Production management
- ✅ `/api/materials` - Raw materials
- ✅ `/api/products` - Products
- ✅ `/api/bom` - Bill of Materials
- ✅ `/api/purchase-orders` - Purchase orders
- ✅ `/api/qc` - Quality control
- ✅ `/api/stock` - Stock management
- ✅ `/api/inter-factory-transfers` - Send to Factory 2

**NOT Available:**
- ❌ `/api/sales-orders`
- ❌ `/api/customers`
- ❌ `/api/pos`

### Factory 2 Backend (Port 5002)

**Available Endpoints:**
- ✅ All Factory 1 endpoints PLUS:
- ✅ `/api/sales-orders` - Sales management
- ✅ `/api/customers` - Customer management
- ✅ `/api/pos` - Point of Sale

## Troubleshooting

### Port already in use

```bash
# Windows - Kill process on port
Get-Process -Id (Get-NetTCPConnection -LocalPort 5001).OwningProcess | Stop-Process

# Or use different ports in .env files
```

### Database connection failed

```bash
# Check MySQL is running
mysql -u root -p -e "SHOW DATABASES;"

# Verify credentials in .env files
```

### Workspace packages not found

```bash
# Clean and reinstall
npm run clean
npm install
npm run install:all
```

### Frontend can't connect to backend

Update frontend API configuration:

```javascript
// In frontend/src/config/api.js
const API_URLS = {
  factory1: process.env.REACT_APP_FACTORY1_API_URL || 'http://localhost:5001/api',
  factory2: process.env.REACT_APP_FACTORY2_API_URL || 'http://localhost:5002/api'
};
```

## Development Workflow

### Making Changes to Shared Code

1. Edit code in `packages/shared-*`
2. Changes automatically reflect in all backends (npm workspaces)
3. Test on both Factory 1 and Factory 2

### Making Factory-Specific Changes

**For Factory 1 only:**
```bash
cd apps/factory1-backend
# Make your changes
npm run dev
```

**For Factory 2 only:**
```bash
cd apps/factory2-backend
# Make your changes
npm run dev
```

### Running Tests

```bash
# Test Factory 1
npm run test:f1

# Test Factory 2
npm run test:f2

# Test all
npm run test:all
```

## Production Deployment

### With Nginx Reverse Proxy

```bash
# Start with nginx profile
docker-compose -f docker-compose.separate.yml --profile production up -d
```

Access via:
- Frontend: http://localhost
- Factory 1 API: http://api-f1.localhost/api
- Factory 2 API: http://api-f2.localhost/api
- Unified Gateway: http://api.localhost/api/f1/ or /api/f2/

### Environment Variables for Production

Create `.env.production`:

```env
NODE_ENV=production
DB_HOST=your-mysql-host
DB_USER=your-db-user
DB_PASSWORD=your-db-password
JWT_SECRET=your-strong-secret-here
CORS_ORIGIN=https://your-frontend-domain.com
```

## Next Steps

1. ✅ Setup completed - backends are running separately
2. 📝 Read [SEPARATE_BACKENDS_MIGRATION.md](./SEPARATE_BACKENDS_MIGRATION.md) for architecture details
3. 🔧 Migrate remaining code from old backend
4. 🧪 Write tests for each backend
5. 🎨 Update frontend to support multi-backend
6. 🚀 Deploy to production

## Useful Commands Reference

```bash
# Development
npm run dev:f1              # Run Factory 1 only
npm run dev:f2              # Run Factory 2 only
npm run dev:all             # Run both backends
npm run dev:full            # Run backends + frontend

# Production
npm run start:f1            # Start Factory 1 (production mode)
npm run start:f2            # Start Factory 2 (production mode)

# Testing
npm run test:f1             # Test Factory 1
npm run test:f2             # Test Factory 2
npm run test:all            # Test all

# Maintenance
npm run clean               # Clean all node_modules
npm run install:all         # Install all dependencies
npm run build:shared        # Build shared packages
```

## Support

For issues or questions:
1. Check [SEPARATE_BACKENDS_MIGRATION.md](./SEPARATE_BACKENDS_MIGRATION.md)
2. Review troubleshooting section above
3. Check Docker logs: `docker-compose logs -f`
4. Contact the development team

---

**🎉 Congratulations!** You now have separate backends for Factory 1 and Factory 2!
