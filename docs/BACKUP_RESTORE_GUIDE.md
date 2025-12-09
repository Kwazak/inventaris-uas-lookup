# 🔄 Database Backup & Restore Guide

Panduan lengkap untuk melakukan backup dan restore database aplikasi inventory management system.

---

## 📋 Daftar Isi

1. [Overview](#overview)
2. [Backup Database](#backup-database)
3. [Restore Database](#restore-database)
4. [Backup Manual](#backup-manual)
5. [Scheduled Backup](#scheduled-backup)
6. [Troubleshooting](#troubleshooting)

---

## 🎯 Overview

### Apa yang Di-backup?

Backup akan mencakup **SEMUA DATA** dari 3 database:

| Database | Konten | Password Aman? |
|----------|--------|----------------|
| `factory_auth` | Users, roles, factories, refresh tokens | ✅ Bcrypt hashed |
| `factory1_inventory` | Materials, products, suppliers, BOM, PO, WO, stock logs | ✅ |
| `factory2_inventory` | Semua data F1 + customers, sales orders | ✅ |

### File Backup yang Dihasilkan

```
backups/
├── auth_backup_20251026_120000.sql          # Auth database saja
├── factory1_backup_20251026_120000.sql      # Factory 1 saja
├── factory2_backup_20251026_120000.sql      # Factory 2 saja
└── complete_backup_20251026_120000.sql      # Semua database (RECOMMENDED)
```

---

## 💾 Backup Database

### Method 1: Menggunakan PowerShell Script (RECOMMENDED)

#### Langkah-langkah:

1. **Buka PowerShell** di root project:
   ```powershell
   cd C:\prototype\pros
   ```

2. **Jalankan script backup**:
   ```powershell
   .\scripts\create-backup.ps1
   ```

3. **Masukkan password MySQL** ketika diminta:
   ```
   Enter MySQL root password: ********
   ```

4. **Tunggu proses selesai**:
   ```
   ========================================
   Database Backup Utility
   ========================================

   [1/4] Backing up factory_auth database...
     ✓ Auth database backed up successfully
       File: C:\prototype\pros\backups\auth_backup_20251026_120000.sql

   [2/4] Backing up factory1_inventory database...
     ✓ Factory 1 database backed up successfully
       File: C:\prototype\pros\backups\factory1_backup_20251026_120000.sql

   [3/4] Backing up factory2_inventory database...
     ✓ Factory 2 database backed up successfully
       File: C:\prototype\pros\backups\factory2_backup_20251026_120000.sql

   [4/4] Creating complete backup (all databases)...
     ✓ Complete backup created successfully
       File: C:\prototype\pros\backups\complete_backup_20251026_120000.sql

   ========================================
   Backup Summary
   ========================================
   auth_backup_20251026_120000.sql - 12.45 KB
   factory1_backup_20251026_120000.sql - 45.78 KB
   factory2_backup_20251026_120000.sql - 52.34 KB
   complete_backup_20251026_120000.sql - 110.57 KB

   ✓ Backup completed successfully!
   Backup location: C:\prototype\pros\backups
   ```

### Method 2: Backup Manual dengan mysqldump

#### Backup Semua Database:
```powershell
mysqldump -u root -p --databases factory_auth factory1_inventory factory2_inventory --single-transaction --routines --triggers --add-drop-database > backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').sql
```

#### Backup Satu Database Saja:
```powershell
# Auth database
mysqldump -u root -p --databases factory_auth > auth_backup.sql

# Factory 1
mysqldump -u root -p --databases factory1_inventory > factory1_backup.sql

# Factory 2
mysqldump -u root -p --databases factory2_inventory > factory2_backup.sql
```

#### Backup dengan Kompresi (untuk file besar):
```powershell
mysqldump -u root -p --databases factory_auth factory1_inventory factory2_inventory | gzip > backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').sql.gz
```

### Method 3: Backup dari MySQL Workbench

1. Buka **MySQL Workbench**
2. Connect ke server MySQL
3. Pilih **Server** → **Data Export**
4. Pilih databases:
   - ✅ factory_auth
   - ✅ factory1_inventory
   - ✅ factory2_inventory
5. Export Options:
   - ✅ Export to Self-Contained File
   - ✅ Include Create Schema
   - ✅ Create Dump in a Single Transaction
6. Klik **Start Export**

---

## 🔁 Restore Database

### Method 1: Menggunakan PowerShell Script (RECOMMENDED)

#### Langkah-langkah:

1. **Buka PowerShell** di root project:
   ```powershell
   cd C:\prototype\pros
   ```

2. **Jalankan script restore**:
   ```powershell
   .\scripts\restore-backup.ps1
   ```

3. **Pilih file backup** dari daftar:
   ```
   ========================================
   Database Restore Utility
   ========================================

   Available backup files:

   [1] complete_backup_20251026_120000.sql
       Size: 110.57 KB | Date: 2025-10-26 12:00:00
   [2] complete_backup_20251025_180000.sql
       Size: 108.23 KB | Date: 2025-10-25 18:00:00
   [3] auth_backup_20251026_120000.sql
       Size: 12.45 KB | Date: 2025-10-26 12:00:00

   Select backup file number (1-3): 1
   ```

4. **Konfirmasi restore**:
   ```
   Selected backup file:
     C:\prototype\pros\backups\complete_backup_20251026_120000.sql

   WARNING: This will DROP and RECREATE databases!
   All existing data will be replaced with backup data.

   Are you sure you want to continue? (yes/no): yes
   ```

5. **Masukkan password MySQL**:
   ```
   Enter MySQL root password: ********
   ```

6. **Tunggu proses selesai**:
   ```
   Starting restore process...

   ✓ Database restored successfully!

   Databases restored:
     - factory_auth (authentication and users)
     - factory1_inventory (Factory 1 inventory data)
     - factory2_inventory (Factory 2 inventory data)

   You can now start the backend servers:
     cd apps\factory1-backend && npm start
     cd apps\factory2-backend && npm start

   ========================================
   Restore Complete
   ========================================
   ```

### Method 2: Restore Manual dengan mysql

#### Restore dari Complete Backup:
```powershell
mysql -u root -p < backups\complete_backup_20251026_120000.sql
```

#### Restore Database Tertentu:
```powershell
mysql -u root -p < backups\auth_backup_20251026_120000.sql
mysql -u root -p < backups\factory1_backup_20251026_120000.sql
mysql -u root -p < backups\factory2_backup_20251026_120000.sql
```

#### Restore dari Compressed Backup:
```powershell
gunzip < backup_20251026_120000.sql.gz | mysql -u root -p
```

### Method 3: Restore dari MySQL Workbench

1. Buka **MySQL Workbench**
2. Connect ke server MySQL
3. Pilih **Server** → **Data Import**
4. Select Import Options:
   - ✅ Import from Self-Contained File
   - Browse dan pilih file backup
5. Pilih **Default Target Schema** (atau create new)
6. Klik **Start Import**

---

## 🛠️ Backup Manual

### Backup Specific Tables

Jika hanya ingin backup tabel tertentu:

```powershell
# Backup users table saja
mysqldump -u root -p factory_auth users > users_backup.sql

# Backup materials dari Factory 1
mysqldump -u root -p factory1_inventory materials > factory1_materials_backup.sql

# Backup customers dari Factory 2
mysqldump -u root -p factory2_inventory customers > factory2_customers_backup.sql
```

### Backup Tanpa Data (Schema Only)

```powershell
mysqldump -u root -p --no-data --databases factory_auth factory1_inventory factory2_inventory > schema_only.sql
```

### Backup Data Saja (Tanpa Schema)

```powershell
mysqldump -u root -p --no-create-info --databases factory_auth factory1_inventory factory2_inventory > data_only.sql
```

---

## ⏰ Scheduled Backup

### Otomatis Backup dengan Task Scheduler

1. **Buat batch file** `C:\prototype\pros\scripts\daily-backup.bat`:
   ```batch
   @echo off
   cd C:\prototype\pros
   powershell.exe -ExecutionPolicy Bypass -File .\scripts\create-backup.ps1
   ```

2. **Buka Task Scheduler**:
   - Windows Key + R → `taskschd.msc`

3. **Create Basic Task**:
   - Name: "Daily Database Backup"
   - Trigger: Daily at 2:00 AM
   - Action: Start a program
   - Program: `C:\prototype\pros\scripts\daily-backup.bat`

4. **Set credentials** (untuk otomatis password):
   - Edit script `create-backup.ps1`
   - Tambahkan di awal:
     ```powershell
     $password = "your_mysql_password"
     ```
   - **⚠️ SECURITY WARNING**: Simpan file di tempat aman!

### Backup Retention Policy

Untuk menghapus backup lama otomatis:

```powershell
# Hapus backup lebih dari 7 hari
Get-ChildItem -Path .\backups -Filter "*.sql" | 
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-7) } | 
    Remove-Item -Force
```

---

## 🔧 Troubleshooting

### Error: "mysqldump is not recognized"

**Solusi 1**: Tambahkan MySQL ke PATH
```powershell
$env:Path += ";C:\Program Files\MySQL\MySQL Server 8.0\bin"
```

**Solusi 2**: Gunakan full path
```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" -u root -p ...
```

**Solusi 3**: Specify di script
```powershell
.\scripts\create-backup.ps1 -MySQLDumpPath "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe"
```

### Error: "Access denied for user"

**Penyebab**: Password salah atau user tidak punya permission

**Solusi**:
```sql
-- Login sebagai root
mysql -u root -p

-- Grant privileges
GRANT ALL PRIVILEGES ON *.* TO 'root'@'localhost' WITH GRANT OPTION;
FLUSH PRIVILEGES;
```

### Error: "Got error 1044"

**Penyebab**: User tidak punya permission untuk CREATE DATABASE

**Solusi**: Pastikan user punya privilege:
```sql
GRANT CREATE ON *.* TO 'root'@'localhost';
FLUSH PRIVILEGES;
```

### Backup File Terlalu Besar

**Solusi 1**: Gunakan kompresi
```powershell
mysqldump -u root -p --databases factory_auth factory1_inventory factory2_inventory | gzip > backup.sql.gz
```

**Solusi 2**: Backup per database
```powershell
# Backup terpisah, file lebih kecil
.\scripts\create-backup.ps1
```

**Solusi 3**: Exclude large tables
```powershell
mysqldump -u root -p factory1_inventory --ignore-table=factory1_inventory.stock_logs > backup.sql
```

### Restore Gagal: "Table already exists"

**Penyebab**: Database sudah ada dan tidak di-drop

**Solusi 1**: Drop manual dulu
```sql
DROP DATABASE IF EXISTS factory_auth;
DROP DATABASE IF EXISTS factory1_inventory;
DROP DATABASE IF EXISTS factory2_inventory;
```

**Solusi 2**: Pastikan backup punya `--add-drop-database` flag
```powershell
mysqldump -u root -p --add-drop-database --databases ...
```

### Restore Password Hash Error

**Catatan**: Password di database sudah bcrypt hashed, AMAN untuk di-backup dan restore

**Verifikasi password hash**:
```sql
USE factory_auth;
SELECT username, password FROM users LIMIT 1;
-- Password harus dimulai dengan $2b$ atau $2a$ (bcrypt)
```

**Test login setelah restore**:
```javascript
// Default users setelah restore:
// superadmin / admin123
// admin1 / password123
// manager1 / password123
// user1 / password123
```

---

## 📊 Backup Best Practices

### 1. **Regular Backups**
- Daily backup: Production systems
- Weekly backup: Development systems
- Before deployment: Always!

### 2. **Backup Storage**
- ✅ Local backup: Fast restore
- ✅ External drive: Protection dari disk failure
- ✅ Cloud storage: Protection dari disaster
- ✅ Multiple locations: Maximum safety

### 3. **Test Restores**
- Test restore monthly
- Verify data integrity
- Check user passwords work

### 4. **Backup Monitoring**
```powershell
# Check last backup
Get-ChildItem -Path .\backups | Sort-Object LastWriteTime -Descending | Select-Object -First 1
```

### 5. **Security**
- ✅ Passwords sudah di-hash (bcrypt)
- ✅ Simpan backup di tempat aman
- ✅ Encrypt backup files untuk extra security:
  ```powershell
  # Encrypt backup
  7z a -p backups\encrypted_backup.7z backups\complete_backup.sql
  ```

---

## 🎯 Quick Reference

### Backup Commands
```powershell
# Automated backup script
.\scripts\create-backup.ps1

# Manual full backup
mysqldump -u root -p --databases factory_auth factory1_inventory factory2_inventory > backup.sql

# Backup with compression
mysqldump -u root -p --databases factory_auth factory1_inventory factory2_inventory | gzip > backup.sql.gz
```

### Restore Commands
```powershell
# Automated restore script
.\scripts\restore-backup.ps1

# Manual restore
mysql -u root -p < backups\complete_backup.sql

# Restore from compressed
gunzip < backup.sql.gz | mysql -u root -p
```

### Verify Backup
```sql
-- Check databases exist
SHOW DATABASES;

-- Check users
USE factory_auth;
SELECT COUNT(*) FROM users;

-- Check data
USE factory1_inventory;
SELECT COUNT(*) FROM materials;
SELECT COUNT(*) FROM products;
```

---

## 📞 Support

Jika mengalami masalah:

1. **Check MySQL service** sedang running
2. **Verify credentials** benar
3. **Check disk space** cukup
4. **Review error messages** di console
5. **Test connection**: `mysql -u root -p`

---

**✅ Backup & Restore siap digunakan!**

- Scripts ada di `scripts/` folder
- Backups akan disimpan di `backups/` folder
- User passwords AMAN (bcrypt hashed)
- Semua data termasuk inventory, orders, dan user accounts
