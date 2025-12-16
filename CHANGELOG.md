# Changelog

## [Latest Changes] - 2025-12-16

### Audio & Music Features Productionization

**Issue**: Audio Enhancement and Music Generation pages relied on mock data, `setTimeout` simulations, and lacked real backend integration.

**Solutions Applied**:
1. ✅ **Removed Mocks**: Removed all `MOCK_STOCK_MUSIC` and `setTimeout` simulations from frontend.
2. ✅ **Real API Integration**:
    - **Audio Enhancement**: Implemented `POST /api/enhance/audio` (Uploads to S3 + Replicate Audio Denoise).
    - **Music Generation**: Implemented `POST /api/generate/music` (Replicate MusicGen).
    - **Stock Music**: Implemented `GET /api/music/stock` (Spotify API search with fallback).
3. ✅ **TypeScript Fix**: Resolved `Input` component import error in `enhance/audio/page.tsx`.
4. ✅ **Polling System**: Added `GET` endpoints for polling prediction status on audio/music generation.
5. ✅ **Navigation**: Updated "Add Music" flow to pass selected track URL to the Editor via query params.

**Files Modified**:
- `app/dashboard/(root)/enhance/audio/page.tsx`
- `app/dashboard/(root)/enhance/music/page.tsx`
- `app/api/enhance/audio/route.ts` (New)
- `app/api/generate/music/route.ts` (New)
- `app/api/music/stock/route.ts` (New)

**Impact**:
- Audio/Music features are now fully functional and backed by real AI services.
- "Add Music" flows correctly into the Video Editor.
- Production-ready error handling for missing API keys.

---

## [Previous Changes] - 2025-11-30

### Fixed - Build & Linter Issues

**Issue**: Production build failed due to static generation attempting to access database/Stripe, and linter errors in API routes.

**Solutions Applied**:
1. ✅ **Build Fix**: Added `export const dynamic = 'force-dynamic'` and `export const runtime = 'nodejs'` to Stripe-related API routes to prevent static generation.
2. ✅ **Linter Fixes**:
   - Removed unused imports and variables in `app/api/admin/feature-pricing/purchase/route.ts`.
   - Fixed `any` type usage in catch blocks in `app/api/stripe/verify-session/route.ts` and `app/api/admin/feature-pricing/purchase/route.ts`.
   - Improved error handling with proper type checks.

**Files Modified**:
- `app/api/admin/feature-pricing/purchase/route.ts`
- `app/api/stripe/verify-session/route.ts`
- `app/api/stripe/test-webhook/route.ts`

---

## [Previous Changes] - 2025-01-30

### Fixed - Lifetime Page Implementation & Theme Integration

**Issue**: Lifetime page had multiple critical issues preventing proper functionality and visual consistency with the main application.

**Problems Identified**:
1. ❌ Module import errors causing build failures (`Cannot find module './chunks/vendor-chunks/next.js'`)
2. ❌ Wrong navigation component (HomeHeader missing pageName prop)
3. ❌ Incorrect theme (light gradient instead of dark purple/black like home page)
4. ❌ Text visibility issues (black text on dark backgrounds)
5. ❌ Hardcoded pricing instead of dynamic plan loading
6. ❌ Missing proper component imports and structure

**Solutions Applied**:
1. ✅ **Navigation Fixed**: Replaced `HomeHeader` with `Navbar` component (same as home page)
2. ✅ **Theme Integration**: Applied dark purple/black theme `bg-[#010C0A]` matching home page exactly
3. ✅ **Background System**: Added `BgImage` component for consistent background effects
4. ✅ **Text Visibility**: Changed all text to white/light colors for proper contrast on dark backgrounds
5. ✅ **Dynamic Pricing**: Removed hardcoded prices, now auto-loads lifetime plans from `/api/subscription-plans?lifetime=true`
6. ✅ **Component Structure**: Properly imported and structured all required components
7. ✅ **Build Issues**: Resolved all module import errors and webpack chunk issues
8. ✅ **Responsive Design**: Ensured mobile-first responsive layout matching home page

**Date**: 2025-01-30

**Files Modified**:
- `app/lifetime/page.tsx` - Complete rebuild with proper theme, navigation, and dynamic pricing
- Build process now completes successfully with zero errors

**Impact**:
- Lifetime page now matches home page theme perfectly
- Dynamic pricing system integrated
- Professional, high-converting landing page ready for production
- All text properly visible on dark backgrounds
- Same navigation menu as home page
- Build process stable and error-free

---

## [Previous Changes] - 2025-01-21

### Fixed - Clip Titles Not Saving Properly

**Issue**: Clips were saving incorrect titles - using raw transcription text (captions/subtitles) instead of proper contextual titles generated from clip highlights.

**Root Causes**:
1. `VideoService._process_clip()` was receiving proper titles from highlights but not returning them in the response
2. `tasks.py` was using `full_text` (raw transcription) for `clip_text_preview` instead of the proper `title` field
3. `video_clips.py` was using `reason` instead of `title` for preview text
4. Frontend was truncating titles to only 4 words, losing context

**Solutions Applied**:
1. ✅ Updated `VideoService._process_clip()` to preserve and return original `title` and `reason` fields
2. ✅ Modified `tasks.py` to prioritize `title` field (with fallback to `reason` or `full_text`) for `clip_text_preview` with detailed logging
3. ✅ Updated `video_clips.py` to use `title` instead of `reason` for `clip_text_preview`
4. ✅ Fixed frontend `ClipsPagination.tsx` to display full title instead of truncating to 4 words
5. ✅ Enhanced highlights service prompt to explicitly instruct AI to generate short meaningful titles (2-5 words), not transcription text
6. ✅ Added title validation in highlights service to detect and fix transcription text masquerading as titles

**Date**: 2025-01-21

**Files Modified**:
- `video_clip_generator/services/video_service.py` - Added title and reason to return dictionary, added logging
- `video_clip_generator/tasks.py` - Changed to prioritize title for clip_text_preview with detailed logging and fallback logic
- `video_clip_generator/services/video_clips.py` - Updated to use title for preview
- `video_clip_generator/services/highlights.py` - Enhanced AI prompt to generate proper titles, added title validation
- `Editur-AI/components/dashboard/ClipsPagination.tsx` - Display full title instead of truncated version

**Impact**:
- Clips now save with proper contextual titles (2-5 words) generated from AI highlights
- Titles are meaningful and context-aware instead of raw transcription snippets
- Frontend displays complete titles for better user experience

---

## [Previous Changes] - 2025-01-21

### Fixed - Subtitle Burning in Production Environment (FINAL FIX)

**Issue**: Video download with burned captions failing in production environment
- Error: "FFmpeg failed to create output file. No error output received. This FFmpeg build appears to lack subtitle filter support (libass)."
- FFmpeg in production was missing libass (subtitle filter) support
- Empty ffmpeg files being created and deployed

**Root Causes**:
1. ⚠️ **CRITICAL**: `next.config.js` was creating an **empty ffmpeg file** during build (lines 5-9)
2. This empty file was being found by the burn-captions API instead of system FFmpeg
3. Production environment was using basic `ffmpeg` package without libass support
4. Railway was using cached nixpacks configuration, not picking up changes

**Solutions Applied**:
1. ✅ **REMOVED** ffmpeg file creation from `next.config.js` (THIS WAS THE ROOT CAUSE!)
2. ✅ **SWITCHED from Nixpacks to Dockerfile** - Railway's nixpacks caching was preventing changes from being applied
3. ✅ Created `Dockerfile` that explicitly installs FFmpeg with libass support using apt-get
4. ✅ Fixed Dockerfile to copy Prisma schema before npm install (required for postinstall script)
5. ✅ Added `.railway/build.sh` as a backup custom build script
6. ✅ Added `ffmpeg` to `.gitignore` to prevent empty files from being deployed
7. ✅ Added `.nixpacks/` directory to `.gitignore` to prevent Railway cache issues
8. ✅ Updated `railway.json` to use Dockerfile builder instead of Nixpacks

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

