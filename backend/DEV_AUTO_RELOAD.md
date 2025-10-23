# Backend Development dengan Auto-Reload

Backend sudah dikonfigurasi untuk **otomatis restart** setiap kali ada perubahan pada file di folder `src/`.

## 🚀 Cara Menjalankan

### Windows:
```bash
# Double-click file atau jalankan di terminal:
start-dev.bat

# Atau langsung via npm:
npm run dev
```

### Linux/Mac:
```bash
# Berikan permission terlebih dahulu:
chmod +x start-dev.sh

# Jalankan:
./start-dev.sh

# Atau langsung via npm:
npm run dev
```

## ⚙️ Konfigurasi

Auto-reload menggunakan **nodemon** dengan konfigurasi di `nodemon.json`:

- **Watch**: Folder `src/` 
- **Extensions**: `.js`, `.json`
- **Ignore**: Tests, logs, coverage, node_modules
- **Delay**: 1000ms (1 detik setelah perubahan)
- **Verbose**: Menampilkan informasi detail saat restart

## 📝 Contoh Output

Ketika ada perubahan file:
```
[nodemon] restarting due to changes...
[nodemon] starting `node src/server.js`
🔄 [Nodemon] Server restarted due to file changes

=== DATABASE CONFIGURATION ===
DB_HOST: localhost
DB_NAME: factory_inventory
...
Server running on port 5000
```

## 🎯 Tips

1. **Manual Restart**: Ketik `rs` + Enter di terminal untuk restart manual
2. **Stop Server**: Tekan `Ctrl+C`
3. **Lihat Log**: Nodemon akan menampilkan semua log server
4. **File Changes**: Nodemon akan mendeteksi perubahan dalam 1 detik

## 🔧 Troubleshooting

**Backend tidak auto-restart?**
- Pastikan nodemon terinstall: `npm list nodemon`
- Cek konfigurasi di `nodemon.json`
- Pastikan file yang diubah ada di folder `src/`

**Port sudah digunakan?**
- Kill process: `npx kill-port 5000` (Windows/Linux/Mac)
- Atau ubah PORT di `.env`

## 📦 Docker Development

Jika menggunakan Docker:
```bash
docker-compose -f docker-compose.dev.yml up --build backend
```

Volume sudah dikonfigurasi untuk hot-reload otomatis.
