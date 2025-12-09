# 📚 Panduan Lengkap Git Push ke GitHub

## 🎯 Prerequisite
- Git sudah terinstall di Windows
- Akun GitHub sudah dibuat
- Repository GitHub sudah dibuat (atau akan dibuat baru)

---

## 📋 Langkah 1: Setup Git Configuration (First Time Only)

Buka **PowerShell** atau **CMD** di folder project (`C:\prototype\pros`):

```powershell
# Set nama user Git (akan muncul di commit history)
git config --global user.name "Nama Anda"

# Set email Git (harus sama dengan email GitHub)
git config --global user.email "email@anda.com"

# Cek konfigurasi
git config --list
```

**Contoh:**
```powershell
git config --global user.name "John Doe"
git config --global user.email "johndoe@gmail.com"
```

---

## 📋 Langkah 2: Initialize Git Repository (Jika Belum Ada)

```powershell
# Masuk ke folder project
cd C:\prototype\pros

# Initialize git (jika belum ada folder .git)
git init

# Cek status
git status
```

**Output yang diharapkan:**
```
On branch main (atau master)
Untracked files: ...
```

---

## 📋 Langkah 3: Buat Repository di GitHub

### **Cara 1: Via GitHub Website**
1. Buka https://github.com
2. Login ke akun Anda
3. Klik tombol **"+"** di kanan atas → **"New repository"**
4. Isi form:
   - **Repository name**: `pros` (atau nama lain)
   - **Description**: "Factory Inventory System" (opsional)
   - **Public** atau **Private** (pilih sesuai kebutuhan)
   - ❌ **Jangan centang** "Add README"
   - ❌ **Jangan centang** "Add .gitignore"
   - ❌ **Jangan centang** "Choose a license"
5. Klik **"Create repository"**

### **Cara 2: Via GitHub CLI (gh)**
```powershell
# Install GitHub CLI dulu: https://cli.github.com/
gh repo create pros --public --source=. --remote=origin
```

---

## 📋 Langkah 4: Connect Local Repository ke GitHub

Setelah repository dibuat, GitHub akan memberikan URL. Ada 2 jenis:

### **HTTPS URL** (Recommended untuk pemula):
```
https://github.com/username/pros.git
```

### **SSH URL** (Lebih aman, perlu setup SSH key):
```
git@github.com:username/pros.git
```

### **Tambahkan Remote Origin:**

```powershell
# Menggunakan HTTPS
git remote add origin https://github.com/username/pros.git

# ATAU menggunakan SSH (jika sudah setup SSH key)
git remote add origin git@github.com:username/pros.git

# Cek remote
git remote -v
```

**Ganti `username` dengan username GitHub Anda!**

**Output yang diharapkan:**
```
origin  https://github.com/username/pros.git (fetch)
origin  https://github.com/username/pros.git (push)
```

---

## 📋 Langkah 5: Add & Commit Files

```powershell
# Lihat file yang akan di-commit
git status

# Add semua file yang sudah diubah/dibuat
git add .

# ATAU add file tertentu saja
git add frontend/src/pages/qc/QCInspections.jsx
git add docs/QC_PHOTO_CAMERA_FEATURE.md

# Commit dengan message
git commit -m "feat: add camera feature for QC inspection defects"

# Cek status (harus "nothing to commit, working tree clean")
git status
```

**Tips Commit Message:**
- `feat:` untuk fitur baru
- `fix:` untuk bug fix
- `docs:` untuk dokumentasi
- `refactor:` untuk refactoring
- `chore:` untuk maintenance

**Contoh:**
```powershell
git commit -m "feat: add webcam capture for defect photos"
git commit -m "fix: resolve Sankey chart blur issue"
git commit -m "docs: update QC inspection documentation"
```

---

## 📋 Langkah 6: Push ke GitHub

### **Push Pertama Kali:**

```powershell
# Set branch default ke 'main' (jika saat ini 'master')
git branch -M main

# Push pertama kali dengan upstream
git push -u origin main
```

**Jika diminta login:**
- **Username**: username GitHub Anda
- **Password**: **BUKAN password akun**, tapi **Personal Access Token (PAT)**

### **Membuat Personal Access Token (PAT):**

1. Buka https://github.com/settings/tokens
2. Klik **"Generate new token"** → **"Generate new token (classic)"**
3. Isi form:
   - **Note**: "Git CLI Access"
   - **Expiration**: 90 days (atau sesuai kebutuhan)
   - **Select scopes**: Centang **"repo"** (full control)
4. Klik **"Generate token"**
5. **Copy token** yang muncul (simpan di tempat aman, tidak akan muncul lagi!)
6. Paste token sebagai password saat git push

**Format token:**
```
ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

## 📋 Langkah 7: Push Selanjutnya (Setelah Edit Code)

Setelah push pertama berhasil, untuk push selanjutnya:

```powershell
# 1. Cek file yang berubah
git status

# 2. Add file yang berubah
git add .

# 3. Commit dengan message
git commit -m "fix: update defect photo display logic"

# 4. Push (tidak perlu -u lagi)
git push

# ATAU push dengan detail
git push origin main
```

---

## 🔧 Troubleshooting

### **Problem 1: "fatal: remote origin already exists"**

**Solution:**
```powershell
# Hapus remote lama
git remote remove origin

# Tambah remote baru
git remote add origin https://github.com/username/pros.git
```

---

### **Problem 2: "Updates were rejected because the remote contains work..."**

**Solution:**
```powershell
# Pull dulu perubahan dari remote
git pull origin main --rebase

# Atau force push (HATI-HATI: akan overwrite remote)
git push -f origin main
```

---

### **Problem 3: "Authentication failed"**

**Penyebab:**
- Menggunakan password biasa (tidak supported lagi sejak 2021)
- Token expired

**Solution:**
- Gunakan **Personal Access Token (PAT)** bukan password
- Generate token baru di https://github.com/settings/tokens
- Atau gunakan **GitHub CLI** (gh)

**Install GitHub CLI:**
```powershell
winget install --id GitHub.cli
gh auth login
```

---

### **Problem 4: "SSL certificate problem"**

**Solution:**
```powershell
git config --global http.sslVerify false
```

---

### **Problem 5: File .env ikut terpush**

**Solution:**
```powershell
# Hapus dari git tracking (tapi tidak hapus file)
git rm --cached apps/factory1-backend/.env
git rm --cached apps/factory2-backend/.env

# Commit
git commit -m "chore: remove .env from tracking"

# Push
git push
```

---

## 📊 Command Cheat Sheet

```powershell
# === SETUP (First Time) ===
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"
git init
git remote add origin https://github.com/username/repo.git

# === DAILY WORKFLOW ===
git status                          # Cek status
git add .                           # Add semua file
git add file.txt                    # Add file tertentu
git commit -m "message"             # Commit
git push                            # Push ke GitHub
git pull                            # Pull dari GitHub

# === BRANCH ===
git branch                          # Lihat branch
git branch feature-name             # Buat branch baru
git checkout feature-name           # Pindah branch
git checkout -b feature-name        # Buat & pindah branch
git merge feature-name              # Merge branch

# === UNDO ===
git reset HEAD file.txt             # Unstage file
git checkout -- file.txt            # Discard changes
git reset --soft HEAD~1             # Undo commit (keep changes)
git reset --hard HEAD~1             # Undo commit (discard changes)

# === REMOTE ===
git remote -v                       # Lihat remote
git remote add origin <url>         # Tambah remote
git remote remove origin            # Hapus remote
git remote set-url origin <url>     # Ganti URL remote

# === LOG ===
git log                             # Lihat history
git log --oneline                   # History ringkas
git log --graph --all               # History dengan graph

# === STASH (Save work temporarily) ===
git stash                           # Save changes
git stash list                      # Lihat stash list
git stash pop                       # Restore latest stash
git stash clear                     # Clear all stash
```

---

## 🚀 Workflow Lengkap untuk Project Ini

### **Push Pertama Kali:**

```powershell
# 1. Masuk ke folder project
cd C:\prototype\pros

# 2. Setup Git config (jika belum)
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"

# 3. Initialize Git (jika belum)
git init

# 4. Cek gitignore
cat .gitignore

# 5. Add all files
git add .

# 6. Commit
git commit -m "feat: initial commit - factory inventory system with QC camera feature"

# 7. Connect ke GitHub (ganti 'username' dengan username Anda)
git remote add origin https://github.com/username/pros.git

# 8. Set branch ke main
git branch -M main

# 9. Push (akan diminta username & token)
git push -u origin main
```

---

### **Push Update Selanjutnya:**

```powershell
# 1. Cek status
git status

# 2. Add changes
git add .

# 3. Commit
git commit -m "fix: update defect photo display with full URL"

# 4. Push
git push
```

---

## 🔐 SSH Key Setup (Optional - Lebih Aman)

Jika ingin menggunakan SSH URL (tidak perlu input token setiap push):

### **1. Generate SSH Key:**

```powershell
# Generate key (tekan Enter untuk default location)
ssh-keygen -t ed25519 -C "your.email@example.com"

# Atau untuk older systems
ssh-keygen -t rsa -b 4096 -C "your.email@example.com"
```

**File akan tersimpan di:**
- Public key: `C:\Users\YourName\.ssh\id_ed25519.pub`
- Private key: `C:\Users\YourName\.ssh\id_ed25519`

### **2. Copy Public Key:**

```powershell
# Windows
cat C:\Users\YourName\.ssh\id_ed25519.pub | clip

# Atau buka manual dengan notepad
notepad C:\Users\YourName\.ssh\id_ed25519.pub
```

### **3. Add ke GitHub:**

1. Buka https://github.com/settings/keys
2. Klik **"New SSH key"**
3. Isi **Title**: "Windows Desktop"
4. Paste **Key** dari clipboard
5. Klik **"Add SSH key"**

### **4. Test Connection:**

```powershell
ssh -T git@github.com
```

**Output sukses:**
```
Hi username! You've successfully authenticated, but GitHub does not provide shell access.
```

### **5. Update Remote URL ke SSH:**

```powershell
# Ganti HTTPS ke SSH
git remote set-url origin git@github.com:username/pros.git

# Cek
git remote -v
```

Sekarang push tidak perlu token lagi:
```powershell
git push
```

---

## 📝 Best Practices

### ✅ **DO:**
- Commit kecil dan sering (atomic commits)
- Tulis commit message yang jelas
- Pull sebelum push (jika kolaborasi)
- Gunakan .gitignore untuk file sensitive
- Review `git status` sebelum commit
- Test code sebelum push

### ❌ **DON'T:**
- Push file .env atau credentials
- Push node_modules atau dependencies
- Push file backup atau temporary
- Commit code yang belum di-test
- Force push ke branch shared (tanpa koordinasi)
- Commit file besar (>100MB)

---

## 🎓 Git Workflow Best Practice

```
┌─────────────────────────────────────────────────────┐
│  1. PULL (update local dari remote)                │
│     git pull origin main                            │
│                                                     │
│  2. BRANCH (optional, untuk feature baru)          │
│     git checkout -b feature/camera-qc              │
│                                                     │
│  3. CODE (edit, test, edit, test...)              │
│                                                     │
│  4. STATUS (cek perubahan)                         │
│     git status                                      │
│                                                     │
│  5. ADD (stage changes)                            │
│     git add .                                       │
│                                                     │
│  6. COMMIT (save snapshot)                         │
│     git commit -m "feat: add camera feature"       │
│                                                     │
│  7. PUSH (upload ke GitHub)                        │
│     git push origin feature/camera-qc              │
│                                                     │
│  8. PULL REQUEST (jika pakai branch)              │
│     Buat PR di GitHub website                      │
│                                                     │
│  9. MERGE (gabungkan ke main)                      │
│     Merge PR di GitHub                             │
│                                                     │
│  10. PULL MAIN (update local main)                 │
│      git checkout main                             │
│      git pull origin main                          │
└─────────────────────────────────────────────────────┘
```

---

## 🌐 Alternative: GitHub Desktop (GUI)

Jika tidak suka command line:

1. Download **GitHub Desktop**: https://desktop.github.com/
2. Install & login
3. Klik **"Add"** → **"Add existing repository"**
4. Pilih folder `C:\prototype\pros`
5. Commit & push dengan UI yang user-friendly

---

## 📚 Resources

- **Git Official Docs**: https://git-scm.com/doc
- **GitHub Docs**: https://docs.github.com/
- **Git Cheat Sheet**: https://education.github.com/git-cheat-sheet-education.pdf
- **Learn Git Branching**: https://learngitbranching.js.org/
- **GitHub CLI**: https://cli.github.com/

---

## ✅ Ready to Push!

Jika .gitignore sudah OK, jalankan:

```powershell
cd C:\prototype\pros
git add .
git commit -m "feat: factory inventory system with QC camera feature"
git remote add origin https://github.com/USERNAME/pros.git
git branch -M main
git push -u origin main
```

**Ganti `USERNAME` dengan username GitHub Anda!**

**Good Luck! 🚀**
