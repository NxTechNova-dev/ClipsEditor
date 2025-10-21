# 🚀 Railway Deployment - Quick Start Checklist

## Pre-Deployment Checklist (5 minutes)

### ✅ Step 1: Validate Local Setup
```bash
cd /path/to/Editur
./scripts/validate-railway-deployment.sh
```
**Expected**: All checks pass with ✓ marks

---

### ✅ Step 2: Verify Configuration Files

**Check these files exist:**
- [ ] `railway.json` ✓
- [ ] `nixpacks.toml` ✓
- [ ] `package.json` ✓
- [ ] `prisma/schema.prisma` ✓
- [ ] `scripts/start-production.sh` ✓
- [ ] `scripts/ensure-admin.js` ✓
- [ ] `app/api/ping/route.ts` ✓

**Verify script permissions:**
```bash
chmod +x scripts/*.sh
```

---

### ✅ Step 3: Environment Variables Setup

**Go to Railway Dashboard → Your Service → Variables**

**Set these (REQUIRED):**
```
DATABASE_URL=postgresql://[Railway PostgreSQL URL]
NEXTAUTH_URL=https://[your-domain].up.railway.app
NEXTAUTH_SECRET=[Generate: openssl rand -base64 32]
NEXT_PUBLIC_API_ENDPOINT=https://api.editur.ai
EXTERNAL_API_BASE_URL=https://api.editur.ai
```

**Optional (if using):**
```
GOOGLE_CLIENT_ID=[Your Google OAuth Client ID]
GOOGLE_CLIENT_SECRET=[Your Google OAuth Secret]
STRIPE_PUBLISHABLE_KEY=[Stripe Publishable Key]
STRIPE_SECRET_KEY=[Stripe Secret Key]
STRIPE_WEBHOOK_SECRET=[Stripe Webhook Secret]
```

---

### ✅ Step 4: Commit and Push

```bash
# Ensure all changes are committed
git add .
git commit -m "Deploy: Railway deployment with comprehensive logging"
git push origin main
```

---

### ✅ Step 5: Monitor Deployment

**Watch Build Progress:**
1. Go to Railway Dashboard
2. Click on your service
3. Go to "Deployments" tab
4. Click on the latest deployment
5. Watch "Build Logs" in real-time

**Key phases to watch for:**

**Phase 1: Install (2-4 min)**
```
==> [RAILWAY] Phase 1: Install - Starting
==> [RAILWAY] Installing npm dependencies...
==> [RAILWAY] Install phase completed
```

**Phase 2: Build (1-3 min)**
```
==> [RAILWAY] Phase 2: Build - Starting
==> [RAILWAY] Generating Prisma client...
==> [RAILWAY] Building Next.js application...
==> [RAILWAY] Build completed
```

**Phase 3: Deploy (30-60 sec)**
```
==> [START] Running safe start with DB setup...
==> [SUCCESS] All checks passed!
ready - started server on 0.0.0.0:3000
```

**Phase 4: Health Check (10-30 sec)**
```
Health check passed
Deployment successful
```

---

## 🎯 Success Criteria

Your deployment is successful when:

- [x] Build logs show all phases completed with exit code: 0
- [x] Deploy logs show "All checks passed!"
- [x] Railway status shows "Active" (green dot)
- [x] Health check shows "Healthy"
- [x] You can access your domain
- [x] Login page loads without errors
- [x] Can log in with admin@admin.com / 123456789

---

## ❌ If Deployment Fails

### Quick Diagnosis

**1. Check Build Logs First**
Look for:
```
exit code: 1    ← Failed step
npm ERR!        ← Installation error
Error:          ← General error
```

**2. Common Quick Fixes**

**Problem: NPM Install Failed**
```bash
# Solution: Clear cache and redeploy
# Railway Dashboard → Settings → "Clear Cache and Redeploy"
```

**Problem: Prisma Generate Failed**
```bash
# Check DATABASE_URL is set in Railway variables
# Verify prisma/schema.prisma exists in repo
```

**Problem: Build Timeout**
```bash
# Check Railway plan limits
# Optimize build (see RAILWAY_INSTALLATION_TROUBLESHOOTING.md)
```

**Problem: Health Check Failed**
```bash
# Verify /api/ping exists
# Check app actually starts (look for "ready - started server")
# Increase healthcheckTimeout in railway.json
```

**3. View Detailed Troubleshooting**
See: `RAILWAY_INSTALLATION_TROUBLESHOOTING.md`

---

## 🔧 Useful Commands

### Local Testing Before Deploy
```bash
# Test build locally
npm run build

# Test Prisma
npx prisma validate
npx prisma generate

# Run validation
./scripts/validate-railway-deployment.sh
```

### After Successful Deploy
```bash
# Test health endpoint
curl https://your-app.up.railway.app/api/ping

# Test admin login
# Visit: https://your-app.up.railway.app
# Login: admin@admin.com / 123456789
```

### View Logs
```bash
# Install Railway CLI (optional)
npm i -g @railway/cli

# Login
railway login

# Link project
railway link

# View logs
railway logs
```

---

## 📊 Expected Timeline

| Action | Duration | Status Check |
|--------|----------|--------------|
| Push to GitHub | 10s | Git push successful |
| Railway detects push | 30s | Deployment starts |
| Install dependencies | 2-4min | npm install complete |
| Generate Prisma | 30s | Prisma client ready |
| Build Next.js | 1-3min | Build successful |
| Deploy & start | 1min | Server started |
| Health check | 30s | App healthy |
| **Total** | **5-9min** | **Live!** ✅ |

---

## 🎉 Post-Deployment

### Test Your Deployment

**1. Access Application**
- Visit: `https://[your-domain].up.railway.app`
- Expected: Login page loads

**2. Test Admin Login**
- Email: `admin@admin.com`
- Password: `123456789`
- Expected: Dashboard loads

**3. Test Database**
- Try creating a test user
- Upload a small video (if applicable)
- Check data persists after refresh

**4. Test API Endpoints**
```bash
# Health check
curl https://your-app.up.railway.app/api/ping

# Expected response:
{
  "ok": true,
  "status": "healthy",
  "timestamp": 1234567890
}
```

---

## 📝 Notes

- First deployment takes 5-9 minutes (subsequent deploys are faster)
- Railway automatically redeploys on every push to main
- Database data persists across deployments
- Static files are rebuilt on each deploy
- Environment variables don't redeploy automatically (restart required)

---

## 🔗 Related Documentation

- **Full Deployment Guide**: `RAILWAY_DEPLOYMENT_GUIDE.md`
- **Installation Troubleshooting**: `RAILWAY_INSTALLATION_TROUBLESHOOTING.md`
- **Configuration Issues**: `RAILWAY_FIX_REQUIRED.md`

---

## ✅ Final Checklist

Before marking deployment as complete:

- [ ] Application is accessible via Railway URL
- [ ] Health check passes (green status)
- [ ] Admin login works
- [ ] Database queries work (try creating user)
- [ ] No console errors in browser
- [ ] API endpoints respond
- [ ] Environment variables are set correctly
- [ ] Custom domain configured (if applicable)
- [ ] SSL certificate active (HTTPS works)
- [ ] Monitoring/logging enabled

---

## 🆘 Need Help?

If you're stuck:

1. ✅ Check `RAILWAY_DEPLOYMENT_GUIDE.md` - Comprehensive guide
2. ✅ Check `RAILWAY_INSTALLATION_TROUBLESHOOTING.md` - Installation issues
3. ✅ Run `./scripts/validate-railway-deployment.sh` - Pre-flight check
4. ✅ View Railway logs - Build and Deploy tabs
5. ✅ Check Railway status page - Platform issues
6. ✅ Contact support - With deployment ID and logs

---

**Last Updated**: October 21, 2025
**Version**: 1.0.0
**Status**: Production Ready ✅
