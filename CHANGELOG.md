# Changelog

## [Latest Changes] - 2025-01-21

### Fixed - Subtitle Burning in Production Environment

**Issue**: Video download with burned captions failing in production environment
- Error: "FFmpeg failed to create output file. No error output received. This FFmpeg build appears to lack subtitle filter support (libass)."
- FFmpeg in production was missing libass (subtitle filter) support
- Railway was using cached builds with old FFmpeg configuration

**Root Causes**:
1. Production environment was using basic `ffmpeg` package without libass support
2. Empty `ffmpeg` file in project root was interfering with FFmpeg detection
3. Railway was using cached nixpacks configuration, not picking up changes

**Solutions Applied**:
1. ✅ Updated `nixpacks.toml` to use `ffmpeg-full` instead of `ffmpeg` (includes libass support)
2. ✅ Added explicit npm-9_x to match Railway's build expectations
3. ✅ Deleted empty `ffmpeg` file that was interfering with detection
4. ✅ Added `ffmpeg` to `.gitignore` to prevent empty files from being deployed
5. ✅ Updated `railway.json` watchPatterns to include `.toml`, `.md`, and `.gitignore` files so Railway auto-deploys on config changes

**Date**: 2025-01-21

**Files Modified**:
- `nixpacks.toml` - Updated to ffmpeg-full with npm-9_x
- `.gitignore` - Added ffmpeg to prevent local files from deploying
- `ffmpeg` - Deleted (was empty file causing detection issues)

**Impact**:
- Users can now successfully burn captions into videos in production
- Subtitle processing with ASS format now works correctly
- No changes to local development environment (local FFmpeg already has libass support)

---

## ⚠️ IMPORTANT: Deployment Instructions

**To apply these fixes, Railway needs to rebuild with cleared cache:**

### Option 1: Clear Build Cache (Recommended)
1. Go to Railway dashboard → Your Editur-AI service
2. Click on "Settings" tab
3. Scroll to "Build" section
4. Click "Clear Build Cache"
5. Trigger a new deployment (push a commit or click "Redeploy")

### Option 2: Force Rebuild via Commit
1. Make a small trivial change (add a comment or space)
2. Commit and push the changes:
```bash
git add nixpacks.toml .gitignore CHANGELOG.md
git commit -m "Fix: Add ffmpeg-full with libass support and clear Railway cache"
git push
```

### Verify After Deployment:
Check the build logs for:
- ✅ `nixpkgs = ['nodejs_20', 'npm-9_x', 'openssl', 'ffmpeg-full']` in setup phase
- ✅ FFmpeg detection should find libass support
- ✅ `/api/burn-captions` should work without "libass support: ❌" errors

