#!/bin/bash
set -e

echo "🚀 Custom Railway build script starting..."
echo "📦 Installing FFmpeg with libass support..."

# Install ffmpeg-full from nixpacks/nix
export PATH="/nix/var/nix/profiles/default/bin:$PATH"

# Force install ffmpeg-full if not already installed
if ! command -v ffmpeg &> /dev/null || ! ffmpeg -filters 2>&1 | grep -q "subtitles"; then
    echo "📥 Installing ffmpeg-full with libass support..."
    nix-env -iA nixpkgs.ffmpeg-full -f https://nixos.org/channels/nixos-23.11/nixexprs.tar.xz || echo "Failed to install via nix"
fi

# Verify FFmpeg installation
if command -v ffmpeg &> /dev/null; then
    echo "✅ FFmpeg found: $(which ffmpeg)"
    echo "📋 FFmpeg version:"
    ffmpeg -version | head -n 3
    
    # Check for libass support
    if ffmpeg -filters 2>&1 | grep -q "subtitles"; then
        echo "✅ libass support confirmed!"
    else
        echo "⚠️ libass support not found in ffmpeg"
    fi
else
    echo "❌ FFmpeg not found"
fi

echo "📦 Installing dependencies via npm..."
npm install

echo "🔨 Running build..."
npm run build

echo "✅ Build complete!"
