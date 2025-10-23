# 🚀 Railway Quick Deploy Guide

## Quick Steps (5 minutes)

### 1️⃣ Prepare Repository
```bash
# Push your code to GitHub
git add .
git commit -m "Prepare for Railway deployment"
git push origin main
```

### 2️⃣ Deploy Backend

1. Go to https://railway.app
2. Click **"New Project"**
3. Select **"Deploy from GitHub repo"**
4. Choose your repository
5. **Root Directory**: `backend`
6. Add environment variables:
   ```
   NODE_ENV=production
   JWT_SECRET=your-super-secret-key-min-32-characters-long
   JWT_EXPIRES_IN=24h
   ```
7. Click **"Deploy"**
8. Wait for deployment (~2-3 min)
9. Copy backend URL (e.g., `https://backend-xxx.railway.app`)

### 3️⃣ Add MySQL Database

1. In same project, click **"New"** → **"Database"** → **"Add MySQL"**
2. Railway auto-connects to backend
3. Wait for database ready (~1 min)

### 4️⃣ Run Migrations

Option A - Automatic (via start script):
```bash
# Already configured in package.json
# Migrations run automatically on start
```

Option B - Manual (via Railway CLI):
```bash
railway login
railway link
railway run npm run db:migrate
railway run npm run db:seed
```

### 5️⃣ Deploy Frontend

1. In same project, click **"New Service"** → **"GitHub repo"**
2. Choose same repository
3. **Root Directory**: `frontend`
4. Add environment variable:
   ```
   REACT_APP_API_URL=https://your-backend-url.railway.app
   ```
   (Replace with actual backend URL from step 2)
5. Click **"Deploy"**
6. Wait for build (~3-5 min)

### 6️⃣ Update CORS

Update `backend/src/app.js`:
```javascript
const allowedOrigins = [
  'http://localhost:3000',
  'https://your-frontend-url.railway.app', // Add this
];
```

Commit and push:
```bash
git add backend/src/app.js
git commit -m "Update CORS for Railway"
git push
```

Railway will auto-redeploy.

### 7️⃣ Test!

Open frontend URL in browser and test login:
- Username: `admin`
- Password: `admin123`

---

## 🎯 Deployment URLs

After deployment, you'll have:
- **Backend**: `https://backend-xxx.railway.app`
- **Frontend**: `https://frontend-xxx.railway.app`
- **MySQL**: Internal (auto-connected)

---

## ✅ Checklist

- [ ] Code pushed to GitHub
- [ ] Backend deployed (Root: `backend`)
- [ ] MySQL database added
- [ ] Migrations run successfully
- [ ] Frontend deployed (Root: `frontend`)
- [ ] Environment variables set
- [ ] CORS updated
- [ ] Application tested

---

## 🐛 Troubleshooting

### Backend won't start
- Check logs: Railway Dashboard → Deployments → View Logs
- Verify MySQL connection variables
- Check JWT_SECRET is set

### Frontend can't reach backend
- Verify `REACT_APP_API_URL` is correct
- Check CORS settings in backend
- Check network tab in browser DevTools

### Database errors
- Run migrations manually: `railway run npm run db:migrate`
- Check MySQL is running
- Verify connection variables

### Build failed
- Check Node version (need >=18.0.0)
- Clear cache: Railway Dashboard → Settings → Clear Build Cache
- Check build logs for specific errors

---

## 💰 Cost Estimate

Free Tier ($5 credit/month):
- Small app might fit in free tier
- Monitor usage in Railway dashboard

Pro Plan ($20/month):
- Backend: ~$5-10/month
- Frontend: ~$5/month  
- MySQL: ~$5-10/month
- **Total**: ~$15-25/month

---

## 🔗 Resources

- Railway Docs: https://docs.railway.app
- Railway Status: https://status.railway.app
- Support: https://help.railway.app

---

**Ready to deploy? Let's go! 🚀**
