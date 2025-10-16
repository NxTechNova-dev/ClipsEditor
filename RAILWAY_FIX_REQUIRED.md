# 🚨 CRITICAL: Railway Environment Variables Configuration

## ❌ ISSUE FOUND

The production deployment on Railway has a **Mixed Content** security error:
```
Current (WRONG): http://api.editur.ai (HTTP)
Correct: https://api.editur.ai (HTTPS)
```

**Problem:** Production site uses HTTPS (`https://www.editur.ai`) but API endpoint is HTTP, causing browsers to block the requests for security reasons.

**Error:** `Mixed Content: The page at 'https://www.editur.ai/dashboard/home' was loaded over HTTPS, but requested an insecure resource 'http://api.editur.ai/api/upload-video'. This request has been blocked.`

## ✅ REQUIRED RAILWAY ENVIRONMENT VARIABLES

You MUST set these in Railway Dashboard → Your Project → Variables:

### 1. NEXT_PUBLIC_API_ENDPOINT
```
Value: https://api.editur.ai
```
**IMPORTANT:** 
- ✅ Use HTTPS (not HTTP)
- ❌ NO trailing slash
- ❌ NO `/api/v1` suffix

### 2. EXTERNAL_API_BASE_URL
```
Value: https://api.editur.ai
```
**IMPORTANT:**
- ✅ Use HTTPS (not HTTP)
- ❌ NO trailing slash
- ❌ NO `/api/v1` suffix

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
3. Set value to: `https://api.editur.ai` (HTTPS not HTTP)
4. Find or add **`EXTERNAL_API_BASE_URL`**  
5. Set value to: `https://api.editur.ai` (HTTPS not HTTP)

### Step 3: Remove Old Variables (if present)
Delete or update these if they exist:
- Any variable with HTTP instead of HTTPS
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
✅ Should see: Using External API Base URL: https://api.editur.ai
❌ Should NOT see: http://localhost:8000/api/v1 or http:// (should be https://)
```

### Test 2: Test Upload
1. Go to your production URL
2. Try uploading a video
3. Check browser console - should see:
```
POST https://api.editur.ai/api/upload-video
```
**NOT:**
```
POST http://api.editur.ai/api/upload-video  ❌ HTTP (Mixed Content blocked)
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
  "externalApiBaseUrl": "https://api.editur.ai",
  "testUrl": "https://api.editur.ai/health"
}
```

---

## ❓ Why This Happened

**Root Cause:** Production site uses HTTPS but API endpoint was configured with HTTP, causing Mixed Content security errors.

Browsers block HTTP requests from HTTPS pages for security:
```
HTTPS page (www.editur.ai) ❌→ HTTP API (api.editur.ai)  BLOCKED
HTTPS page (www.editur.ai) ✅→ HTTPS API (api.editur.ai) ALLOWED
```

**Correct flow:**
1. Environment: `NEXT_PUBLIC_API_ENDPOINT="https://api.editur.ai"`
2. Code adds: `/api/upload-video`
3. Final URL: `https://api.editur.ai/api/upload-video` ✅

---

## 📋 Checklist

Before considering this fixed, verify:

- [ ] `NEXT_PUBLIC_API_ENDPOINT` = `https://api.editur.ai` (HTTPS, no /api/v1)
- [ ] `EXTERNAL_API_BASE_URL` = `https://api.editur.ai` (HTTPS, no /api/v1)
- [ ] No environment variables contain HTTP (must use HTTPS)
- [ ] No environment variables contain `localhost:8000`
- [ ] Railway deployment completed successfully
- [ ] Production logs show correct API URL with HTTPS
- [ ] Video upload works on production
- [ ] Browser console shows `https://api.editur.ai/api/upload-video`
- [ ] No Mixed Content errors in browser console

---

## 🚀 Expected Behavior After Fix

### On Production (Railway):
```
✅ API endpoint: https://api.editur.ai
✅ Upload URL: https://api.editur.ai/api/upload-video
✅ Status URL: https://api.editur.ai/api/status/{id}
✅ Clips URL: https://api.editur.ai/api/download/clips/{id}/{file}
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
# Set the correct environment variables (HTTPS)
railway variables set NEXT_PUBLIC_API_ENDPOINT=https://api.editur.ai
railway variables set EXTERNAL_API_BASE_URL=https://api.editur.ai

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

**Problem:** Mixed Content error - HTTPS site trying to access HTTP API
**Solution:** Use HTTPS for API endpoint (`https://api.editur.ai`)
**Action Required:** Update Railway environment variables to use HTTPS NOW
# HTTPS Configuration Complete - Thu Oct 16 08:54:54 PKT 2025
