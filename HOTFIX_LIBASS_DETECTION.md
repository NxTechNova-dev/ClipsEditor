# Hotfix: Improved FFmpeg libass Detection

## Issue Discovered

After deployment, the FFmpeg detection was **too strict** and was rejecting valid FFmpeg installations because:

1. **Version check was failing** - The `-version` command output wasn't being captured correctly (returned empty string)
2. **libass check was too rigid** - Using `||` in the command caused the check to fail silently
3. **No fallback mechanism** - If libass couldn't be confirmed, it rejected FFmpeg entirely

## Error Logs

```
🔍 Starting ffmpeg detection...
🔍 Nix store...
   Version:                          ← EMPTY!
   libass support: ❌
   ⚠️ FFmpeg found but lacks libass support, continuing search...
...
❌ Error: FFmpeg not found with required capabilities
```

## Root Cause

The command:
```typescript
const { stdout: buildConf } = await execPromise(`${ffmpegPath} -buildconf 2>&1 || ${ffmpegPath} -filters 2>&1`);
```

When the first command fails, the `||` operator in the shell command doesn't work as expected in execPromise. The promise rejects on the first failure, never trying the second command.

## Solution Implemented

### 1. Fixed Version Detection
```typescript
// Before
const { stdout: versionOutput } = await execPromise(`${ffmpegPath} -version 2>&1`);
const versionLine = versionOutput.split('\n')[0];

// After - capture both stdout and stderr
const { stdout: versionOutput, stderr: versionStderr } = await execPromise(`${ffmpegPath} -version 2>&1`);
const versionLine = (versionOutput || versionStderr || '').split('\n')[0] || 'unknown';
```

### 2. Improved libass Detection - Two Methods
```typescript
// Method 1: Check filters (most reliable)
try {
  const { stdout: filtersOutput, stderr: filtersStderr } = await execPromise(`${ffmpegPath} -filters 2>&1`);
  const filtersList = filtersOutput || filtersStderr || '';
  
  if (filtersList.includes('subtitles') || filtersList.includes(' ass ') || filtersList.includes('libass')) {
    hasLibass = true;
  }
} catch (e) {
  console.log(`   Could not check filters: ${e}`);
}

// Method 2: Check buildconf (if filters check failed)
if (!hasLibass) {
  try {
    const { stdout: buildOutput, stderr: buildStderr } = await execPromise(`${ffmpegPath} -buildconf 2>&1`);
    const buildConf = buildOutput || buildStderr || '';
    
    if (buildConf.includes('--enable-libass') || buildConf.includes('libass')) {
      hasLibass = true;
    }
  } catch (e) {
    console.log(`   Could not check buildconf: ${e}`);
  }
}
```

### 3. Added Fallback Mechanism
```typescript
let fallbackFFmpeg: string | null = null;

// During search, save first FFmpeg found
if (!fallbackFFmpeg) fallbackFFmpeg = foundPath;

// After all strategies exhausted
if (fallbackFFmpeg) {
  console.log(`⚠️ Using FFmpeg without confirmed libass support: ${fallbackFFmpeg}`);
  return {
    path: fallbackFFmpeg,
    hasLibass: false,
    version: versionLine
  };
}
```

## Why This Works

1. **Separate try-catch blocks** - Each check method can fail independently without affecting the other
2. **Captures both stdout and stderr** - FFmpeg outputs to stderr by default
3. **Multiple detection patterns** - Looks for 'subtitles', ' ass ', or 'libass' in filters
4. **Fallback to any FFmpeg** - If libass can't be confirmed, still tries to use FFmpeg and let it fail with a proper error message

## Expected Behavior After Fix

### Success Case (libass detected):
```
🔍 Starting ffmpeg detection...
🔍 Nix store...
   Version: ffmpeg version N-109266-g5c1f562882
   libass support: ✅ (found via filters)
✅ Found suitable FFmpeg: /nix/store/.../bin/ffmpeg
🎬 Using FFmpeg: /nix/store/.../bin/ffmpeg
   Version: ffmpeg version N-109266-g5c1f562882
   libass: ✅
```

### Fallback Case (libass not confirmed but FFmpeg found):
```
🔍 Starting ffmpeg detection...
🔍 Nix store...
   Version: ffmpeg version N-109266-g5c1f562882
   Could not check filters: ...
   Could not check buildconf: ...
   libass support: ❌
   ⚠️ FFmpeg found but lacks libass support, continuing search...
...
⚠️ Using FFmpeg without confirmed libass support: /nix/store/.../bin/ffmpeg
   This may fail during processing, but we'll try anyway...
🎬 Using FFmpeg: /nix/store/.../bin/ffmpeg
   libass: ❌
```

Then FFmpeg will execute and either:
- **Work correctly** - if it actually has libass support but we couldn't detect it
- **Fail with proper error** - FFmpeg will report the missing filter, which we'll capture and show to user

## Benefits

1. **More robust detection** - Works even when version/buildconf commands fail
2. **Better error messages** - If FFmpeg lacks libass, we get FFmpeg's actual error instead of our detection error
3. **Graceful degradation** - Uses any FFmpeg available and lets it report what's wrong
4. **Better logging** - Shows which detection method worked

## Testing

After this fix, test with:
```bash
# In Railway console
bash scripts/railway-ffmpeg-quick-test.sh
```

Expected output:
```
✅ Found: /nix/store/.../bin/ffmpeg
✅ libass enabled (or ✅ subtitles filter available)
```

Then test actual caption burning through the app.

## Deployment

This is a **hotfix** that should be deployed immediately:

```bash
git add app/api/burn-captions/route.ts
git add HOTFIX_LIBASS_DETECTION.md

git commit -m "hotfix: improve FFmpeg libass detection with fallback

- Fix version detection by capturing both stdout and stderr
- Use separate try-catch for filters and buildconf checks
- Add fallback to use any FFmpeg found if libass can't be confirmed
- Improve error messages and logging

This fixes the issue where valid FFmpeg installations were rejected
because the libass detection was too strict."

git push origin main
```

## Rollback

If this causes issues, the previous version was more strict but safer:
```bash
git revert HEAD
git push origin main
```

However, this fix should be **more permissive** and work better in Railway environment.

## Next Steps

1. Deploy this hotfix
2. Monitor Railway logs for FFmpeg detection
3. Test caption burning functionality
4. If successful, update main documentation

---

**Hotfix Date:** 2025-10-19  
**Priority:** High  
**Risk:** Low (more permissive than previous version)
