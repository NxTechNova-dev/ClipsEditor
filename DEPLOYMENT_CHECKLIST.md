# Deployment Checklist - FFmpeg Caption Burning Fix

## Pre-Deployment Verification ✓

### Code Changes
- [x] Updated `app/api/burn-captions/route.ts` with robust FFmpeg handling
- [x] Added FFmpeg libass support detection
- [x] Implemented ASS file validation
- [x] Enhanced error logging and output validation
- [x] Improved cleanup with detailed logging
- [x] No TypeScript errors
- [x] No linter errors

### Documentation
- [x] Created `FFMPEG_CAPTION_FIX.md` - Complete fix documentation
- [x] Created `IMPLEMENTATION_SUMMARY.md` - Deployment guide
- [x] Created validation scripts for testing

### Testing Tools
- [x] Created `scripts/validate-ffmpeg-captions.sh` - Full validation
- [x] Created `scripts/railway-ffmpeg-quick-test.sh` - Quick test
- [x] Made scripts executable

---

## Deployment Steps

### 1. Review Changes Locally
```bash
cd "/Users/azeem/Desktop/dev/Editur AI/Editur"

# Review main file changes
git diff app/api/burn-captions/route.ts

# Check all new files
git status
```

**Expected output:**
- Modified: `app/api/burn-captions/route.ts`
- New: `FFMPEG_CAPTION_FIX.md`
- New: `IMPLEMENTATION_SUMMARY.md`
- New: `scripts/validate-ffmpeg-captions.sh`
- New: `scripts/railway-ffmpeg-quick-test.sh`

### 2. Commit Changes
```bash
git add app/api/burn-captions/route.ts
git add FFMPEG_CAPTION_FIX.md
git add IMPLEMENTATION_SUMMARY.md
git add scripts/validate-ffmpeg-captions.sh
git add scripts/railway-ffmpeg-quick-test.sh

git commit -m "fix: implement robust FFmpeg caption burning with libass validation

BREAKING CHANGES: None (backward compatible)

FEATURES:
- Add FFmpeg libass support detection and validation
- Implement comprehensive ASS file pre-validation  
- Add detailed error logging with FFmpeg output capture
- Implement output file size and quality verification
- Add user-friendly categorized error messages
- Enhance cleanup with detailed logging

IMPROVEMENTS:
- Proper FFmpeg command construction with explicit encoding
- Simplified path handling for Railway/Linux environment
- Comprehensive logging at every processing step
- Multiple validation layers to catch issues early

TESTING:
- Created validation scripts for Railway deployment
- Added quick test script for console debugging

FIXES:
- Resolves: Output file not created issue
- Addresses all 9 production requirements
- Ensures FFmpeg with libass is properly detected
- Prevents silent filter failures

See IMPLEMENTATION_SUMMARY.md for complete details."
```

### 3. Push to Railway
```bash
# Push to main branch (triggers Railway deployment)
git push origin main
```

### 4. Monitor Railway Build

**Open Railway Dashboard:**
- Go to your project
- Click on "Deployments"
- Watch the latest deployment

**Watch for in Build Logs:**
```
==> [RAILWAY] Phase 1: Install - Starting
==> [RAILWAY] Checking ffmpeg availability...
ffmpeg version N-XXX-XXXX
  configuration: --enable-libass ...
==> [RAILWAY] Creating ffmpeg symlinks...
✓ ffmpeg found at /nix/store/.../bin/ffmpeg
```

**Success indicators:**
- ✓ Build completes without errors
- ✓ FFmpeg is detected in install phase
- ✓ libass is shown in configuration
- ✓ Deployment status shows "Active"

**If build fails:**
1. Check error message in Railway logs
2. Verify `nixpacks.toml` has `ffmpeg-full` in nixpkgs
3. Review build logs for specific error

### 5. Test on Railway Console

**Option A: Quick Test (30 seconds)**
```bash
# In Railway console/terminal
bash scripts/railway-ffmpeg-quick-test.sh
```

**Expected output:**
```
=== Quick FFmpeg Test ===

1. Finding FFmpeg...
✅ Found: /nix/store/.../bin/ffmpeg

2. Version:
ffmpeg version N-XXX-XXXX

3. libass support:
✅ libass enabled

4. Available subtitle filters:
subtitles ... (description)

=== Test Complete ===
```

**Option B: Full Validation (2-3 minutes)**
```bash
# In Railway console/terminal
bash scripts/validate-ffmpeg-captions.sh
```

**Expected output:**
```
Step 1: Checking FFmpeg Installation
✅ FFmpeg found at: /nix/store/.../bin/ffmpeg

Step 2: Checking FFmpeg Version
✅ Version: ffmpeg version N-XXX-XXXX

Step 3: Checking libass Support
✅ libass enabled in build configuration
✅ subtitles filter available

Step 4: Testing ASS Subtitle Rendering
✅ Test video created
✅ Test ASS file created
✅ Output file created successfully! Size: XXXXX bytes
✅ FFmpeg ASS subtitle rendering is working!

✅ All validation checks passed!
```

### 6. Test with Real Video

**Steps:**
1. Log into your application
2. Upload a video or select existing one
3. Add captions (any style preset)
4. Click "Save" to burn captions
5. Wait for processing
6. Download the captioned video

**Watch Railway Logs For:**
```
📥 Processing video: ...
⬇️ Downloading video...
✅ Video saved: XXXXX bytes
📝 Generating subtitles...
✅ Subtitles saved: XXXXX bytes
📋 ASS file validated: XX dialogue lines
🔍 Starting ffmpeg detection...
✅ Found suitable FFmpeg: /nix/store/.../bin/ffmpeg
   Version: ffmpeg version X.X.X
   libass support: ✅
🎬 Using FFmpeg: /nix/store/.../bin/ffmpeg
🚀 FFmpeg Command: ...
📁 Input files prepared:
   Video: XXXXX bytes
   ASS: XXXX bytes
✅ FFmpeg process completed
📝 FFmpeg output (XXXX chars): ...
✅ Output file created successfully:
   Path: /app/public/temp/output-XXXXX.mp4
   Size: XXXXX bytes (X.XX MB)
   Input size: XXXXX bytes
   Size ratio: XX.X%
🧹 Cleanup complete: 3 file(s) removed
```

**Success Indicators:**
- ✅ No errors in Railway logs
- ✅ All steps show ✅ checkmarks
- ✅ Output file created with size info
- ✅ Video downloads successfully
- ✅ Captions are visible on video
- ✅ Video plays without issues

### 7. Verify Video Quality

**Download the video and check:**
- [ ] Video plays smoothly
- [ ] Captions are visible and positioned correctly
- [ ] Caption timing matches word timestamps
- [ ] Caption styling matches selected preset
- [ ] No video corruption or artifacts
- [ ] Audio is intact
- [ ] File size is reasonable (not bloated)

---

## Troubleshooting

### Issue: Build fails with "FFmpeg not found"

**Solution:**
1. Check `nixpacks.toml` has:
   ```toml
   [phases.setup]
   nixpkgs = ['ffmpeg-full', 'nodejs_20', 'openssl']
   ```
2. Ensure file is committed and pushed
3. Trigger rebuild in Railway

### Issue: "FFmpeg found but lacks libass support"

**Solution:**
1. Verify using `ffmpeg-full` not `ffmpeg` in nixpacks.toml
2. Run validation script to confirm
3. Check Railway build logs for FFmpeg configuration

### Issue: "Invalid ASS file" error

**Solution:**
1. Check `utils/subtitleUtils.ts` is generating valid ASS
2. Review ASS file content in logs
3. Verify dialogue lines are properly formatted

### Issue: "Output file not created"

**Check Railway logs for:**
- FFmpeg command executed
- FFmpeg output (stderr/stdout)
- Exit code from FFmpeg
- Error message specifics

**Common causes:**
- Filter syntax error → Check FFmpeg output
- Path issues → Check file paths in logs
- Encoding failure → Check video format compatibility

### Issue: Video downloads but captions not visible

**Solution:**
1. Check ASS file was created (should show in logs)
2. Verify dialogue line count > 0
3. Check FFmpeg command includes `-vf "subtitles=..."`
4. Ensure libass support was confirmed

---

## Rollback Plan

### If Critical Issues Occur

**Step 1: Immediate Rollback**
```bash
# Revert the commit
git revert HEAD

# Push revert
git push origin main
```

**Step 2: Verify Rollback**
- Check Railway deploys reverted code
- Test that previous functionality still works
- Check logs for previous behavior

**Step 3: Debug**
- Review Railway logs for specific error
- Run validation scripts
- Check FFmpeg installation manually
- Review FFMPEG_CAPTION_FIX.md troubleshooting

**Step 4: Fix and Redeploy**
- Make necessary fixes
- Test locally if possible
- Commit with detailed description
- Push and monitor closely

---

## Success Metrics

### Immediate (Day 1)
- [ ] Deployment completes successfully
- [ ] FFmpeg validation passes
- [ ] Test video processes successfully
- [ ] Captions are visible on output
- [ ] No errors in Railway logs

### Short-term (Week 1)
- [ ] 95%+ success rate for caption burning
- [ ] Average processing time < 2 minutes
- [ ] No user-reported caption issues
- [ ] Logs show consistent ✅ indicators
- [ ] Temp directory cleanup working

### Long-term (Month 1)
- [ ] 99%+ success rate
- [ ] Zero "output file not created" errors
- [ ] Positive user feedback on captions
- [ ] Stable processing times
- [ ] No FFmpeg-related support tickets

---

## Post-Deployment Actions

### Immediately After Deployment
1. [ ] Test with multiple video formats (mp4, mov, etc.)
2. [ ] Test with different caption styles
3. [ ] Test with various video lengths (short, medium, long)
4. [ ] Monitor Railway metrics (memory, CPU usage)
5. [ ] Check error tracking for any new issues

### Within 24 Hours
1. [ ] Review logs for any warning patterns
2. [ ] Check temp directory isn't filling up
3. [ ] Verify cleanup is working consistently
4. [ ] Test from multiple user accounts
5. [ ] Document any edge cases discovered

### Within 1 Week
1. [ ] Analyze caption burning success rate
2. [ ] Review user feedback/support tickets
3. [ ] Check performance metrics
4. [ ] Optimize if needed (encoding preset, quality settings)
5. [ ] Update documentation with any learnings

---

## Contact & Support

**For Deployment Issues:**
- Check Railway logs first
- Review FFMPEG_CAPTION_FIX.md
- Run validation scripts
- Check this checklist

**For Code Issues:**
- Review IMPLEMENTATION_SUMMARY.md
- Check git commit history
- Review TypeScript errors
- Test locally if possible

**For Production Issues:**
- Monitor Railway logs in real-time
- Check error tracking dashboard
- Review user reports
- Use rollback plan if critical

---

## Notes

**Important:**
- This is a non-breaking change (backward compatible)
- All changes are production-ready
- Comprehensive logging helps debugging
- Validation scripts verify installation
- Documentation covers all scenarios

**Remember:**
- Monitor closely for first 24-48 hours
- Be ready to rollback if critical issues
- Update this checklist with learnings
- Keep documentation updated

---

**Deployment Date:** _____________
**Deployed By:** _____________
**Deployment Status:** [ ] Success  [ ] Failed  [ ] Rolled Back
**Notes:** _____________________________________________
