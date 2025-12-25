/**
 * Font Mapping Utility for Multi-Language Caption Support
 * 
 * Maps ISO 639-1 language codes to appropriate font files.
 * FFmpeg requires fonts that support the target script for proper rendering.
 */

// Font configuration for each language/script
export interface FontConfig {
    fontFamily: string;
    fontFile: string;          // Relative to public/fonts/
    fallbackFonts: string[];   // System font fallbacks
    isRTL: boolean;
    textShaping: boolean;      // Whether FFmpeg needs text_shaping=1
}

// Language to font mapping
export const LANGUAGE_FONTS: Record<string, FontConfig> = {
    // Arabic Script
    ar: {
        fontFamily: 'Noto Naskh Arabic',
        fontFile: 'NotoNaskhArabic-Regular.ttf',
        fallbackFonts: ['Arial Unicode MS', 'Geeza Pro', 'DejaVu Sans'],
        isRTL: true,
        textShaping: true
    },

    // Urdu (Nastaliq Script)
    ur: {
        fontFamily: 'Noto Nastaliq Urdu',
        fontFile: 'NotoNastaliqUrdu-Regular.ttf',
        fallbackFonts: ['Noto Naskh Arabic', 'Arial Unicode MS', 'DejaVu Sans'],
        isRTL: true,
        textShaping: true
    },

    // Hindi (Devanagari Script)
    hi: {
        fontFamily: 'Noto Sans Devanagari',
        fontFile: 'NotoSansDevanagari-Regular.ttf',
        fallbackFonts: ['Arial Unicode MS', 'DejaVu Sans'],
        isRTL: false,
        textShaping: true
    },

    // Hebrew
    he: {
        fontFamily: 'Noto Sans Hebrew',
        fontFile: 'NotoSansHebrew-Regular.ttf',
        fallbackFonts: ['Arial Unicode MS', 'DejaVu Sans'],
        isRTL: true,
        textShaping: true
    },

    // Persian/Farsi
    fa: {
        fontFamily: 'Noto Naskh Arabic',
        fontFile: 'NotoNaskhArabic-Regular.ttf',
        fallbackFonts: ['Arial Unicode MS', 'Geeza Pro'],
        isRTL: true,
        textShaping: true
    },

    // Chinese
    zh: {
        fontFamily: 'Noto Sans SC',
        fontFile: 'NotoSansSC-Regular.ttf',
        fallbackFonts: ['PingFang SC', 'Heiti SC', 'Arial Unicode MS'],
        isRTL: false,
        textShaping: true
    },

    // Japanese
    ja: {
        fontFamily: 'Noto Sans JP',
        fontFile: 'NotoSansJP-Regular.ttf',
        fallbackFonts: ['Hiragino Sans', 'Yu Gothic', 'Arial Unicode MS'],
        isRTL: false,
        textShaping: true
    },

    // Korean
    ko: {
        fontFamily: 'Noto Sans KR',
        fontFile: 'NotoSansKR-Regular.ttf',
        fallbackFonts: ['Apple SD Gothic Neo', 'Malgun Gothic', 'Arial Unicode MS'],
        isRTL: false,
        textShaping: true
    },

    // Default / Latin scripts
    en: {
        fontFamily: 'Poppins',
        fontFile: 'Poppins-Bold.ttf',
        fallbackFonts: ['Inter', 'Arial', 'Helvetica'],
        isRTL: false,
        textShaping: false
    }
};

// RTL Languages list
export const RTL_LANGUAGES = ['ar', 'ur', 'he', 'fa', 'ps', 'ku', 'sd', 'yi'];

/**
 * Get font configuration for a language
 */
export function getFontConfig(languageCode: string): FontConfig {
    const lang = languageCode?.toLowerCase() || 'en';
    return LANGUAGE_FONTS[lang] || LANGUAGE_FONTS['en'];
}

/**
 * Check if a language is RTL
 */
export function isRTL(languageCode: string): boolean {
    return RTL_LANGUAGES.includes(languageCode?.toLowerCase() || '');
}

/**
 * Get FFmpeg font file path for a language
 * Returns the absolute path to the font file
 */
export function getFontPath(languageCode: string, fontsDir: string): string {
    const config = getFontConfig(languageCode);
    const path = require('path');
    const fs = require('fs');

    const fontPath = path.join(fontsDir, config.fontFile);

    // Check if font file exists
    if (fs.existsSync(fontPath)) {
        return fontPath;
    }

    // Fall back to default Poppins if specific font not available
    const defaultFont = path.join(fontsDir, 'Poppins-Bold.ttf');
    if (fs.existsSync(defaultFont)) {
        console.warn(`[FontMapping] Font ${config.fontFile} not found, using Poppins fallback`);
        return defaultFont;
    }

    // Last resort - return the path anyway (FFmpeg will fail with clear error)
    console.error(`[FontMapping] No fonts found in ${fontsDir}`);
    return fontPath;
}

/**
 * Build FFmpeg drawtext filter with proper RTL/shaping support
 */
export function buildDrawTextFilter(
    text: string,
    fontPath: string,
    languageCode: string,
    options: {
        fontSize?: number;
        fontColor?: string;
        x?: string;
        y?: string;
    } = {}
): string {
    const config = getFontConfig(languageCode);
    const {
        fontSize = 48,
        fontColor = 'white',
        x = '(w-text_w)/2',
        y = '(h-text_h)/2'
    } = options;

    // Escape special characters for FFmpeg
    const escapedText = text
        .replace(/:/g, '\\:')
        .replace(/'/g, '')
        .replace(/"/g, '')
        .replace(/%/g, '');

    let filter = `drawtext=text='${escapedText}'`;
    filter += `:fontfile='${fontPath}'`;
    filter += `:fontsize=${fontSize}`;
    filter += `:fontcolor=${fontColor}`;
    filter += `:x=${x}`;
    filter += `:y=${y}`;

    // Add text shaping for complex scripts
    if (config.textShaping) {
        filter += ':text_shaping=1';
    }

    return filter;
}
