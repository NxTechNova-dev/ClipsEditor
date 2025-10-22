#!/bin/bash

# Quick FFmpeg Test for Railway Console
# Run this in Railway console to quickly verify FFmpeg installation

echo "=== Quick FFmpeg Test ==="
echo ""

# Find FFmpeg
echo "1. Finding FFmpeg..."
FFMPEG=$(find /nix/store -name ffmpeg -type f -executable 2>/dev/null | head -1)
if [ -z "$FFMPEG" ]; then
    FFMPEG=$(which ffmpeg 2>/dev/null)
fi

if [ -z "$FFMPEG" ]; then
    echo "❌ FFmpeg not found"
    exit 1
fi

echo "✅ Found: $FFMPEG"
echo ""

# Check version
echo "2. Version:"
$FFMPEG -version 2>&1 | head -1
echo ""

# Check libass
echo "3. libass support:"
if $FFMPEG -buildconf 2>&1 | grep -q "libass"; then
    echo "✅ libass enabled"
elif $FFMPEG -filters 2>&1 | grep -q "subtitles"; then
    echo "✅ subtitles filter available"
else
    echo "❌ No subtitle support found"
    exit 1
fi
echo ""

# List subtitle-related filters
echo "4. Available subtitle filters:"
$FFMPEG -filters 2>&1 | grep -E "(ass|subtitle)" || echo "None found"
echo ""

echo "=== Test Complete ==="
