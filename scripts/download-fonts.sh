#!/bin/bash
# Font Download Script for Multi-Language Caption Support
# Run this script to download Noto fonts for RTL and non-Latin scripts

FONTS_DIR="public/fonts"
mkdir -p "$FONTS_DIR"

echo "📥 Downloading fonts for multi-language support..."

# Google Fonts direct download URLs (static ttf files)
# These are the actual static font file URLs from Google Fonts

# Arabic - Noto Naskh Arabic
echo "⬇️  Downloading Noto Naskh Arabic..."
curl -s -L -o "$FONTS_DIR/NotoNaskhArabic-Regular.ttf" \
  "https://raw.githubusercontent.com/google/fonts/main/ofl/notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf" 2>/dev/null || \
curl -s -L -o "$FONTS_DIR/NotoNaskhArabic-Regular.ttf" \
  "https://github.com/googlefonts/noto-fonts/raw/main/hinted/ttf/NotoNaskhArabic/NotoNaskhArabic-Regular.ttf" 2>/dev/null

# Urdu - Noto Nastaliq Urdu
echo "⬇️  Downloading Noto Nastaliq Urdu..."
curl -s -L -o "$FONTS_DIR/NotoNastaliqUrdu-Regular.ttf" \
  "https://github.com/googlefonts/noto-fonts/raw/main/hinted/ttf/NotoNastaliqUrdu/NotoNastaliqUrdu-Regular.ttf" 2>/dev/null

# Hindi - Noto Sans Devanagari
echo "⬇️  Downloading Noto Sans Devanagari..."
curl -s -L -o "$FONTS_DIR/NotoSansDevanagari-Regular.ttf" \
  "https://github.com/googlefonts/noto-fonts/raw/main/hinted/ttf/NotoSansDevanagari/NotoSansDevanagari-Regular.ttf" 2>/dev/null

# Hebrew
echo "⬇️  Downloading Noto Sans Hebrew..."
curl -s -L -o "$FONTS_DIR/NotoSansHebrew-Regular.ttf" \
  "https://github.com/googlefonts/noto-fonts/raw/main/hinted/ttf/NotoSansHebrew/NotoSansHebrew-Regular.ttf" 2>/dev/null

# Chinese Simplified
echo "⬇️  Downloading Noto Sans SC (Chinese)..."
curl -s -L -o "$FONTS_DIR/NotoSansSC-Regular.ttf" \
  "https://github.com/googlefonts/noto-cjk/raw/main/Sans/OTF/SimplifiedChinese/NotoSansSC-Regular.otf" 2>/dev/null

# Japanese
echo "⬇️  Downloading Noto Sans JP (Japanese)..."
curl -s -L -o "$FONTS_DIR/NotoSansJP-Regular.ttf" \
  "https://github.com/googlefonts/noto-cjk/raw/main/Sans/OTF/Japanese/NotoSansJP-Regular.otf" 2>/dev/null

# Korean
echo "⬇️  Downloading Noto Sans KR (Korean)..."
curl -s -L -o "$FONTS_DIR/NotoSansKR-Regular.ttf" \
  "https://github.com/googlefonts/noto-cjk/raw/main/Sans/OTF/Korean/NotoSansKR-Regular.otf" 2>/dev/null

echo ""
echo "✅ Font download complete!"
echo ""
echo "Installed fonts:"
ls -la "$FONTS_DIR"/*.ttf 2>/dev/null | awk '{print "  " $NF " (" $5 " bytes)"}'

echo ""
echo "Note: If any fonts show as very small (<10KB), the download may have failed."
echo "You can manually download fonts from https://fonts.google.com/noto"
