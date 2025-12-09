# Database Setup Instructions

## Overview
Sistem ini menggunakan 3 database MySQL:
1. **factory_auth** - Shared authentication database (users, tokens)
2. **factory1_inventory** - Factory 1 inventory database (manufacturing)
3. **factory2_inventory** - Factory 2 inventory database (retail + manufacturing)

## Prerequisites
- MySQL Server 5.7+ atau MySQL 8.0+
- MySQL Client atau MySQL Workbench
- Node.js backend sudah ter-install

## Quick Setup

### Option 1: Using MySQL Command Line

```bash
# Login to MySQL
mysql -u root -p

# Run Factory 1 setup (includes auth database)
source C:\prototype\pros\apps\factory1-backend\database-setup.sql

# Run Factory 2 setup
source C:\prototype\pros\apps\factory2-backend\database-setup.sql
```

### Option 2: Using MySQL Workbench

1. Open MySQL Workbench
2. Connect to your MySQL server
3. File → Run SQL Script
4. Select `apps/factory1-backend/database-setup.sql`
5. Execute
6. Repeat for `apps/factory2-backend/database-setup.sql`

### Option 3: Using PowerShell

```powershell
# Assuming MySQL is installed and mysql command is available
# Login and execute Factory 1 setup
Get-Content "C:\prototype\pros\apps\factory1-backend\database-setup.sql" | mysql -u root -p

# Login and execute Factory 2 setup
Get-Content "C:\prototype\pros\apps\factory2-backend\database-setup.sql" | mysql -u root -p
```

## Database Structure

### factory_auth (Shared)
- **users** - User accounts with factory assignments
- **factories** - Factory information
- **refresh_tokens** - JWT refresh tokens

### factory1_inventory
- **materials** - Raw materials for manufacturing
- **products** - Manufactured products
- **suppliers** - Material suppliers
- **bom** - Bill of Materials (product recipes)
- **purchase_orders** + items
- **work_orders** - Production orders
- **stock_logs** - Stock movement history

### factory2_inventory
All tables from factory1_inventory PLUS:
- **customers** - Retail customers
- **sales_orders** + items - Customer orders

## Default Users

All passwords are: `password123`

| Username | Email | Role | Factory | Access Level |
|----------|-------|------|---------|--------------|
| superadmin | superadmin@factory.com | admin | ALL | Super Admin |
| admin1 | admin1@factory1.com | admin | 1 | Factory 1 Admin |
| manager1 | manager1@factory1.com | manager | 1 | Factory 1 Manager |
| user1 | user1@factory1.com | user | 1 | Factory 1 User |
| admin2 | admin2@factory2.com | admin | 2 | Factory 2 Admin |
| manager2 | manager2@factory2.com | manager | 2 | Factory 2 Manager |
| user2 | user2@factory2.com | user | 2 | Factory 2 User |

## Sample Data Included

### Factory 1 (Manufacturing):
- **10 Materials** (Steel, Aluminum, Plastic, Paint, Hardware)
- **10 Products** (Fans, Cabinets, Tables, Safety Equipment)
- **6 Suppliers**
- **4 Purchase Orders** with items
- **4 Work Orders** (production orders)
- **Multiple BOMs** (product recipes)
- **Stock Logs** (movement history)

### Factory 2 (Retail):
- **10 Materials** (Packaging, Supplies)
- **15 Products** (Factory 1 products + retail items)
- **4 Suppliers**
- **8 Customers**
- **3 Purchase Orders**
- **5 Sales Orders** with items
- **2 Work Orders** (packaging)
- **Stock Logs** including inter-factory transfers

## Environment Configuration

Make sure your `.env` files are configured:

### Factory 1 Backend (.env)
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME_INVENTORY=factory1_inventory
DB_NAME_AUTH=factory_auth
PORT=5001
```

### Factory 2 Backend (.env)
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME_INVENTORY=factory2_inventory
DB_NAME_AUTH=factory_auth
PORT=5002
```

## Verification

After running the SQL scripts, verify the setup:

```sql
-- Check databases
SHOW DATABASES;

-- Check factory_auth tables
USE factory_auth;
SHOW TABLES;
SELECT COUNT(*) FROM users; -- Should return 9 users

-- Check factory1_inventory
USE factory1_inventory;
SHOW TABLES;
SELECT COUNT(*) FROM materials; -- Should return 10
SELECT COUNT(*) FROM products; -- Should return 10

-- Check factory2_inventory
USE factory2_inventory;
SHOW TABLES;
SELECT COUNT(*) FROM customers; -- Should return 8
SELECT COUNT(*) FROM sales_orders; -- Should return 5
```

## Starting the Application

After database setup:

```bash
# Start all servers
npm run start:all

# Or individually
npm run start:f1  # Factory 1 backend (port 5001)
npm run start:f2  # Factory 2 backend (port 5002)
cd frontend && npm start  # Frontend (port 3000)
```

## Testing Endpoints

```bash
# Test Factory 1
curl http://localhost:5001/health
curl http://localhost:5001/api/factory/info

# Test Factory 2
curl http://localhost:5002/health
curl http://localhost:5002/api/factory/info

# Test Frontend
curl http://localhost:3000
```

## Login to Application

1. Open browser: `http://localhost:3000`
2. Login with:
   - **Super Admin**: superadmin / password123
   - **Factory 1 Admin**: admin1 / password123
   - **Factory 2 Admin**: admin2 / password123

## Troubleshooting

### Connection Refused
- Check MySQL service is running
- Verify credentials in `.env` files
- Check database names match

### Tables Not Created
- Check MySQL user has CREATE privileges
- Run scripts one at a time
- Check error messages in MySQL log

### Can't Login
- Verify users table has data
- Check JWT_SECRET is set in `.env`
- Clear browser cache/cookies

### Port Already in Use
```bash
# Stop all servers
npm run stop:all

# Or kill manually
Get-Process node | Stop-Process -Force
```

## Backup & Restore

### Backup
```bash
mysqldump -u root -p factory_auth > factory_auth_backup.sql
mysqldump -u root -p factory1_inventory > factory1_backup.sql
mysqldump -u root -p factory2_inventory > factory2_backup.sql
```

### Restore
```bash
mysql -u root -p factory_auth < factory_auth_backup.sql
mysql -u root -p factory1_inventory < factory1_backup.sql
mysql -u root -p factory2_inventory < factory2_backup.sql
```

## Reset Database

To start fresh:

```sql
DROP DATABASE IF EXISTS factory_auth;
DROP DATABASE IF EXISTS factory1_inventory;
DROP DATABASE IF EXISTS factory2_inventory;
```

Then run the setup scripts again.

---

## Additional Notes

- **Password Hashing**: Default passwords are bcrypt hashed. To change, use bcrypt with 10 rounds.
- **Factory IDs**: 1 = Manufacturing Hub, 2 = Retail Hub
- **Inter-Factory Transfer**: Products can be transferred from Factory 1 to Factory 2
- **Stock Logs**: All inventory movements are automatically logged
- **Timestamps**: All tables use automatic created_at/updated_at timestamps

## Need Help?

Check the API documentation: `API_ENDPOINTS_REFERENCE.md`
