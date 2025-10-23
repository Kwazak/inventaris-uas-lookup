# Railway Deployment Guide - Factory Inventory System

## 🚀 Deployment Architecture

Railway akan deploy 3 services:
1. **Backend API** (Node.js/Express)
2. **Frontend** (React/Static Build)
3. **MySQL Database** (Railway MySQL Plugin)

---

## 📋 Prerequisites

1. ✅ Railway account (https://railway.app)
2. ✅ GitHub repository
3. ✅ Railway CLI (optional): `npm i -g @railway/cli`

---

## 🔧 Step 1: Prepare Backend

### 1.1. Update Backend Environment Variables
Railway akan inject environment variables otomatis untuk MySQL.

File: `backend/src/config/database.js` sudah support `MYSQL_URL` dari Railway.

### 1.2. Backend Environment Variables di Railway:
```
NODE_ENV=production
PORT=3001
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=24h

# Railway akan auto-inject MySQL variables:
# MYSQLHOST
# MYSQLPORT
# MYSQLDATABASE
# MYSQLUSER
# MYSQLPASSWORD
# MYSQL_URL (connection string)
```

### 1.3. Build Command (Railway auto-detect):
```
npm install
```

### 1.4. Start Command:
```
npm start
```

---

## 🎨 Step 2: Prepare Frontend

### 2.1. Update Frontend Environment Variables

Buat file: `frontend/.env.production`
```
REACT_APP_API_URL=https://your-backend-service.railway.app
```

### 2.2. Frontend Environment Variables di Railway:
```
NODE_ENV=production
REACT_APP_API_URL=https://your-backend-service.railway.app
```

### 2.3. Build Command:
```
npm install && npm run build
```

### 2.4. Start Command:
Railway akan serve static files dari `build/` folder otomatis.

Atau bisa tambahkan `serve` package:
```json
// frontend/package.json
"scripts": {
  "start": "react-scripts start",
  "build": "react-scripts build",
  "serve": "serve -s build -l $PORT"
}
```

Tambahkan dependency:
```bash
npm install --save serve
```

Lalu start command: `npm run serve`

---

## 🗄️ Step 3: Setup Database

### 3.1. Add MySQL Plugin
1. Di Railway dashboard, klik **"New"** → **"Database"** → **"Add MySQL"**
2. Railway akan auto-generate:
   - MYSQLHOST
   - MYSQLPORT
   - MYSQLDATABASE
   - MYSQLUSER
   - MYSQLPASSWORD
   - MYSQL_URL

### 3.2. Run Migrations
Setelah MySQL ready, koneksi via Railway CLI atau dashboard:

```bash
# Via Railway CLI
railway run npm run db:migrate
railway run npm run db:seed
```

Atau bisa tambahkan script di `package.json`:
```json
"scripts": {
  "start": "node src/server.js",
  "railway:migrate": "sequelize-cli db:migrate && sequelize-cli db:seed:all && node src/server.js"
}
```

Lalu di Railway, ubah start command ke: `npm run railway:migrate`

---

## 📦 Step 4: Deploy to Railway

### Method 1: Via Railway Dashboard (Recommended)

#### Deploy Backend:
1. Login ke Railway: https://railway.app
2. Click **"New Project"** → **"Deploy from GitHub repo"**
3. Select your repository
4. Railway auto-detects `backend/` folder
5. Set **Root Directory**: `backend`
6. Set environment variables (lihat Step 1.2)
7. Click **"Deploy"**

#### Deploy Frontend:
1. Same project, click **"New Service"** → **"GitHub repo"**
2. Select same repository
3. Set **Root Directory**: `frontend`
4. Set environment variables (lihat Step 2.2)
   - **IMPORTANT**: Set `REACT_APP_API_URL` ke backend URL
5. Click **"Deploy"**

#### Add MySQL:
1. Click **"New"** → **"Database"** → **"Add MySQL"**
2. Railway auto-connects to backend service

### Method 2: Via Railway CLI

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Init project
railway init

# Deploy backend
cd backend
railway up

# Deploy frontend
cd ../frontend
railway up

# Add MySQL
railway add mysql
```

---

## 🔗 Step 5: Connect Services

### 5.1. Backend → MySQL
Railway auto-inject MySQL variables. Backend sudah support via `database.js`.

### 5.2. Frontend → Backend
Update environment variable di Railway:
```
REACT_APP_API_URL=https://factory-inventory-backend-production.up.railway.app
```

Replace dengan actual backend URL dari Railway.

### 5.3. CORS Configuration
Update `backend/src/app.js`:
```javascript
const allowedOrigins = [
  'http://localhost:3000',
  'https://your-frontend-domain.railway.app', // Add Railway frontend URL
];
```

---

## ⚙️ Step 6: Post-Deployment

### 6.1. Run Migrations
```bash
railway run npm run db:migrate
railway run npm run db:seed
```

### 6.2. Check Logs
```bash
railway logs
```

Atau via Railway Dashboard → **Deployments** → **View Logs**

### 6.3. Custom Domain (Optional)
1. Railway dashboard → **Settings** → **Domains**
2. Add custom domain
3. Update DNS records

---

## 🔒 Step 7: Security Checklist

✅ Set strong `JWT_SECRET`
✅ Enable CORS only for your domains
✅ Use HTTPS (Railway auto-provides)
✅ Set `NODE_ENV=production`
✅ Don't commit `.env` files
✅ Use Railway's environment variables
✅ Enable Railway's built-in SSL

---

## 📊 Step 8: Monitoring

Railway provides:
- ✅ Automatic deployments (on git push)
- ✅ Metrics & logs
- ✅ Resource usage monitoring
- ✅ Automatic SSL certificates
- ✅ Custom domains
- ✅ Rollback capabilities

---

## 🐛 Troubleshooting

### Issue 1: Backend can't connect to MySQL
**Solution**: Check environment variables in Railway dashboard.

### Issue 2: Frontend can't reach Backend
**Solution**: Update `REACT_APP_API_URL` with correct backend URL.

### Issue 3: Migrations not running
**Solution**: 
```bash
railway run npm run db:migrate
railway run npm run db:seed
```

### Issue 4: Build failed
**Solution**: Check Node version in `package.json`:
```json
"engines": {
  "node": ">=18.0.0",
  "npm": ">=9.0.0"
}
```

### Issue 5: Port conflict
**Solution**: Railway auto-assigns PORT. Ensure code uses:
```javascript
const PORT = process.env.PORT || 3001;
```

---

## 💰 Pricing

Railway offers:
- **Free Tier**: $5 credit/month (enough for small apps)
- **Pro Plan**: $20/month (unlimited usage)

Estimate for this app:
- Backend: ~$5-10/month
- Frontend: ~$5/month
- MySQL: ~$5-10/month
**Total**: ~$15-25/month on Pro plan

---

## 📝 Environment Variables Summary

### Backend (.env):
```env
NODE_ENV=production
PORT=3001
JWT_SECRET=change-this-super-secret-key-in-production-environment
JWT_EXPIRES_IN=24h
# MySQL auto-injected by Railway
```

### Frontend (.env.production):
```env
REACT_APP_API_URL=https://your-backend-url.railway.app
```

---

## 🎯 Quick Deploy Checklist

- [ ] Create Railway account
- [ ] Push code to GitHub
- [ ] Create new Railway project
- [ ] Deploy backend (set root: `backend`)
- [ ] Deploy frontend (set root: `frontend`)
- [ ] Add MySQL database
- [ ] Set environment variables
- [ ] Run migrations
- [ ] Update CORS settings
- [ ] Test all endpoints
- [ ] Set up custom domain (optional)

---

## 🔗 Helpful Links

- Railway Docs: https://docs.railway.app
- Railway CLI: https://docs.railway.app/develop/cli
- Railway Templates: https://railway.app/templates
- Support: https://help.railway.app

---

## 📞 Support

Jika ada masalah:
1. Check Railway logs
2. Check environment variables
3. Check database connection
4. Check CORS settings
5. Contact Railway support

---

**Good luck with deployment! 🚀**
