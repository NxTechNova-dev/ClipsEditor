/**
 * Transliteration Service
 * 
 * Uses LLM to convert non-Latin scripts to Roman/Latin letters.
 * Supports Arabic, Urdu, Hindi, and other scripts.
 */

import { prisma } from '@/lib/prisma';

// Language code to language name mapping for prompts
const LANGUAGE_NAMES: Record<string, string> = {
    ar: 'Arabic',
    ur: 'Urdu',
    hi: 'Hindi',
    fa: 'Persian/Farsi',
    he: 'Hebrew',
    zh: 'Chinese (Pinyin)',
    ja: 'Japanese (Romaji)',
    ko: 'Korean (Romanized)',
    ru: 'Russian',
    el: 'Greek',
    th: 'Thai',
    bn: 'Bengali'
};

interface TransliterationResult {
    original: string;
    romanized: string;
    language: string;
}

interface WordTransliteration {
    originalWord: string;
    romanizedWord: string;
    start: number;
    end: number;
}

/**
 * Transliterate a single text string to Roman letters using LLM
 */
export async function transliterateText(
    text: string,
    languageCode: string
): Promise<TransliterationResult> {
    const languageName = LANGUAGE_NAMES[languageCode] || languageCode;

    // Get the default text model from AppSettings
    const appSettings = await prisma.appSettings.findFirst();
    const modelId = appSettings?.defaultTextModel || 'google/gemini-2.0-flash-exp:free';

    // Get OpenRouter provider - the defaultTextModel is typically an OpenRouter model
    const openRouterProvider = await prisma.aiProvider.findFirst({
        where: { slug: 'openrouter' }
    });

    if (!openRouterProvider?.apiKey) {
        console.warn('[Transliteration] No OpenRouter API key found, returning original text');
        return { original: text, romanized: text, language: languageCode };
    }

    const prompt = `You are a transliteration expert. Convert the following ${languageName} text to Roman/Latin letters (transliteration, NOT translation).

Rules:
1. Keep the meaning exactly the same - just change the script
2. Use standard romanization conventions for ${languageName}
3. For Arabic/Urdu: use common romanization (e.g., "السلام علیکم" → "As-salamu alaykum")
4. For Hindi: use IAST or common romanization (e.g., "नमस्ते" → "Namaste")
5. Preserve punctuation and numbers
6. Return ONLY the romanized text, nothing else

Text to transliterate:
${text}`;

    try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${openRouterProvider.apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://editur.ai',
                'X-Title': 'Editur Transliteration'
            },
            body: JSON.stringify({
                model: modelId,
                messages: [
                    { role: 'user', content: prompt }
                ],
                max_tokens: Math.max(text.length * 3, 500), // Allow for expansion
                temperature: 0.1 // Low temperature for consistent output
            })
        });

        if (!response.ok) {
            const error = await response.text();
            console.error('[Transliteration] API error:', error);
            return { original: text, romanized: text, language: languageCode };
        }

        const data = await response.json();
        const romanized = data.choices?.[0]?.message?.content?.trim() || text;

        console.log(`[Transliteration] ${languageCode}: "${text.substring(0, 30)}..." → "${romanized.substring(0, 30)}..."`);

        return {
            original: text,
            romanized: romanized,
            language: languageCode
        };
    } catch (error) {
        console.error('[Transliteration] Failed:', error);
        return { original: text, romanized: text, language: languageCode };
    }
}

/**
 * Transliterate word timestamps for captions
 * Preserves timing information while romanizing the text
 */
export async function transliterateWordTimestamps(
    wordTimestamps: {
        text: string;
        segments: Array<{
            id: number;
            start: number;
            end: number;
            text: string;
            words: Array<{
                word: string;
                start: number;
                end: number;
            }>;
        }>;
    },
    languageCode: string
): Promise<typeof wordTimestamps> {
    // Check if language needs transliteration
    const needsTranslit = ['ar', 'ur', 'hi', 'fa', 'he', 'zh', 'ja', 'ko', 'ru', 'el', 'th', 'bn'].includes(languageCode);

    if (!needsTranslit) {
        return wordTimestamps;
    }

    console.log(`[Transliteration] Processing ${wordTimestamps.segments.length} segments for ${languageCode}`);

    // Collect all words for batch processing
    const allWords = wordTimestamps.segments.flatMap(seg => seg.words.map(w => w.word));
    const uniqueWords = [...new Set(allWords)];

    // Transliterate all unique words in one batch
    const wordBatch = uniqueWords.join('\n');
    const result = await transliterateText(wordBatch, languageCode);

    // Create mapping from original to romanized
    const romanizedWords = result.romanized.split('\n');
    const wordMap: Record<string, string> = {};
    uniqueWords.forEach((word, idx) => {
        wordMap[word] = romanizedWords[idx]?.trim() || word;
    });

    // Apply romanization to all words
    const romanizedTimestamps = {
        text: result.romanized.replace(/\n/g, ' '),
        segments: wordTimestamps.segments.map(segment => ({
            ...segment,
            text: segment.words.map(w => wordMap[w.word] || w.word).join(' '),
            words: segment.words.map(word => ({
                ...word,
                word: wordMap[word.word] || word.word
            }))
        }))
    };

    console.log(`[Transliteration] Completed: ${uniqueWords.length} unique words processed`);

    return romanizedTimestamps;
}

/**
 * Get both native and romanized versions of word timestamps
 */
export async function getDualScriptTimestamps(
    wordTimestamps: {
        text: string;
        segments: Array<{
            id: number;
            start: number;
            end: number;
            text: string;
            words: Array<{
                word: string;
                start: number;
                end: number;
            }>;
        }>;
    },
    languageCode: string
): Promise<{
    native: typeof wordTimestamps;
    roman: typeof wordTimestamps;
}> {
    const romanized = await transliterateWordTimestamps(wordTimestamps, languageCode);

    return {
        native: wordTimestamps,
        roman: romanized
    };
}
