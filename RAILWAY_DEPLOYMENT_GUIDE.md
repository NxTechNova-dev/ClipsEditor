# Railway Deployment Guide - Editur AI

## 🚀 Complete Deployment Steps

### Prerequisites
- Railway account connected to your GitHub repository
- PostgreSQL database provisioned in Railway
- All environment variables configured

---

## 📋 Environment Variables Required

Set these in Railway Dashboard → Project → Variables:

### Critical Variables
```bash
# Database
DATABASE_URL=postgresql://user:password@host:port/database

# Authentication
NEXTAUTH_URL=https://your-app.up.railway.app
NEXTAUTH_SECRET=your-super-secret-key-min-32-chars

# API Endpoints (IMPORTANT: Use HTTPS)
NEXT_PUBLIC_API_ENDPOINT=https://api.editur.ai
EXTERNAL_API_BASE_URL=https://api.editur.ai
```

### Optional Variables
```bash
# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Stripe Payments
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

---

## 🔧 Deployment Configuration

### 1. railway.json
This file configures the Railway build and deployment process:
- ✅ Installed in project root
- ✅ Configures build command with detailed logging
- ✅ Sets start command to `npm run start:safe`
- ✅ Configures health check at `/api/ping`
- ✅ Sets 120s health check timeout
- ✅ Configures restart policy

### 2. nixpacks.toml
This file configures the Nixpacks build system:
- ✅ Installs Node.js 20 and ffmpeg
- ✅ Adds comprehensive logging for each build phase
- ✅ Generates Prisma client during build
- ✅ Builds Next.js application

### 3. Package Scripts
Key npm scripts for Railway:
- `npm run build` - Builds the application (called by Railway)
- `npm run postinstall` - Generates Prisma client after install
- `npm run start:safe` - Safe startup with database setup
- `npm run ensure-admin` - Creates default admin user

---

## 📊 Build Process Flow

```
┌─────────────────────────────────────────┐
│ 1. RAILWAY RECEIVES PUSH               │
└─────────────┬───────────────────────────┘
              │
              v
┌─────────────────────────────────────────┐
│ 2. NIXPACKS SETUP PHASE                │
│    - Install Node.js 20                 │
│    - Install ffmpeg-full                │
│    - Install OpenSSL                    │
└─────────────┬───────────────────────────┘
              │
              v
┌─────────────────────────────────────────┐
│ 3. NIXPACKS INSTALL PHASE              │
│    - Create directories                 │
│    - Setup ffmpeg symlinks              │
│    - Run: npm install --verbose         │
│    - Trigger: npm run postinstall       │
│      → Generates Prisma client          │
└─────────────┬───────────────────────────┘
              │
              v
┌─────────────────────────────────────────┐
│ 4. NIXPACKS BUILD PHASE                │
│    - Verify database connection         │
│    - Run: npx prisma generate           │
│    - Run: npm run build                 │
│      → Next.js production build         │
└─────────────┬───────────────────────────┘
              │
              v
┌─────────────────────────────────────────┐
│ 5. DEPLOYMENT START                     │
│    - Run: npm run start:safe            │
│      → npx prisma db push              │
│      → npm run ensure-admin             │
│      → npm start (Next.js server)       │
└─────────────┬───────────────────────────┘
              │
              v
┌─────────────────────────────────────────┐
│ 6. HEALTH CHECK                         │
│    - Railway pings /api/ping            │
│    - Waits up to 120s for response      │
└─────────────┬───────────────────────────┘
              │
              v
┌─────────────────────────────────────────┐
│ 7. DEPLOYMENT COMPLETE ✅               │
│    - App is live and healthy            │
└─────────────────────────────────────────┘
```

---

## 🔍 Debugging Deployment Issues

### Check Build Logs
1. Go to Railway Dashboard
2. Click on your service
3. Go to "Deployments" tab
4. Click on the latest deployment
5. View "Build Logs" and "Deploy Logs"

### Key Log Markers to Look For

#### ✅ Successful Install Phase
```
==> [RAILWAY] Phase 1: Install - Starting at [timestamp]
==> [RAILWAY] Node version: v20.x.x
==> [RAILWAY] NPM version: 10.x.x
==> [RAILWAY] Installing npm dependencies...
==> [RAILWAY] NPM install completed with exit code: 0
==> [RAILWAY] Install phase completed
```

#### ✅ Successful Build Phase
```
==> [RAILWAY] Phase 2: Build - Starting at [timestamp]
==> [RAILWAY] Generating Prisma client...
==> [RAILWAY] Prisma generate completed with exit code: 0
==> [RAILWAY] Building Next.js application...
==> [RAILWAY] Build completed with exit code: 0
```

#### ✅ Successful Startup
```
==> [START] Running safe start with DB setup...
==> [INFO] Checking environment variables...
==> [SUCCESS] DATABASE_URL is configured
==> [INFO] Starting database setup...
==> [SUCCESS] Database connection successful
==> [SUCCESS] Prisma client generated successfully
==> [SUCCESS] Schema push successful
==> [ADMIN] Admin user already exists
==> [SUCCESS] All checks passed! Starting Next.js application...
```

### Common Issues and Solutions

#### Issue 1: Prisma Client Not Generated
**Symptoms:**
```
Error: @prisma/client did not initialize yet
```

**Solution:**
1. Check that `postinstall` script runs: `"postinstall": "prisma generate"`
2. Verify `prisma/schema.prisma` exists
3. Check build logs for Prisma generation errors
4. Redeploy after confirming scripts

#### Issue 2: Database Connection Failed
**Symptoms:**
```
Error: Can't reach database server
Connection timed out
```

**Solution:**
1. Verify `DATABASE_URL` is set correctly in Railway variables
2. Check database service is running
3. Ensure database and app are in same Railway project
4. Check database connection limit not exceeded

#### Issue 3: Build Timeout
**Symptoms:**
```
Build exceeded time limit
```

**Solution:**
1. Check for slow npm install (use `--verbose` to see what's slow)
2. Remove unnecessary dependencies
3. Verify Railway plan has sufficient resources
4. Check for network issues downloading packages

#### Issue 4: Health Check Failed
**Symptoms:**
```
Health check timeout
Service not responding
```

**Solution:**
1. Verify `/api/ping` endpoint exists and works
2. Increase `healthcheckTimeout` in railway.json (current: 120s)
3. Check app actually starts (look for Next.js startup logs)
4. Verify PORT environment variable is used

#### Issue 5: Environment Variables Not Set
**Symptoms:**
```
NEXTAUTH_URL is not set
DATABASE_URL is not set
```

**Solution:**
1. Go to Railway → Variables tab
2. Add all required variables
3. Redeploy after adding variables
4. Check variable names match exactly (case-sensitive)

---

## 🛠️ Validation Tools

### Pre-Deployment Validation
Run this before pushing to Railway:

```bash
cd /path/to/Editur
chmod +x scripts/validate-railway-deployment.sh
./scripts/validate-railway-deployment.sh
```

This checks:
- ✅ All required files exist
- ✅ All scripts are present
- ✅ Configuration files are valid
- ✅ Dependencies are installed
- ✅ Critical packages present

### Debug Startup (If Issues Persist)
Temporarily modify `railway.json` to use debug startup:

```json
{
  "deploy": {
    "startCommand": "./scripts/debug-railway-start.sh npm run start:safe"
  }
}
```

This provides detailed system information in deployment logs.

---

## 📝 Deployment Checklist

Before deploying, ensure:

- [ ] All environment variables are set in Railway
- [ ] `DATABASE_URL` points to Railway PostgreSQL
- [ ] `NEXTAUTH_URL` matches your Railway domain
- [ ] `NEXTAUTH_SECRET` is at least 32 characters
- [ ] API endpoints use HTTPS (not HTTP)
- [ ] `railway.json` exists in project root
- [ ] `nixpacks.toml` exists in project root
- [ ] All scripts in `scripts/` are executable
- [ ] Prisma schema is up to date
- [ ] Build succeeds locally (`npm run build`)
- [ ] Validation script passes

---

## 🎯 Expected Deployment Timeline

| Phase | Duration | What's Happening |
|-------|----------|------------------|
| Build - Setup | 30-60s | Installing Node.js, ffmpeg |
| Build - Install | 2-4min | Installing npm dependencies |
| Build - Prisma | 20-40s | Generating Prisma client |
| Build - Next.js | 1-3min | Building production bundle |
| Deploy - Start | 30-60s | Database setup, starting server |
| Health Check | 10-30s | Verifying app is healthy |
| **Total** | **5-9min** | Complete deployment |

---

## 🆘 Getting Help

If deployment still fails after following this guide:

1. **Check Build Logs**: Look for red error messages
2. **Check Deploy Logs**: Look for startup errors
3. **Search Logs for**:
   - `[ERROR]` markers
   - `exit code: 1` (failed commands)
   - `ECONNREFUSED` (connection errors)
   - `timeout` (timing issues)

4. **Common Log Sections**:
   - `==> [RAILWAY]` - Build phase logs
   - `==> [START]` - Startup logs
   - `==> [INFO]` - Informational messages
   - `==> [SUCCESS]` - Successful operations
   - `==> [ADMIN]` - Admin user setup

---

## ✅ Successful Deployment Indicators

When deployment succeeds, you should see:

1. **Build Logs End With**:
   ```
   ==> [RAILWAY] Build phase completed at [timestamp]
   Build completed successfully
   ```

2. **Deploy Logs Show**:
   ```
   ==> [SUCCESS] All checks passed! Starting Next.js application...
   ready - started server on 0.0.0.0:3000
   ```

3. **Railway Dashboard Shows**:
   - Status: Active (green)
   - Health: Healthy
   - Domain: Accessible

4. **Accessing the App**:
   - Visit your Railway domain
   - Login with admin@admin.com / 123456789
   - No 500 errors
   - Database queries work

---

## 🔄 Redeployment

To redeploy after fixes:

1. **Commit and Push**:
   ```bash
   git add .
   git commit -m "Fix: [description]"
   git push origin main
   ```

2. **Manual Redeploy** (if needed):
   - Railway Dashboard → Deployments
   - Click "Deploy" or "Redeploy"

3. **Force Clean Deploy**:
   - Railway Dashboard → Settings
   - "Restart Deployment"
   - This clears cache and rebuilds from scratch

---

## 📞 Support Contacts

For production issues contact the development team with:
- Deployment ID (from Railway)
- Build logs (copy full output)
- Deploy logs (copy full output)
- Environment variables (names only, not values)
- Timestamp of failed deployment
