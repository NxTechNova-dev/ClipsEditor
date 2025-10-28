# Changelog

## [Latest Changes]

### Fixed - Subtitle Burning in Production

**Issue**: Video download with burned captions failing in production environment. 
- Error: "FFmpeg failed to create output file. No error output received. This FFmpeg build appears to lack subtitle filter support (libass)."
- FFmpeg in production was missing libass (subtitle filter) support

**Solution**:
- Updated `nixpacks.toml` to use `ffmpeg-full` instead of `ffmpeg`
- `ffmpeg-full` includes all necessary codecs and libraries including libass support
- This enables subtitle burning to work in production environment

**Date**: 2025-01-21

**Files Modified**:
- `nixpacks.toml`

**Impact**:
- Users can now successfully burn captions into videos in production
- Subtitle processing with ASS format now works correctly
- No changes to local development environment (local FFmpeg already has libass support)

