#!/bin/bash

# FFmpeg Caption Burning Validation Script
# This script validates that FFmpeg is properly installed with libass support on Railway

set -e

echo "=================================================="
echo "FFmpeg Caption Burning - Validation Script"
echo "=================================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print success
success() {
    echo -e "${GREEN}✅ $1${NC}"
}

# Function to print error
error() {
    echo -e "${RED}❌ $1${NC}"
}

# Function to print warning
warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

# Function to print info
info() {
    echo -e "ℹ️  $1"
}

echo "Step 1: Checking FFmpeg Installation"
echo "========================================"

# Find FFmpeg
FFMPEG_PATH=""

# Strategy 1: Check Nix store
info "Checking Nix store..."
if FFMPEG_NIX=$(find /nix/store -path "*/bin/ffmpeg" -type f -executable 2>/dev/null | head -1); then
    if [ -n "$FFMPEG_NIX" ] && [ -x "$FFMPEG_NIX" ]; then
        success "Found in Nix store: $FFMPEG_NIX"
        FFMPEG_PATH="$FFMPEG_NIX"
    fi
fi

# Strategy 2: Check Nix profile
if [ -z "$FFMPEG_PATH" ]; then
    info "Checking Nix profile..."
    if [ -x "/nix/var/nix/profiles/default/bin/ffmpeg" ]; then
        success "Found in Nix profile: /nix/var/nix/profiles/default/bin/ffmpeg"
        FFMPEG_PATH="/nix/var/nix/profiles/default/bin/ffmpeg"
    fi
fi

# Strategy 3: Check PATH
if [ -z "$FFMPEG_PATH" ]; then
    info "Checking PATH..."
    if command -v ffmpeg &> /dev/null; then
        FFMPEG_PATH=$(which ffmpeg)
        success "Found in PATH: $FFMPEG_PATH"
    fi
fi

# Strategy 4: Check system paths
if [ -z "$FFMPEG_PATH" ]; then
    info "Checking system paths..."
    for path in /usr/local/bin/ffmpeg /usr/bin/ffmpeg /bin/ffmpeg; do
        if [ -x "$path" ]; then
            success "Found in system: $path"
            FFMPEG_PATH="$path"
            break
        fi
    done
fi

if [ -z "$FFMPEG_PATH" ]; then
    error "FFmpeg not found!"
    echo ""
    echo "Please ensure ffmpeg-full is listed in nixpacks.toml:"
    echo "  [phases.setup]"
    echo "  nixpkgs = ['ffmpeg-full', 'nodejs_20', 'openssl']"
    exit 1
fi

success "FFmpeg found at: $FFMPEG_PATH"
echo ""

echo "Step 2: Checking FFmpeg Version"
echo "========================================"

FFMPEG_VERSION=$($FFMPEG_PATH -version 2>&1 | head -1)
success "Version: $FFMPEG_VERSION"
echo ""

echo "Step 3: Checking libass Support"
echo "========================================"

# Check build configuration
info "Checking build configuration..."
if $FFMPEG_PATH -buildconf 2>&1 | grep -q "enable-libass"; then
    success "libass enabled in build configuration"
    HAS_LIBASS=true
elif $FFMPEG_PATH -buildconf 2>&1 | grep -q "libass"; then
    success "libass found in build configuration"
    HAS_LIBASS=true
else
    warning "libass not found in build configuration, checking filters..."
    HAS_LIBASS=false
fi

# Check available filters
info "Checking available filters..."
if $FFMPEG_PATH -filters 2>&1 | grep -q "subtitles"; then
    success "subtitles filter available"
    HAS_SUBTITLES=true
else
    error "subtitles filter NOT available"
    HAS_SUBTITLES=false
fi

if $FFMPEG_PATH -filters 2>&1 | grep -q "ass"; then
    success "ass filter available"
    HAS_ASS=true
else
    warning "ass filter not available (subtitles filter is sufficient)"
    HAS_ASS=false
fi

echo ""

if [ "$HAS_LIBASS" = true ] || [ "$HAS_SUBTITLES" = true ]; then
    success "FFmpeg has subtitle rendering capability!"
else
    error "FFmpeg lacks subtitle rendering capability!"
    echo ""
    echo "This FFmpeg installation cannot burn ASS subtitles."
    echo "Please ensure you're using ffmpeg-full package in nixpacks.toml"
    exit 1
fi

echo ""
echo "Step 4: Testing ASS Subtitle Rendering"
echo "========================================"

# Create test directory
TEST_DIR="/tmp/ffmpeg-test-$$"
mkdir -p "$TEST_DIR"
info "Test directory: $TEST_DIR"

# Generate a simple test video (1 second, black screen)
info "Generating test video..."
$FFMPEG_PATH -f lavfi -i color=c=black:s=640x360:d=1 -f lavfi -i anullsrc -c:v libx264 -t 1 -c:a aac -t 1 "$TEST_DIR/test_input.mp4" -y 2>/dev/null
if [ $? -eq 0 ]; then
    success "Test video created"
else
    error "Failed to create test video"
    rm -rf "$TEST_DIR"
    exit 1
fi

# Create a simple ASS subtitle file
info "Creating test ASS subtitle file..."
cat > "$TEST_DIR/test_subtitles.ass" << 'EOF'
[Script Info]
Title: Test Subtitles
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,0,2,10,10,10,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:01.00,Default,,0,0,0,,Test Caption
EOF

success "Test ASS file created"

# Test FFmpeg with ASS subtitles
info "Testing FFmpeg with ASS subtitles..."
if $FFMPEG_PATH -nostdin -y -i "$TEST_DIR/test_input.mp4" -vf "subtitles=$TEST_DIR/test_subtitles.ass" -c:v libx264 -preset veryfast -crf 23 -c:a copy "$TEST_DIR/test_output.mp4" 2>&1 | tail -5; then
    if [ -f "$TEST_DIR/test_output.mp4" ]; then
        OUTPUT_SIZE=$(stat -f%z "$TEST_DIR/test_output.mp4" 2>/dev/null || stat -c%s "$TEST_DIR/test_output.mp4" 2>/dev/null || echo "0")
        if [ "$OUTPUT_SIZE" -gt 1000 ]; then
            success "Output file created successfully! Size: $OUTPUT_SIZE bytes"
            success "FFmpeg ASS subtitle rendering is working!"
        else
            error "Output file created but too small (${OUTPUT_SIZE} bytes)"
            rm -rf "$TEST_DIR"
            exit 1
        fi
    else
        error "Output file was not created"
        rm -rf "$TEST_DIR"
        exit 1
    fi
else
    error "FFmpeg failed to process video with ASS subtitles"
    rm -rf "$TEST_DIR"
    exit 1
fi

# Cleanup
rm -rf "$TEST_DIR"
success "Test directory cleaned up"

echo ""
echo "=================================================="
success "All validation checks passed!"
echo "=================================================="
echo ""
info "Summary:"
echo "  • FFmpeg path: $FFMPEG_PATH"
echo "  • Version: $FFMPEG_VERSION"
echo "  • libass support: $([ "$HAS_LIBASS" = true ] && echo "✅" || echo "⚠️")"
echo "  • subtitles filter: $([ "$HAS_SUBTITLES" = true ] && echo "✅" || echo "❌")"
echo "  • ass filter: $([ "$HAS_ASS" = true ] && echo "✅" || echo "⚠️")"
echo "  • ASS rendering test: ✅"
echo ""
success "FFmpeg is ready for caption burning!"
echo ""
