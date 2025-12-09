# 🗑️ PANDUAN MENGHAPUS DATA

## 📋 Script Yang Tersedia

### 1. `clear-factory1-data.js` ⭐ RECOMMENDED
**Fungsi:** Hapus semua data di Factory 1 Database
**Aman untuk:** Development & Testing

**Yang Dihapus:**
- ✓ QC Defects, Inspections, Standards
- ✓ Work Orders & Materials
- ✓ Bill of Materials (BOM)
- ✓ Stock Movements & Transfers
- ✓ Purchase Orders
- ✓ Supplier-Material Relationships
- ✓ Raw Materials
- ✓ Products
- ✓ Suppliers
- ✓ Customers

**Yang TIDAK Dihapus:**
- ✗ User accounts (di auth_db)
- ✗ Struktur tabel
- ✗ Database schema

**Cara Pakai:**
```bash
node clear-factory1-data.js
```
Ketik **"YA"** untuk konfirmasi.

---

### 2. `clear-all-data.js` ⚠️ HATI-HATI!
**Fungsi:** Hapus SEMUA data di SEMUA database
**Aman untuk:** Reset total sistem

**Yang Dihapus:**
- ✓ Auth Database (users, sessions, dll)
- ✓ Factory 1 Database (semua data)
- ✓ Factory 2 Database (semua data)

**Cara Pakai:**
```bash
node clear-all-data.js
```
Ketik **"HAPUS SEMUA"** untuk konfirmasi.

---

### 3. `clear-qc-data.js`
**Fungsi:** Hapus hanya data QC saja
**Yang Dihapus:**
- ✓ QC Defects
- ✓ QC Inspection Results  
- ✓ QC Inspections
- ✓ QC Standards

**Cara Pakai:**
```bash
node clear-qc-data.js
```

---

### 4. `clear-all-factory-data.js`
**Fungsi:** Hapus data transaksi, biarkan master data

**Yang Dihapus:**
- ✓ Work Orders
- ✓ Purchase Orders
- ✓ Stock Movements
- ✓ QC Data

**Yang TIDAK Dihapus:**
- ✗ Suppliers
- ✗ Materials
- ✗ Products
- ✗ Customers
- ✗ BOM

**Cara Pakai:**
```bash
node clear-all-factory-data.js
```

---

## 🚀 Contoh Penggunaan

### Scenario 1: Bersihkan semua data untuk testing ulang
```bash
# Hapus semua data Factory 1
node clear-factory1-data.js

# Ketik: YA

# Output:
# ✓ QC Defects              : 15 baris dihapus
# ✓ Suppliers               : 17 baris dihapus
# ✓ Raw Materials           : 44 baris dihapus
# ...
# ✅ SELESAI: 234 total baris dihapus
```

### Scenario 2: Reset total sistem (termasuk users)
```bash
# Hapus SEMUA data di SEMUA database
node clear-all-data.js

# Ketik: HAPUS SEMUA

# Output:
# 🗑️ MENGHAPUS DATA: AUTH DATABASE
# 🗑️ MENGHAPUS DATA: FACTORY 1 DATABASE  
# 🗑️ MENGHAPUS DATA: FACTORY 2 DATABASE
# ✅ SEMUA DATA BERHASIL DIHAPUS!
```

---

## ⚠️ PERINGATAN PENTING

### ❌ JANGAN Jalankan Di Production!
Script ini **TIDAK ADA UNDO**! Data yang dihapus **TIDAK BISA** dikembalikan.

### ✅ Sebelum Menghapus:
1. **Backup database** jika data penting
2. **Stop semua backend servers** (optional, tapi recommended)
3. **Pastikan** tidak ada proses lain yang sedang akses database

### 🔄 Setelah Menghapus:
1. **Restart backend servers**
   ```bash
   # Stop (Ctrl+C) dan start lagi
   cd apps/factory1-backend
   npm start
   ```
2. **Refresh browser** (Ctrl+Shift+R)
3. **Login lagi** jika perlu (jika hapus auth_db)

---

## 🔍 Cek Status Database

Untuk melihat jumlah data saat ini:

```bash
# Lihat semua data Factory 1
node -e "const mysql = require('mysql2/promise'); (async () => { const conn = await mysql.createConnection({host:'localhost',user:'root',password:'',database:'factory1_db'}); const tables = ['suppliers','raw_materials','products','work_orders','purchase_orders']; for(const t of tables) { const [r] = await conn.query(\`SELECT COUNT(*) as c FROM \${t}\`); console.log(\`\${t}: \${r[0].c}\`); } await conn.end(); })();"
```

---

## 📝 Log & Output

Script akan menampilkan:
- ✓ Nama tabel yang dihapus
- ✓ Jumlah baris yang dihapus per tabel
- ✓ Total keseluruhan baris yang dihapus
- ⚠ Error jika ada masalah

**Contoh Output:**
```
╔════════════════════════════════════════════════════════════╗
║           HAPUS SEMUA DATA FACTORY 1                       ║
╚════════════════════════════════════════════════════════════╝

✓ Koneksi ke Factory 1 Database berhasil

🗑️  Menghapus data dari tabel...

   ✓ QC Defects                  : 5 baris dihapus
   ✓ QC Inspections              : 3 baris dihapus
   ✓ Work Orders                 : 8 baris dihapus
   ✓ Supplier Materials          : 9 baris dihapus
   ✓ Raw Materials               : 44 baris dihapus
   ✓ Suppliers                   : 17 baris dihapus
   ...

════════════════════════════════════════════════════════════
✅ SELESAI: 234 total baris dihapus
════════════════════════════════════════════════════════════
```

---

## 🛠️ Troubleshooting

### Error: "Cannot connect to database"
**Solusi:**
- Pastikan MySQL server running
- Cek konfigurasi di `.env` file
- Cek username/password database

### Error: "Foreign key constraint fails"
**Solusi:**
- Script otomatis disable foreign key checks
- Jika tetap error, jalankan manual:
  ```sql
  SET FOREIGN_KEY_CHECKS = 0;
  DELETE FROM table_name;
  SET FOREIGN_KEY_CHECKS = 1;
  ```

### Script stuck/hang
**Solusi:**
- Tekan `Ctrl+C` untuk cancel
- Restart MySQL server
- Jalankan lagi

---

## 📞 Support

Jika ada masalah:
1. Cek log error di console
2. Pastikan database accessible
3. Cek koneksi database di backend

---

**Update:** October 29, 2025  
**Status:** ✅ Tested & Working
