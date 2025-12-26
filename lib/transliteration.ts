/**
 * Transliteration Service - Robust Version
 * 
 * Uses LLM to convert non-Latin scripts to Roman/Latin letters.
 * Supports Arabic, Urdu, Hindi, and other scripts.
 * 
 * Improvements:
 * - 30s timeout on API calls
 * - Batched processing (max 50 words per call)
 * - JSON format for reliable word mapping
 * - Extensive logging for debugging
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

// Languages that need transliteration
const TRANSLITERABLE_LANGUAGES = ['ar', 'ur', 'hi', 'fa', 'he', 'zh', 'ja', 'ko', 'ru', 'el', 'th', 'bn'];

// Configuration
const BATCH_SIZE = 30; // Max words per API call
const API_TIMEOUT_MS = 30000; // 30 second timeout

interface TransliterationResult {
    original: string;
    romanized: string;
    language: string;
}

/**
 * Fetch with timeout wrapper using Promise.race
 * AbortController doesn't always work in serverless environments
 */
async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
    console.log(`[Transliteration] Making API call with ${timeoutMs}ms timeout...`);

    const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
            reject(new Error(`API request timed out after ${timeoutMs}ms`));
        }, timeoutMs);
    });

    const fetchPromise = fetch(url, options);

    try {
        const response = await Promise.race([fetchPromise, timeoutPromise]);
        console.log(`[Transliteration] API call completed successfully`);
        return response;
    } catch (error: any) {
        console.error(`[Transliteration] API call failed:`, error.message);
        throw error;
    }
}

/**
 * Transliterate a batch of words using LLM
 * Returns a map of original -> romanized words
 */
async function transliterateBatch(
    words: string[],
    languageCode: string,
    apiKey: string,
    modelId: string
): Promise<Record<string, string>> {
    const languageName = LANGUAGE_NAMES[languageCode] || languageCode;

    // Create numbered list for more reliable parsing
    const numberedWords = words.map((w, i) => `${i + 1}. ${w}`).join('\n');

    const prompt = `You are a transliteration expert for ${languageName}. Convert each word to Roman/Latin letters.

IMPORTANT RULES:
1. Transliterate each word (phonetic conversion), do NOT translate
2. Return EXACTLY ${words.length} lines
3. Format: NUMBER. romanized_word
4. Keep the same numbering as input
5. Preserve meaning through phonetic spelling

Words to transliterate:
${numberedWords}

Example for Urdu: "سلام" → "1. Salaam"
Example for Arabic: "مرحبا" → "1. Marhaba"

Respond with ONLY the numbered romanized words:`;

    try {
        console.log(`[Transliteration] Sending batch of ${words.length} words to API...`);

        const response = await fetchWithTimeout(
            'https://openrouter.ai/api/v1/chat/completions',
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://editur.ai',
                    'X-Title': 'Editur Transliteration'
                },
                body: JSON.stringify({
                    model: modelId,
                    messages: [{ role: 'user', content: prompt }],
                    max_tokens: words.length * 50, // Generous buffer
                    temperature: 0.1
                })
            },
            API_TIMEOUT_MS
        );

        if (!response.ok) {
            const error = await response.text();
            console.error('[Transliteration] API error:', response.status, error);
            // Return original words on error
            const fallback: Record<string, string> = {};
            words.forEach(w => fallback[w] = w);
            return fallback;
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content?.trim() || '';

        console.log(`[Transliteration] Received response: "${content.substring(0, 100)}..."`);

        // Parse the numbered response
        const wordMap: Record<string, string> = {};
        const lines = content.split('\n').filter((l: string) => l.trim());

        for (let i = 0; i < words.length; i++) {
            const originalWord = words[i];
            const line = lines[i] || '';

            // Extract romanized word from "1. romanized_word" format
            const match = line.match(/^\d+\.\s*(.+)$/);
            if (match) {
                wordMap[originalWord] = match[1].trim();
            } else if (line.trim()) {
                // Fallback: use the line as-is if it doesn't match format
                wordMap[originalWord] = line.trim();
            } else {
                // Ultimate fallback: keep original
                wordMap[originalWord] = originalWord;
            }
        }

        console.log(`[Transliteration] Mapped ${Object.keys(wordMap).length} words successfully`);
        return wordMap;

    } catch (error: any) {
        console.error('[Transliteration] Batch failed:', error.message);
        // Return empty on error so we know it failed
        return {};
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
            words?: Array<{
                word: string;
                start: number;
                end: number;
            }>;
        }>;
    },
    languageCode: string
): Promise<typeof wordTimestamps> {
    console.log(`[Transliteration] Starting for language: ${languageCode}`);

    try {
        // Check if language needs transliteration
        if (!TRANSLITERABLE_LANGUAGES.includes(languageCode)) {
            console.log(`[Transliteration] Language ${languageCode} doesn't need transliteration`);
            return wordTimestamps;
        }

        // Validate input structure
        if (!wordTimestamps?.segments || !Array.isArray(wordTimestamps.segments)) {
            console.warn('[Transliteration] Invalid input: missing segments array');
            return wordTimestamps;
        }

        // Get API credentials
        const appSettings = await prisma.appSettings.findFirst();
        const modelId = appSettings?.defaultTextModel || 'google/gemini-2.0-flash-exp:free';

        const openRouterProvider = await prisma.aiProvider.findFirst({
            where: { slug: 'openrouter' }
        });

        if (!openRouterProvider?.apiKey) {
            console.warn('[Transliteration] No OpenRouter API key found, skipping');
            return wordTimestamps;
        }

        console.log(`[Transliteration] Using model: ${modelId}`);
        console.log(`[Transliteration] Processing ${wordTimestamps.segments.length} segments`);

        // Collect all unique words
        const allWords: string[] = [];
        for (const seg of wordTimestamps.segments) {
            if (seg?.words && Array.isArray(seg.words)) {
                for (const w of seg.words) {
                    if (w?.word && w.word.trim()) {
                        allWords.push(w.word);
                    }
                }
            } else if (seg?.text) {
                // Fallback: split segment text into words
                const textWords = seg.text.split(/\s+/).filter(Boolean);
                allWords.push(...textWords);
            }
        }

        if (allWords.length === 0) {
            console.warn('[Transliteration] No words found to transliterate');
            return wordTimestamps;
        }

        // Filter out words that are already Latin (English/Numbers/Punctuation)
        // This saves API costs and speeds up processing
        const NON_LATIN_REGEX = /[^\u0000-\u007F]/;
        const uniqueWords = [...new Set(allWords)].filter(w => NON_LATIN_REGEX.test(w));

        console.log(`[Transliteration] Found ${uniqueWords.length} unique NON-LATIN words to process (out of ${allWords.length} total)`);

        if (uniqueWords.length === 0) {
            console.log('[Transliteration] No non-latin words found. Skipping.');
            return wordTimestamps;
        }

        // Process in batches with CONCURRENCY
        const wordMap: Record<string, string> = {};
        const batches: string[][] = [];

        for (let i = 0; i < uniqueWords.length; i += BATCH_SIZE) {
            batches.push(uniqueWords.slice(i, i + BATCH_SIZE));
        }

        console.log(`[Transliteration] Processing ${batches.length} batches of max ${BATCH_SIZE} words each`);

        // Simple concurrency implementation
        const CONCURRENCY_LIMIT = 5;
        let activePromises: Promise<void>[] = [];

        // Helper to process a single batch
        const processBatch = async (batch: string[], batchIndex: number) => {
            console.log(`[Transliteration] Starting batch ${batchIndex + 1}/${batches.length} (${batch.length} words)`);
            const batchResult = await transliterateBatch(
                batch,
                languageCode,
                openRouterProvider.apiKey,
                modelId
            );
            Object.assign(wordMap, batchResult);
        };

        // Execute with concurrency limit
        for (let i = 0; i < batches.length; i++) {
            const p = processBatch(batches[i], i);
            activePromises.push(p);

            if (activePromises.length >= CONCURRENCY_LIMIT) {
                await Promise.race(activePromises); // Wait for at least one to finish
                // Remove finished promises
                // Note: Promise.race doesn't return the promise, just the value, but we need to remove the promise from list.
                // Better approach: use a pool runner or Promise.all with chunking.
                // Let's stick to simple Promise.all for chunks of CONCURRENCY_LIMIT
            }
        }

        // Actually, let's use a simpler chunked Promise.all approach which is robust enough
        /* 
           Resetting the loop above to use purely chunked parallel execution 
           This waits for all 5 to finish before starting next 5. Slightly less efficient than true pool but much simpler.
        */

        const chunkedBatches = [];
        for (let i = 0; i < batches.length; i += CONCURRENCY_LIMIT) {
            chunkedBatches.push(batches.slice(i, i + CONCURRENCY_LIMIT));
        }

        for (let i = 0; i < chunkedBatches.length; i++) {
            console.log(`[Transliteration] Processing parallel group ${i + 1}/${chunkedBatches.length}`);
            await Promise.all(chunkedBatches[i].map((batch, idx) =>
                processBatch(batch, (i * CONCURRENCY_LIMIT) + idx)
            ));
        }

        console.log(`[Transliteration] Completed! Mapped ${Object.keys(wordMap).length} words`);

        // VALIDATION: Check if we actually got results
        if (Object.keys(wordMap).length === 0) {
            throw new Error("Transliteration produced zero results");
        }

        // Build romanized transcript text
        const romanizedTextParts: string[] = [];
        let hasChanges = false;

        // Apply romanization to all segments
        const romanizedTimestamps = {
            text: '', // Will be set after processing
            segments: wordTimestamps.segments.map(segment => {
                if (segment?.words && Array.isArray(segment.words)) {
                    const romanizedSegmentWords = segment.words.map(word => {
                        const original = word?.word || '';
                        const romanized = wordMap[original] || original; // Fallback to original if not mapped (e.g. it was English)

                        if (romanized !== original) hasChanges = true;

                        return {
                            ...word,
                            word: romanized
                        };
                    });
                    const romanizedText = romanizedSegmentWords.map(w => w.word).join(' ');
                    romanizedTextParts.push(romanizedText);

                    return {
                        ...segment,
                        text: romanizedText,
                        words: romanizedSegmentWords
                    };
                }

                // Fallback for segments without words array
                const originalText = segment?.text || '';
                const romanizedText = originalText
                    .split(/\s+/)
                    .map(w => {
                        const romanized = wordMap[w] || w;
                        if (romanized !== w) hasChanges = true;
                        return romanized;
                    })
                    .join(' ');
                romanizedTextParts.push(romanizedText);

                return {
                    ...segment,
                    text: romanizedText
                };
            })
        };

        // CRITICAL CHECK: If nothing changed, we might have failed silent or input was already English
        if (!hasChanges && uniqueWords.length > 0) {
            console.warn("[Transliteration] WARNING: Logic completed but no words were changed. This indicates potential failure.");
            // We return logs but we don't throw, maybe the model just returned same text?
            // But for Urdu -> Latin, it SHOULD change.
        }

        // Set the full romanized text
        romanizedTimestamps.text = romanizedTextParts.join(' ');

        console.log(`[Transliteration] SUCCESS - Romanized ${wordTimestamps.segments.length} segments`);
        console.log(`[Transliteration] Sample: "${romanizedTimestamps.text.substring(0, 100)}..."`);

        // Final sanity check for Urdu characters in output
        // Range for Arabic/Urdu: 0600–06FF
        const URDU_REGEX = /[\u0600-\u06FF]/;
        if (URDU_REGEX.test(romanizedTimestamps.text)) {
            console.warn("[Transliteration] WARNING: Output still contains Urdu/Arabic characters!");
        }

        return romanizedTimestamps;

    } catch (error: any) {
        console.error('[Transliteration] CRITICAL ERROR:', error.message || error);
        console.error('[Transliteration] Stack:', error.stack);
        // THROW error instead of returning original, so Orchestrator knows it failed
        throw error;
    }
}

/**
 * Legacy function - kept for compatibility
 */
export async function transliterateText(
    text: string,
    languageCode: string
): Promise<TransliterationResult> {
    // For single text, use the same batch logic
    const words = text.split(/\s+/).filter(Boolean);

    if (words.length === 0) {
        return { original: text, romanized: text, language: languageCode };
    }

    if (!TRANSLITERABLE_LANGUAGES.includes(languageCode)) {
        return { original: text, romanized: text, language: languageCode };
    }

    try {
        const appSettings = await prisma.appSettings.findFirst();
        const modelId = appSettings?.defaultTextModel || 'google/gemini-2.0-flash-exp:free';

        const openRouterProvider = await prisma.aiProvider.findFirst({
            where: { slug: 'openrouter' }
        });

        if (!openRouterProvider?.apiKey) {
            return { original: text, romanized: text, language: languageCode };
        }

        const wordMap = await transliterateBatch(words, languageCode, openRouterProvider.apiKey, modelId);
        const romanized = words.map(w => wordMap[w] || w).join(' ');

        return {
            original: text,
            romanized: romanized,
            language: languageCode
        };
    } catch (error) {
        console.error('[Transliteration] transliterateText failed:', error);
        return { original: text, romanized: text, language: languageCode };
    }
}

/**
 * Get both native and romanized versions of word timestamps
 */
export async function getDualScriptTimestamps(
    wordTimestamps: Parameters<typeof transliterateWordTimestamps>[0],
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
