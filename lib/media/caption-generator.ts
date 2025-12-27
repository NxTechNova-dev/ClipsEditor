import { CaptionPreset } from '@/components/edit/EditSection';
import { TextMeasurementService } from './text-measurement';
import { getFontConfig, isRTL } from '@/lib/fonts';
import { getScriptFontSizeMultiplier, detectWordScript } from '@/lib/language-utils';

interface Word {
    word: string;
    start: number;
    end: number;
}

interface Segment {
    id: number;
    start: number;
    end: number;
    text: string;
    words: Word[];
}

interface WordTimestamps {
    text: string;
    segments: Segment[];
}

// Reuse helpers from subtitleUtils
function convertHexToASSColor(hex: string, opacity = 1): string {
    try {
        hex = hex.replace('#', '');
        if (hex.length !== 6) hex = '000000';

        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);

        if (isNaN(r) || isNaN(g) || isNaN(b)) return '&H00000000';

        const alpha = Math.round((1 - opacity) * 255)
            .toString(16)
            .padStart(2, '0')
            .toUpperCase();

        const rHex = r.toString(16).padStart(2, '0').toUpperCase();
        const gHex = g.toString(16).padStart(2, '0').toUpperCase();
        const bHex = b.toString(16).padStart(2, '0').toUpperCase();

        return `&H${alpha}${bHex}${gHex}${rHex}`;
    } catch (error) {
        return '&H00000000';
    }
}

function formatAssTime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    const cs = Math.floor((seconds % 1) * 100);
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${cs.toString().padStart(2, '0')}`;
}

function calculateVerticalPosition(marginY: number, videoHeight: number): number {
    const center = videoHeight / 2;
    // maxOffset should probably be proportional to height? e.g. 40% of height
    const maxOffset = videoHeight * 0.45;
    return Math.round(center + (marginY / 100) * maxOffset);
}

// Helper to replace template variables
function replaceVariables(text: string, metadata?: ClipMetadata): string {
    if (!text || !metadata) return text || '';
    return text
        .replace(/{title}/g, metadata.title || '')
        .replace(/{hook}/g, metadata.hook || '')
        .replace(/{highlights}/g, metadata.highlights || '');
}

export interface ClipMetadata {
    title?: string;
    hook?: string;
    highlights?: string;
}

export function generateASS(
    wordTimestamps: WordTimestamps,
    preset: CaptionPreset,
    width: number = 1080,
    height: number = 1920,
    metadata?: ClipMetadata,
    clipStartTime: number = 0, // Offset to subtract from timestamps for clips
    language: string = 'en' // Language code for font and RTL support
): string {
    // Auto-detect script from content to handle Romanized text (e.g. Urdu in Latin script)
    // This overrides the language-based defaults if the actual text is Latin
    let actualScript = 'unknown';
    if (wordTimestamps?.segments?.length > 0) {
        const sampleText = wordTimestamps.segments.slice(0, 3).map(s => s.text).join(' ');
        actualScript = detectWordScript(sampleText);
    }

    // specific check: If language is RTL but text is Latin, force LTR
    const isRomanized = ['ar', 'ur', 'fa', 'he'].includes(language) && actualScript === 'latin';

    // Get font configuration based on language (or 'en' if romanized)
    const effectiveLanguage = isRomanized ? 'en' : language;
    const fontConfig = getFontConfig(effectiveLanguage);
    const languageIsRTL = isRTL(effectiveLanguage);

    // Use language font if preset doesn't specify one, or if language requires special font
    const presetFontName = preset.fontFamily?.split(',')[0].trim();
    const needsLanguageFont = !isRomanized && ['ar', 'ur', 'hi', 'he', 'fa', 'zh', 'ja', 'ko'].includes(language);
    const fontName = needsLanguageFont ? fontConfig.fontFamily : (presetFontName || fontConfig.fontFamily);

    const isHighQuality = preset.renderQuality === 'HIGH';

    // Smart font sizing: adjust size based on script for better readability
    const scriptName = isRomanized ? 'latin' : (
        language === 'ar' || language === 'ur' ? 'arabic' :
            language === 'hi' ? 'devanagari' :
                language === 'he' ? 'hebrew' : 'latin'
    );
    const fontSizeMultiplier = getScriptFontSizeMultiplier(scriptName);

    console.log(`[CaptionGenerator] Language: ${language} (Effective: ${effectiveLanguage}), Script: ${scriptName}, RTL: ${languageIsRTL}, Font: ${fontName}`);

    // Colors
    const primaryColor = convertHexToASSColor(preset.textColor || preset.color);
    const secondaryColor = convertHexToASSColor(preset.highlightColor || '#FFFF00');
    const outlineColor = preset.textOutline
        ? convertHexToASSColor(preset.outlineColor || '#000000')
        : convertHexToASSColor('#000000', 0);

    // Background
    let bgColorHex = preset.bgColor || '#000000';
    if (preset.backgroundColor) bgColorHex = preset.backgroundColor;
    const bgOpacity = preset.bgOpacity || 0;
    const backColor = convertHexToASSColor(bgColorHex, bgOpacity);

    // Highlight Background
    let highlightBgColor = '&H00000000';
    if (preset.highlightBgColor && preset.highlightBgColor !== 'transparent') {
        const opacity = preset.highlightBgOpacity !== undefined ? preset.highlightBgOpacity : 1;
        highlightBgColor = convertHexToASSColor(preset.highlightBgColor, opacity);
    }

    // Styles
    const bold = preset.fontWeight === 'bold' ? '-1' : '0'; // ASS uses -1 for true
    const shadow = preset.textShadow ? '1' : '0';
    const fontSize = preset.fontSize || 24;
    const scale = preset.scale || 1.0;

    // Width-based scaling to match preview (WYSIWYG)
    // Preview uses: baseScaleFactor=0.4, referenceWidth=400
    // Formula: fontSize * 0.4 * (videoWidth / 400) * scale
    // For 1080p: 0.4 * (1080/400) = 1.08
    const baseScaleFactor = 0.4;
    const referenceWidth = 400;
    const widthScaleFactor = baseScaleFactor * (width / referenceWidth);

    // Apply smart font sizing for non-Latin scripts (Arabic/Hindi need larger fonts)
    const scaledFontSize = Math.round(fontSize * widthScaleFactor * scale * fontSizeMultiplier);
    const letterSpacing = preset.letterSpacing || 0;

    // High Quality Vector Logic Setup
    // If High Quality, we use a different BorderStyle (1) and manually draw backgrounds
    // If Standard, we rely on BorderStyle 3 (Opaque Box) if needed
    const useBgBox = bgOpacity > 0;
    let borderStyle = useBgBox ? 3 : 1;
    if (preset.textOutline) borderStyle = 1;

    // Outline Width
    let outlineWidth = 0;
    if (preset.textOutline) {
        outlineWidth = preset.outlineWidth ? Math.min(preset.outlineWidth * 3, 10) : 3;
    }

    // Header
    let ass = `[Script Info]
; Script generated by EDITUR V2 (HQ)
ScriptType: v4.00+
PlayResX: ${width}
PlayResY: ${height}
ScaledBorderAndShadow: yes
YCbCr Matrix: None

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
`;

    // Define Styles
    // Default (Regular words)
    ass += `Style: Default,${fontName},${scaledFontSize},${primaryColor},${secondaryColor},${outlineColor},${backColor},${bold},0,0,0,100,100,${letterSpacing},0,${borderStyle},${outlineWidth},${shadow},5,10,10,${Math.abs(preset.marginY || 0)},1\n`;

    // WordHighlight (Color only)
    // If HQ, we handle styling manually in events, but keep style for fallback
    ass += `Style: WordHighlight,${fontName},${Math.round(scaledFontSize * (preset.highlightScale || 1.1))},${secondaryColor},${secondaryColor},${outlineColor},${backColor},${bold},0,0,0,100,100,${letterSpacing},0,${borderStyle},${outlineWidth},${shadow},5,10,10,${Math.abs(preset.marginY || 0)},1\n`;

    // BgHighlight (Box)
    // Standard mode uses BorderStyle 3
    if (!isHighQuality && preset.highlightBgColor && preset.highlightBgColor !== 'transparent') {
        ass += `Style: BgHighlight,${fontName},${scaledFontSize},${secondaryColor},${secondaryColor},${highlightBgColor},${highlightBgColor},${bold},0,0,0,100,100,${letterSpacing},0,3,1,0,5,10,10,${Math.abs(preset.marginY || 0)},1\n`;
    }

    ass += `\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;

    if (!wordTimestamps?.segments) return ass;

    // Calculate duration for static overlays
    const lastSegment = wordTimestamps.segments[wordTimestamps.segments.length - 1];
    const totalDuration = lastSegment ? lastSegment.end + 1 : 10;
    const endTimeStr = formatAssTime(totalDuration);

    // Render Text Overlays
    if (preset.topPaddingText) {
        const text = replaceVariables(preset.topPaddingText, metadata);
        // Position at top center
        // Use Alignment 8 (Top Center) or manual \pos
        // MarginV determines how far from top
        const topMargin = 50; // default padding from top
        ass += `Dialogue: 0,0:00:00.00,${endTimeStr},Default,,0,0,0,,{\\pos(${width / 2},${topMargin})}{\\an8}${text}\n`;
    }

    if (preset.bottomPaddingText) {
        const text = replaceVariables(preset.bottomPaddingText, metadata);
        // Position at bottom center
        // Use Alignment 2 (Bottom Center)
        const bottomMargin = 50;
        ass += `Dialogue: 0,0:00:00.00,${endTimeStr},Default,,0,0,0,,{\\pos(${width / 2},${height - bottomMargin})}{\\an2}${text}\n`;
    }

    const wordsPerLine = preset.wordsPerLine || 4;
    const centerX = width / 2;

    wordTimestamps.segments.forEach(segment => {
        const words = segment.words;
        for (let i = 0; i < words.length; i += wordsPerLine) {
            const chunk = words.slice(i, i + wordsPerLine);
            if (chunk.length === 0) continue;

            // Calculate chunk total duration for static display (if we weren't doing karoake/highlighting)
            // modifying logic: For each WORD index in the chunk, we create an event

            chunk.forEach((activeWord, activeIdx) => {
                // Find chunk timeframe based on active word focus? 
                // Actually, existing logic creates a new Dialogue line for EACH word in the chunk, 
                // showing the whole chunk but highlighting the current word.

                const startTime = formatAssTime(Math.max(0, activeWord.start - clipStartTime));
                const endTime = formatAssTime(Math.max(0, activeWord.end - clipStartTime));

                if (isHighQuality && preset.highlightBgColor && preset.highlightBgColor !== 'transparent') {
                    // --- HIGH QUALITY VECTOR MODE ---
                    // Need to measure words to position background perfectly

                    let lineText = "";
                    const yPos = calculateVerticalPosition(preset.marginY || 0, height);

                    // 1. Measure total line width to calculate starting X (for centering)
                    let totalWidth = 0;
                    const wordMetrics = chunk.map(w => {
                        const m = TextMeasurementService.measureText(w.word, fontName, scaledFontSize);
                        // Add spacing
                        const space = preset.wordSpacing ? preset.wordSpacing * 10 : 10; // Approx space width
                        return { ...m, space };
                    });

                    totalWidth = wordMetrics.reduce((sum, m, idx) => sum + m.width + (idx < wordMetrics.length - 1 ? m.space : 0), 0);

                    let currentX = (width - totalWidth) / 2;

                    // 2. Build Event
                    // We need two layers: Background (0) and Text (1)

                    // Background (Only for active word)
                    const activeMetric = wordMetrics[activeIdx];
                    // Calculate active word X position
                    let activeX = currentX;
                    for (let k = 0; k < activeIdx; k++) {
                        activeX += wordMetrics[k].width + wordMetrics[k].space;
                    }

                    // Draw Vector Background
                    // Padding
                    const padX = 10;
                    const padY = 5;
                    const bgWidth = activeMetric.width + (padX * 2);
                    const bgHeight = activeMetric.height + (padY * 2);
                    const radius = preset.highlightRadius || 8;

                    const vectorPath = TextMeasurementService.generateRoundedBoxPath(bgWidth, bgHeight, radius);

                    // Position: vector origin is top-left
                    const shapeX = activeX - padX;
                    const shapeY = yPos - (activeMetric.height / 2) - padY; // Center output relative to Y pos

                    // Layer 0: Background
                    ass += `Dialogue: 0,${startTime},${endTime},Default,,0,0,0,,{\\pos(${Math.round(shapeX)},${Math.round(shapeY)})}{\\c${highlightBgColor}}{\\alpha${preset.highlightBgColor?.length === 9 ? '&H00' : '&H00'}}{\\p1}${vectorPath}{\\p0}\n`;

                    // Layer 1: Text
                    // Generate standard text line 
                    let cleanLine = "";
                    chunk.forEach((w, idx) => {
                        if (idx > 0) cleanLine += " ";
                        if (idx === activeIdx) {
                            cleanLine += `{\\c${secondaryColor}}${w.word}{\\c${primaryColor}}`;
                        } else {
                            cleanLine += w.word;
                        }
                    });

                    // Vertical pos override - Manual positioning for text layer to match background
                    if (preset.marginY !== 0) {
                        cleanLine = `{\\pos(${centerX},${calculateVerticalPosition(preset.marginY || 0, height)})}${cleanLine}`;
                    }

                    // If margins are non-zero in style, ensure explicit checks if we used \pos
                    // (Using \pos generally ignores style margins for positioning, but alignment matters)

                    ass += `Dialogue: 1,${startTime},${endTime},Default,,0,0,0,,${cleanLine}\n`;

                } else {
                    // --- STANDARD MODE ---
                    // Use standard ASS tags
                    let lineText = "";
                    chunk.forEach((w, idx) => {
                        if (idx > 0) {
                            if (preset.wordSpacing && preset.wordSpacing > 0) {
                                lineText += ` {\\h${'\\h'.repeat(Math.round(preset.wordSpacing))}}`;
                            } else {
                                lineText += " ";
                            }
                        }

                        if (idx === activeIdx) {
                            // Use BgHighlight style if bg color exists, else WordHighlight
                            // If BgHighlight defined in styles (Standard mode uses it), switch style
                            const style = (preset.highlightBgColor && preset.highlightBgColor !== 'transparent') ? 'BgHighlight' : 'WordHighlight';
                            lineText += `{\\r${style}}${w.word}{\\rDefault}`;
                        } else {
                            lineText += w.word;
                        }
                    });

                    let finalText = lineText;
                    if (preset.marginY !== 0) {
                        finalText = `{\\pos(${centerX},${calculateVerticalPosition(preset.marginY || 0, height)})}${lineText}`;
                    }

                    ass += `Dialogue: 0,${startTime},${endTime},Default,,0,0,0,,${finalText}\n`;
                }
            });
        }
    });

    return ass;
}
