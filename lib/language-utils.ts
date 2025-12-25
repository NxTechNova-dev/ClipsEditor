/**
 * Language Utilities for Advanced Multi-Language Support
 * 
 * Handles:
 * - Code-switching detection (mixed languages in same text)
 * - Bidirectional text handling (RTL + LTR in same line)
 * - Script detection per word
 * - Smart font sizing recommendations
 */

// Unicode ranges for script detection
const SCRIPT_RANGES = {
    arabic: /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/,
    hebrew: /[\u0590-\u05FF\uFB1D-\uFB4F]/,
    devanagari: /[\u0900-\u097F\uA8E0-\uA8FF]/,
    chinese: /[\u4E00-\u9FFF\u3400-\u4DBF]/,
    japanese: /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/,
    korean: /[\uAC00-\uD7AF\u1100-\u11FF]/,
    cyrillic: /[\u0400-\u04FF]/,
    greek: /[\u0370-\u03FF]/,
    thai: /[\u0E00-\u0E7F]/,
    latin: /[A-Za-z\u00C0-\u024F]/
};

// RTL scripts
const RTL_SCRIPTS = ['arabic', 'hebrew'];

export interface ScriptInfo {
    script: string;
    isRTL: boolean;
    percentage: number;
}

export interface WordScriptInfo {
    word: string;
    script: string;
    isRTL: boolean;
    start: number;
    end: number;
}

export interface CodeSwitchingResult {
    hasCodeSwitching: boolean;
    primaryScript: string;
    primaryLanguage: string;
    scripts: ScriptInfo[];
    wordScripts: WordScriptInfo[];
    mixedSegments: number; // Number of segments with mixed scripts
}

/**
 * Detect the script of a single character
 */
function detectCharScript(char: string): string {
    for (const [script, regex] of Object.entries(SCRIPT_RANGES)) {
        if (regex.test(char)) {
            return script;
        }
    }
    return 'unknown';
}

/**
 * Detect the dominant script of a word
 */
export function detectWordScript(word: string): string {
    const scriptCounts: Record<string, number> = {};

    for (const char of word) {
        const script = detectCharScript(char);
        if (script !== 'unknown') {
            scriptCounts[script] = (scriptCounts[script] || 0) + 1;
        }
    }

    let maxScript = 'latin';
    let maxCount = 0;

    for (const [script, count] of Object.entries(scriptCounts)) {
        if (count > maxCount) {
            maxScript = script;
            maxCount = count;
        }
    }

    return maxScript;
}

/**
 * Check if a script is RTL
 */
export function isScriptRTL(script: string): boolean {
    return RTL_SCRIPTS.includes(script);
}

/**
 * Detect code-switching in word timestamps
 */
export function detectCodeSwitching(
    wordTimestamps: {
        segments: Array<{
            words: Array<{
                word: string;
                start: number;
                end: number;
            }>;
        }>;
    }
): CodeSwitchingResult {
    const scriptCounts: Record<string, number> = {};
    const wordScripts: WordScriptInfo[] = [];
    let mixedSegments = 0;

    for (const segment of wordTimestamps.segments) {
        const segmentScripts = new Set<string>();

        for (const word of segment.words) {
            const script = detectWordScript(word.word);
            scriptCounts[script] = (scriptCounts[script] || 0) + 1;
            segmentScripts.add(script);

            wordScripts.push({
                word: word.word,
                script,
                isRTL: isScriptRTL(script),
                start: word.start,
                end: word.end
            });
        }

        // Check if segment has mixed scripts (excluding unknown)
        const significantScripts = [...segmentScripts].filter(s => s !== 'unknown');
        if (significantScripts.length > 1) {
            mixedSegments++;
        }
    }

    // Find primary script
    let primaryScript = 'latin';
    let maxCount = 0;
    const totalWords = Object.values(scriptCounts).reduce((a, b) => a + b, 0);

    for (const [script, count] of Object.entries(scriptCounts)) {
        if (count > maxCount) {
            primaryScript = script;
            maxCount = count;
        }
    }

    // Build script info array
    const scripts: ScriptInfo[] = Object.entries(scriptCounts).map(([script, count]) => ({
        script,
        isRTL: isScriptRTL(script),
        percentage: totalWords > 0 ? (count / totalWords) * 100 : 0
    })).sort((a, b) => b.percentage - a.percentage);

    // Determine primary language from script
    const scriptToLanguage: Record<string, string> = {
        arabic: 'ar',
        hebrew: 'he',
        devanagari: 'hi',
        chinese: 'zh',
        japanese: 'ja',
        korean: 'ko',
        cyrillic: 'ru',
        greek: 'el',
        thai: 'th',
        latin: 'en'
    };

    return {
        hasCodeSwitching: scripts.length > 1 && scripts[1]?.percentage > 10,
        primaryScript,
        primaryLanguage: scriptToLanguage[primaryScript] || 'en',
        scripts,
        wordScripts,
        mixedSegments
    };
}

/**
 * Apply Unicode BiDi algorithm markers for proper rendering
 * Wraps text segments with appropriate directional markers
 */
export function applyBiDiMarkers(text: string, forceDirection?: 'ltr' | 'rtl'): string {
    // Unicode directional markers
    const LRM = '\u200E'; // Left-to-Right Mark
    const RLM = '\u200F'; // Right-to-Left Mark
    const LRE = '\u202A'; // Left-to-Right Embedding
    const RLE = '\u202B'; // Right-to-Left Embedding
    const PDF = '\u202C'; // Pop Directional Formatting
    const LRI = '\u2066'; // Left-to-Right Isolate
    const RLI = '\u2067'; // Right-to-Left Isolate
    const PDI = '\u2069'; // Pop Directional Isolate

    if (forceDirection === 'ltr') {
        return `${LRI}${text}${PDI}`;
    }

    if (forceDirection === 'rtl') {
        return `${RLI}${text}${PDI}`;
    }

    // Auto mode: wrap mixed content in isolates
    const words = text.split(/(\s+)/);
    let result = '';

    for (const word of words) {
        if (/^\s+$/.test(word)) {
            result += word;
            continue;
        }

        const script = detectWordScript(word);
        const wordIsRTL = isScriptRTL(script);

        if (wordIsRTL) {
            result += `${RLI}${word}${PDI}`;
        } else if (script !== 'unknown') {
            result += `${LRI}${word}${PDI}`;
        } else {
            result += word;
        }
    }

    return result;
}

/**
 * Get recommended font size multiplier for different scripts
 * Some scripts (like Arabic/Devanagari) need larger sizes for readability
 */
export function getScriptFontSizeMultiplier(script: string): number {
    const multipliers: Record<string, number> = {
        arabic: 1.15,      // Arabic script benefits from larger size
        devanagari: 1.1,   // Hindi needs slightly larger
        chinese: 1.0,      // CJK is usually well-sized
        japanese: 1.0,
        korean: 1.0,
        hebrew: 1.1,
        thai: 1.1,
        latin: 1.0,
        cyrillic: 1.0,
        greek: 1.0
    };

    return multipliers[script] || 1.0;
}

/**
 * Get caption alignment based on primary script
 */
export function getCaptionAlignment(primaryScript: string): 'left' | 'center' | 'right' {
    // RTL scripts traditionally right-align, but center works for captions
    if (isScriptRTL(primaryScript)) {
        return 'center'; // Center works better for captions in RTL too
    }
    return 'center';
}

/**
 * Segment text into directional runs for complex BiDi handling
 */
export function segmentByDirection(text: string): Array<{ text: string; direction: 'ltr' | 'rtl' }> {
    const segments: Array<{ text: string; direction: 'ltr' | 'rtl' }> = [];
    let currentSegment = '';
    let currentDirection: 'ltr' | 'rtl' | null = null;

    for (const char of text) {
        const script = detectCharScript(char);
        const charDirection = isScriptRTL(script) ? 'rtl' : 'ltr';

        if (script === 'unknown' || /\s/.test(char)) {
            // Neutral character - add to current segment
            currentSegment += char;
        } else if (currentDirection === null || currentDirection === charDirection) {
            currentDirection = charDirection;
            currentSegment += char;
        } else {
            // Direction change - save current segment and start new one
            if (currentSegment && currentDirection) {
                segments.push({ text: currentSegment, direction: currentDirection });
            }
            currentSegment = char;
            currentDirection = charDirection;
        }
    }

    // Don't forget the last segment
    if (currentSegment && currentDirection) {
        segments.push({ text: currentSegment, direction: currentDirection });
    }

    return segments;
}
