# Railway Installation Troubleshooting Guide

## 🔍 Installation Issues & Solutions

This guide covers common installation problems in Railway deployments and how to debug them.

---

## 📦 NPM Installation Issues

### Issue: Slow or Hanging NPM Install

**Symptoms:**
```
==> [RAILWAY] Installing npm dependencies...
[stuck here for >5 minutes]
```

**Diagnosis Steps:**
1. Check the build logs for the last package being installed
2. Look for network timeout errors
3. Check if specific packages are causing issues

**Solutions:**

**A. Use npm ci instead of npm install** (for faster, consistent installs):
```json
// In railway.json
{
  "build": {
    "buildCommand": "npm ci && npx prisma generate && npm run build"
  }
}
```

**B. Clear npm cache** (add to buildCommand):
```bash
npm cache clean --force && npm install
```

**C. Increase npm timeout**:
```bash
npm install --fetch-timeout=600000
```

---

### Issue: Dependency Resolution Errors

**Symptoms:**
```
npm ERR! Could not resolve dependency
npm ERR! peer dependency missing
```

**Solutions:**

**A. Use legacy peer deps**:
```bash
npm install --legacy-peer-deps
```

**B. Update package.json** to add resolution:
```json
{
  "overrides": {
    "problematic-package": "^version"
  }
}
```

**C. Clean install**:
```bash
rm -rf node_modules package-lock.json
npm install
```

---

### Issue: Prisma Client Installation Fails

**Symptoms:**
```
@prisma/client could not be installed
Error: Unable to download Prisma engines
```

**Causes:**
- Network issues downloading Prisma binaries
- Platform mismatch
- Insufficient permissions

**Solutions:**

**A. Pre-generate Prisma during build**:
Ensure this is in your build command:
```bash
npx prisma generate
```

**B. Set Prisma binary targets** in schema.prisma:
```prisma
generator client {
  provider = "prisma-client-js"
  binaryTargets = ["native", "debian-openssl-3.0.x"]
}
```

**C. Use Prisma postinstall script**:
```json
// In package.json
{
  "scripts": {
    "postinstall": "prisma generate"
  }
}
```

---

## 🏗️ Build Phase Issues

### Issue: Prisma Generate Fails

**Symptoms:**
```
==> [RAILWAY] Generating Prisma client...
Error: Schema validation failed
```

**Debug Steps:**
1. Verify `prisma/schema.prisma` exists
2. Check schema syntax
3. Validate datasource configuration

**Solutions:**

**A. Validate schema locally**:
```bash
npx prisma validate
```

**B. Check DATABASE_URL format**:
```bash
# Correct format:
postgresql://user:password@host:port/database?schema=public

# Common mistakes:
# Missing schema parameter
# Wrong port
# Special characters in password not URL-encoded
```

**C. Add verbose logging**:
```bash
npx prisma generate --schema=./prisma/schema.prisma
```

---

### Issue: Next.js Build Timeout

**Symptoms:**
```
==> [RAILWAY] Building Next.js application...
[Build exceeds time limit]
```

**Causes:**
- Large application bundle
- Slow webpack compilation
- Memory issues
- Too many pages/routes

**Solutions:**

**A. Optimize Next.js config**:
```javascript
// next.config.js
module.exports = {
  // Reduce output size
  output: 'standalone',
  
  // Skip type checking (do it in CI instead)
  typescript: {
    ignoreBuildErrors: true,
  },
  
  // Skip ESLint
  eslint: {
    ignoreDuringBuilds: true,
  },
  
  // Optimize webpack
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.optimization.splitChunks = {
        chunks: 'all',
        maxInitialRequests: 25,
        minSize: 20000,
      };
    }
    return config;
  },
}
```

**B. Use SWC minification** (faster):
```javascript
// next.config.js
module.exports = {
  swcMinify: true,
}
```

**C. Increase Railway build timeout** (if available in plan)

**D. Reduce bundle size**:
```bash
# Analyze bundle
npm run build
# Check for large dependencies
npx next-bundle-analyzer
```

---

### Issue: TypeScript Compilation Errors

**Symptoms:**
```
Type error: Cannot find module
TypeScript error during build
```

**Solutions:**

**A. Skip type checking during build** (already implemented):
```javascript
// next.config.js
module.exports = {
  typescript: {
    ignoreBuildErrors: true,
  },
}
```

**B. Run type check separately**:
```bash
# Local type checking
npx tsc --noEmit
```

**C. Fix type errors** in development before deploying

---

## 🗄️ Database Installation Issues

### Issue: Database Connection During Build

**Symptoms:**
```
Error: Can't reach database server
Connection refused during build
```

**Explanation:**
This is usually OK during build phase. Database should only be accessed during deployment/runtime.

**Solutions:**

**A. Ensure Prisma generate doesn't connect**:
```bash
# Correct (no DB connection needed):
npx prisma generate

# Incorrect (tries to connect):
npx prisma db push  # Don't run in build!
```

**B. Separate build and deploy operations**:
- Build: `prisma generate` + `npm run build`
- Deploy: `prisma db push` + `npm start`

---

### Issue: Prisma Migration Fails on Startup

**Symptoms:**
```
==> [INFO] Pushing schema changes to database...
Migration failed: Table already exists
```

**Solutions:**

**A. Use idempotent operations**:
```bash
# In start script, use db push instead of migrate:
npx prisma db push --accept-data-loss --skip-generate
```

**B. Handle existing migrations gracefully**:
```bash
# Try migrate, fallback to push
npx prisma migrate deploy || npx prisma db push --skip-generate
```

**C. Reset and redeploy** (CAREFUL - loses data):
```bash
npx prisma migrate reset --force
```

---

## 🔧 System Dependencies Issues

### Issue: FFmpeg Not Found

**Symptoms:**
```
WARNING: ffmpeg not found
Error: spawn ffmpeg ENOENT
```

**Solutions:**

**A. Verify nixpacks.toml includes ffmpeg**:
```toml
[phases.setup]
nixpkgs = ['ffmpeg-full', 'nodejs_20']
```

**B. Create symbolic links** (already in nixpacks.toml):
```bash
ln -sf $(find /nix/store -name ffmpeg -type f -executable 2>/dev/null | head -1) /usr/local/bin/ffmpeg
```

**C. Verify in build logs**:
```
==> [RAILWAY] Checking ffmpeg availability...
ffmpeg version 6.x.x
```

---

### Issue: OpenSSL Errors

**Symptoms:**
```
Error: error:0308010C:digital envelope routines::unsupported
```

**Causes:**
- Node.js 17+ uses OpenSSL 3.0
- Some packages incompatible

**Solutions:**

**A. Add openssl to nixpacks** (already added):
```toml
[phases.setup]
nixpkgs = ['nodejs_20', 'openssl']
```

**B. Use legacy OpenSSL provider**:
```bash
export NODE_OPTIONS=--openssl-legacy-provider
```

---

## 📊 Logging and Debugging

### Enable Verbose Logging

**A. NPM Install Verbose**:
```bash
npm install --verbose 2>&1 | tee /tmp/npm-install.log
```

**B. Prisma Debug Logging**:
```bash
DEBUG=prisma:* npx prisma generate
```

**C. Next.js Build Info**:
```bash
NEXT_DEBUG=1 npm run build
```

### Check Installation Logs

**Look for these markers:**

✅ **Successful**:
```
==> [RAILWAY] NPM install completed with exit code: 0
==> [RAILWAY] Prisma generate completed with exit code: 0
==> [RAILWAY] Build completed with exit code: 0
```

❌ **Failed**:
```
==> [RAILWAY] NPM install completed with exit code: 1
npm ERR! [error details]
```

---

## 🔄 Installation Recovery Steps

### Full Clean Rebuild

If installation keeps failing:

**1. Clear all caches** (in Railway):
- Settings → "Clear Cache and Redeploy"

**2. Verify environment variables**:
```bash
# Required for installation:
DATABASE_URL (for runtime, not build)

# Optional:
NODE_ENV=production
```

**3. Check package-lock.json**:
```bash
# Ensure it's committed and up-to-date
git add package-lock.json
git commit -m "Update lockfile"
git push
```

**4. Verify Node version**:
```bash
# In nixpacks.toml, ensure:
nixpkgs = ['nodejs_20']  # Not nodejs_18 or _16
```

---

## 📋 Installation Checklist

Before debugging, verify:

- [ ] `package.json` exists and is valid JSON
- [ ] `package-lock.json` exists (committed)
- [ ] `prisma/schema.prisma` exists
- [ ] `nixpacks.toml` is configured correctly
- [ ] Build command includes: `npm install && prisma generate && npm run build`
- [ ] No syntax errors in config files
- [ ] Railway has sufficient resources (check plan limits)
- [ ] No network/DNS issues (check Railway status page)

---

## 🆘 Last Resort Solutions

### If Nothing Works:

**1. Try Dockerfile instead of Nixpacks**:
Create `Dockerfile`:
```dockerfile
FROM node:20-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build
CMD ["npm", "start"]
```

**2. Use Railway Template**:
- Deploy from scratch using Next.js + Prisma template
- Copy your code in incrementally

**3. Contact Railway Support**:
Include:
- Full build logs
- Deployment ID
- Package.json
- Error messages

---

## 📞 Getting Logs for Support

### Export Complete Logs:

**1. Build Logs**:
- Railway Dashboard → Deployment → Build Logs
- Copy entire output
- Save to file: `build-logs.txt`

**2. Deploy Logs**:
- Railway Dashboard → Deployment → Deploy Logs  
- Copy entire output
- Save to file: `deploy-logs.txt`

**3. System Info**:
Add to `railway.json`:
```json
{
  "build": {
    "buildCommand": "node --version && npm --version && npm install ..."
  }
}
```

---

## ✅ Success Indicators

Installation succeeded when you see:

```
==> [RAILWAY] Phase 1: Install - Starting at [time]
==> [RAILWAY] Node version: v20.x.x
==> [RAILWAY] NPM version: 10.x.x
==> [RAILWAY] Installing npm dependencies...
[... package installations ...]
==> [RAILWAY] NPM install completed with exit code: 0
==> [RAILWAY] Install phase completed at [time]

==> [RAILWAY] Phase 2: Build - Starting at [time]
==> [RAILWAY] Generating Prisma client...
✔ Generated Prisma Client
==> [RAILWAY] Prisma generate completed with exit code: 0
==> [RAILWAY] Building Next.js application...
Creating an optimized production build ...
✓ Compiled successfully
==> [RAILWAY] Build completed with exit code: 0
```

Then deployment should succeed! 🎉
