import fontkit from 'fontkit';
import path from 'path';
import fs from 'fs';

// Cache loaded fonts to avoid IO on every request
const fontCache = new Map<string, any>();

type FontMetrics = {
    width: number;
    height: number;
    ascent: number;
    descent: number;
};

export class TextMeasurementService {
    /**
     * Loads a font from the public/fonts directory
     * @param fontName The filename of the font (e.g., 'TheBoldFont.ttf')
     */
    static getFont(fontName: string) {
        if (fontCache.has(fontName)) {
            return fontCache.get(fontName);
        }

        try {
            // Heuristic map for preset font names to actual filenames
            const fontMap: Record<string, string> = {
                'The Bold Font': 'TheBoldFont.ttf', // Assumption
                'Montserrat': 'Montserrat-Bold.ttf',
                'Roboto': 'Roboto-Regular.ttf',
                'Poppins': 'Poppins-Bold.ttf', // Usually bold for captions
                'Bangers': 'Bangers-Regular.ttf',
                'Permanent Marker': 'PermanentMarker-Regular.ttf',
                // Add more mappings as needed based on the presets
            };

            const filename = fontMap[fontName] || fontName;

            // Try multiple paths
            const pathsToTry = [
                path.join(process.cwd(), 'public', 'fonts', filename),
                path.join(process.cwd(), 'public', 'fonts', `${filename}.ttf`),
                path.join(process.cwd(), 'public', 'fonts', filename.replace(' ', '-'))
            ];

            let fontPath = '';
            for (const p of pathsToTry) {
                if (fs.existsSync(p)) {
                    fontPath = p;
                    break;
                }
            }

            if (!fontPath) {
                console.warn(`Font file not found for ${fontName}, attempting fallback to Montserrat-Bold`);
                fontPath = path.join(process.cwd(), 'public', 'fonts', 'Montserrat-Bold.ttf');
            }

            if (fs.existsSync(fontPath)) {
                const font = fontkit.openSync(fontPath);
                fontCache.set(fontName, font);
                return font;
            }

            return null;
        } catch (e) {
            console.error(`Error loading font ${fontName}:`, e);
            return null;
        }
    }

    /**
     * Measures text width and dimensions
     */
    static measureText(text: string, fontName: string, fontSize: number): FontMetrics {
        const font = this.getFont(fontName);

        // Default metrics if font fails to load
        if (!font) {
            // Rough estimation: 0.6 * fontSize * length
            return {
                width: text.length * fontSize * 0.6,
                height: fontSize,
                ascent: fontSize * 0.8,
                descent: fontSize * 0.2
            };
        }

        const run = font.layout(text);

        // fontkit units need to be scaled to fontSize
        const scale = fontSize / font.unitsPerEm;
        const width = run.advanceWidth * scale;
        const ascent = font.ascent * scale;
        const descent = Math.abs(font.descent * scale);
        const height = (font.ascent - font.descent) * scale; // Total line height

        return { width, height, ascent, descent };
    }

    /**
     * Generates an ASS vector path for a rounded rectangle
     * ASS Vector commands:
     * m x y: Move to
     * l x y: Line to
     * b x1 y1 x2 y2 x3 y3: Cubic Bezier Curve
     */
    static generateRoundedBoxPath(width: number, height: number, radius: number): string {
        // Clamp radius
        const r = Math.min(radius, width / 2, height / 2);
        const w = width;
        const h = height;

        // Control point offset for 90-degree bezier arc approximation: r * (4/3)*tan(pi/8) approx 0.55228475
        const k = r * 0.55228475;

        // ASS Draw commands are relative to 0,0 start
        // Start top-left straight segment
        return [
            `m ${r} 0`,                    // Start after top-left corner
            `l ${w - r} 0`,                // Top edge
            `b ${w - r + k} 0 ${w} ${r - k} ${w} ${r}`, // Top-right corner
            `l ${w} ${h - r}`,             // Right edge
            `b ${w} ${h - r + k} ${w - r + k} ${h} ${w - r} ${h}`, // Bottom-right corner
            `l ${r} ${h}`,                 // Bottom edge
            `b ${r - k} ${h} 0 ${h - r + k} 0 ${h - r}`, // Bottom-left corner
            `l 0 ${r}`,                    // Left edge
            `b 0 ${r - k} ${r - k} 0 ${r} 0` // Top-left corner
        ].join(' ');
    }
}
