# 🚨 CRITICAL: Railway Environment Variables Configuration

## ❌ ISSUE FOUND

The production deployment on Railway is using the WRONG API endpoint:
```
Current (WRONG): http://localhost:8000/api/v1
Correct: http://api.editur.ai
```

## ✅ REQUIRED RAILWAY ENVIRONMENT VARIABLES

You MUST set these in Railway Dashboard → Your Project → Variables:

### 1. NEXT_PUBLIC_API_ENDPOINT
```
Value: http://api.editur.ai
```
**IMPORTANT:** 
- NO trailing slash
- NO `/api/v1` suffix
- Must be `http://api.editur.ai` (not localhost)

### 2. EXTERNAL_API_BASE_URL
```
Value: http://api.editur.ai
```
**IMPORTANT:**
- NO trailing slash
- NO `/api/v1` suffix  
- Must be `http://api.editur.ai` (not localhost)

### 3. Other Required Variables (Already Set)
```
DATABASE_URL=postgresql://...
NEXTAUTH_URL=https://your-railway-domain.railway.app
NEXTAUTH_SECRET=your-secret-here
```

---

## 🔧 How to Fix on Railway

### Step 1: Go to Railway Dashboard
1. Open https://railway.app
2. Select your **Editur-AI** project
3. Click on your **frontend service**

### Step 2: Update Environment Variables
1. Click on **"Variables"** tab
2. Find or add **`NEXT_PUBLIC_API_ENDPOINT`**
3. Set value to: `http://api.editur.ai`
4. Find or add **`EXTERNAL_API_BASE_URL`**  
5. Set value to: `http://api.editur.ai`

### Step 3: Remove Old Variables (if present)
Delete these if they exist:
- Any variable with value containing `localhost:8000/api/v1`
- Any variable with `/api/v1` suffix

### Step 4: Redeploy
1. Click **"Deploy"** or trigger a new deployment
2. Wait for deployment to complete (2-5 minutes)
3. Check logs for successful startup

---

## 🧪 Verify the Fix

### Test 1: Check Production Logs
After deployment, check Railway logs for:
```
✅ Should see: Using External API Base URL: http://api.editur.ai
❌ Should NOT see: http://localhost:8000/api/v1
```

### Test 2: Test Upload
1. Go to your production URL
2. Try uploading a video
3. Check browser console - should see:
```
POST http://api.editur.ai/api/upload-video
```
**NOT:**
```
POST http://localhost:8000/api/v1/api/upload-video  ❌ WRONG
```

### Test 3: Check API Connectivity
On production site, open console and run:
```javascript
fetch('/api/external/test').then(r => r.json()).then(console.log)
```

Should show:
```json
{
  "success": true,
  "externalApiBaseUrl": "http://api.editur.ai",
  "testUrl": "http://api.editur.ai/health"
}
```

---

## ❓ Why This Happened

**Root Cause:** Railway had old environment variables cached or misconfigured.

The error shows:
```
POST http://localhost:8000/api/v1/api/upload-video
                           ^^^^^^^^ This shouldn't be here!
```

This means Railway was using: `NEXT_PUBLIC_API_ENDPOINT="http://localhost:8000/api/v1"`

Then the code adds `/api/upload-video`, resulting in:
```
http://localhost:8000/api/v1/api/upload-video  ❌ DUPLICATE /api
```

**Correct flow:**
1. Environment: `NEXT_PUBLIC_API_ENDPOINT="http://api.editur.ai"`
2. Code adds: `/api/upload-video`
3. Final URL: `http://api.editur.ai/api/upload-video` ✅

---

## 📋 Checklist

Before considering this fixed, verify:

- [ ] `NEXT_PUBLIC_API_ENDPOINT` = `http://api.editur.ai` (no /api/v1)
- [ ] `EXTERNAL_API_BASE_URL` = `http://api.editur.ai` (no /api/v1)
- [ ] No environment variables contain `localhost:8000`
- [ ] Railway deployment completed successfully
- [ ] Production logs show correct API URL
- [ ] Video upload works on production
- [ ] Browser console shows `http://api.editur.ai/api/upload-video`

---

## 🚀 Expected Behavior After Fix

### On Production (Railway):
```
✅ API endpoint: http://api.editur.ai
✅ Upload URL: http://api.editur.ai/api/upload-video
✅ Status URL: http://api.editur.ai/api/status/{id}
✅ Clips URL: http://api.editur.ai/api/download/clips/{id}/{file}
```

### On Localhost:
```
⚠️  API endpoint: http://localhost:8000 (backend not running locally)
```

**Note:** Localhost won't work unless you run the backend locally. For now, use production only.

---

## 🔥 Quick Fix Commands

If you have Railway CLI installed:

```bash
# Set the correct environment variables
railway variables set NEXT_PUBLIC_API_ENDPOINT=http://api.editur.ai
railway variables set EXTERNAL_API_BASE_URL=http://api.editur.ai

# Trigger redeploy
railway up
```

---

## 📞 Support

If still not working after setting environment variables:
1. Check Railway deployment logs
2. Look for environment variable values in logs
3. Ensure no .env files are committed to git
4. Try a fresh deployment (delete and redeploy)

---

## ✅ Summary

**Problem:** Railway using wrong API endpoint with `/api/v1` causing duplicate path
**Solution:** Set correct environment variables without `/api/v1` suffix
**Action Required:** Update Railway environment variables NOW
