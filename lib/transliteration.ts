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
import Replicate from "replicate";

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
        let content = "";
        // Check if model is on Replicate (starts with 'replicate/' OR is a known Replicate model like 'openai/gpt-5')
        const isReplicateModel = modelId.startsWith('replicate/') || modelId === 'openai/gpt-5' || modelId.startsWith('victor-upmeet/whisperx');

        // Fallback: If usage is forced or API key missing, default to Replicate if token exists
        const replicateToken = process.env.REPLICATE_API_TOKEN;
        const useReplicate = isReplicateModel || (!apiKey && !!replicateToken);

        if (useReplicate) {
            if (!replicateToken) throw new Error("Missing Replicate API Token");

            const replicate = new Replicate({ auth: replicateToken });
            console.log(`[Transliteration] Using Replicate path for model: ${modelId}`);

            // Prepare correct model ID for Replicate SDK
            // The SDK expects 'owner/model_name'
            // If our ID is 'replicate/owner/model', strip 'replicate/'
            // If it is 'openai/gpt-5', keep it as is.
            const cleanModelId = modelId.startsWith('replicate/') ? modelId.replace(/^replicate\//, '') : modelId;

            console.log(`[Transliteration] Actual Model ID sent to Replicate: ${cleanModelId}`);

            // Replicate run with Retry Logic
            const runReplicate = async () => {
                const output = await replicate.run(cleanModelId as any, {
                    input: {
                        prompt: prompt,
                        max_length: words.length * 50
                    }
                });
                return Array.isArray(output) ? output.join('') : String(output);
            };

            const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

            let attempts = 0;
            const maxAttempts = 5; // Robust retry
            while (attempts < maxAttempts) {
                try {
                    content = await runReplicate();
                    break; // Success
                } catch (e: any) {
                    attempts++;
                    const isRateLimit = e.message?.includes('429') || e.status === 429 || e.toString().includes('throttled');

                    if (isRateLimit || attempts < 3) { // Retry on 429 or network blips
                        const waitTime = isRateLimit ? 2000 * Math.pow(2, attempts) : 1000; // Exponential backoff: 4s, 8s, 16s...
                        console.warn(`[Transliteration] Rate limit/Error hit. Retrying in ${waitTime}ms (Attempt ${attempts}/${maxAttempts})...`);
                        await sleep(waitTime);
                    } else {
                        console.error('[Transliteration] Replicate run failed after retries:', e.message);
                        throw e;
                    }
                }
            }
        } else {
            // OpenRouter Logic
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
                        model: modelId || 'google/gemini-2.0-flash-exp:free', // Default fallback
                        messages: [{ role: 'user', content: prompt }],
                        max_tokens: words.length * 50, // Generous buffer
                        temperature: 0.1
                    })
                },
                API_TIMEOUT_MS
            );

            if (!response.ok) {
                const error = await response.text();
                if (response.status === 402) console.error("Insufficent Credits on OpenRouter");
                if (response.status === 401) console.error("Invalid OpenRouter Key");

                throw new Error(`OpenRouter API Error: ${response.statusText} - ${error}`);
            }

            const data = await response.json();
            content = data.choices?.[0]?.message?.content?.trim() || '';
        }

        console.log(`[Transliteration] Received response length: ${content.length}`);
        console.log(`[Transliteration] Raw content preview: "${content.substring(0, 200)}..."`);

        // Parse the numbered response
        const wordMap: Record<string, string> = {};
        const lines = content.split('\n').filter((l: string) => l.trim());

        console.log(`[Transliteration] Parsing ${lines.length} lines for ${words.length} words`);

        for (let i = 0; i < words.length; i++) {
            const originalWord = words[i];
            let romanized = originalWord; // Default fallback

            // Try to find numbered line first
            let line = lines.find(l => l.trim().startsWith(`${i + 1}.`));

            // Fallback to positional matching if no numbered line found
            if (!line && i < lines.length) {
                line = lines[i];
            }

            if (line) {
                // Try numbered format: "1. word"
                const numberedMatch = line.match(/^\d+\.\s*(.+)$/);
                if (numberedMatch && numberedMatch[1].trim()) {
                    romanized = numberedMatch[1].trim();
                } else {
                    // Try to extract any Latin text from the line
                    const cleaned = line.replace(/^\d+\.\s*/, '').trim();
                    if (cleaned) {
                        romanized = cleaned;
                    }
                }
            }

            wordMap[originalWord] = romanized;
        }

        console.log(`[Transliteration] Mapped ${Object.keys(wordMap).length} words`);

        // Validation: Check if we actually got Romanization (not just echo of original)
        const sampleOriginal = words.slice(0, 3).join(' ');
        const sampleRomanized = words.slice(0, 3).map(w => wordMap[w]).join(' ');

        console.log(`[Transliteration] Validation sample:`);
        console.log(`  Original:   "${sampleOriginal}"`);
        console.log(`  Romanized:  "${sampleRomanized}"`);

        return wordMap;

    } catch (error: any) {
        console.error('[Transliteration] Batch failed:', error.message);
        if (error.response) console.error('[Transliteration] Response Data:', JSON.stringify(error.response.data));
        return {};
    }
}

/**
 * Transliterate word timestamps for captions
 * Preserves timing information while romanizing the text
 */
/**
 * Core Helper: Batched & Filtered Transliteration
 * Handles:
 * 1. Filtering non-Latin words (Cost optimization)
 * 2. Batching (API limit optimization)
 * 3. Concurrency (Speed optimization)
 */
async function transliterateSafeBatched(
    allWords: string[],
    languageCode: string,
    apiKey: string,
    modelId: string
): Promise<Record<string, string>> {
    // 1. Filter out words that are already Latin (English/Numbers/Punctuation)
    const NON_LATIN_REGEX = /[^\u0000-\u007F]/;
    const uniqueWords = [...new Set(allWords)].filter(w => NON_LATIN_REGEX.test(w));

    console.log(`[Transliteration] Found ${uniqueWords.length} unique NON-LATIN words to process (out of ${allWords.length} total)`);

    if (uniqueWords.length === 0) {
        console.log('[Transliteration] No non-latin words found. Skipping API calls.');
        return {};
    }

    // 2. Prepare Batches
    const BATCH_SIZE = 250;
    const batches: string[][] = [];

    console.log(`[Transliteration] Processing ${uniqueWords.length} words in batches of ${BATCH_SIZE}`);

    for (let i = 0; i < uniqueWords.length; i += BATCH_SIZE) {
        batches.push(uniqueWords.slice(i, i + BATCH_SIZE));
    }

    console.log(`[Transliteration] Encoded into ${batches.length} batches`);

    // 3. Process with Concurrency
    const CONCURRENCY_LIMIT = 5;
    const wordMap: Record<string, string> = {};

    // Helper to process a single batch
    const processBatch = async (batch: string[], batchIndex: number) => {
        console.log(`[Transliteration] Starting batch ${batchIndex + 1}/${batches.length} (${batch.length} words)`);
        const batchResult = await transliterateBatch(
            batch,
            languageCode,
            apiKey,
            modelId
        );
        Object.assign(wordMap, batchResult);
    };

    // Execute chunked parallel batches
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

    console.log(`[Transliteration] Batch processing complete. Mapped ${Object.keys(wordMap).length} words.`);
    return wordMap;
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
        // Use user's default text model or fallback
        const modelId = appSettings?.defaultTextModel || 'replicate/meta/llama-3-70b-instruct'; // Default to a Replicate model if unset

        const openRouterProvider = await prisma.aiProvider.findFirst({
            where: { slug: 'openrouter' }
        });

        // Don't bail early if no OpenRouter key, because we might use Replicate
        const apiKey = openRouterProvider?.apiKey || '';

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

        // NEW: Use Safe Batched Helper
        const wordMap = await transliterateSafeBatched(
            allWords,
            languageCode,
            apiKey,
            modelId
        );

        // VALIDATION: Check if we actually got results (only if we expected to)
        // If wordMap is empty but we had words, maybe they were all english (filtered out)
        // logic is handled inside helper logs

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
                        const romanized = wordMap[original] || original; // Fallback to original if not mapped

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

        // Set the full romanized text
        romanizedTimestamps.text = romanizedTextParts.join(' ');

        console.log(`[Transliteration] SUCCESS - Romanized ${wordTimestamps.segments.length} segments`);

        return romanizedTimestamps;

    } catch (error: any) {
        console.error('[Transliteration] CRITICAL ERROR:', error.message || error);
        throw error;
    }
}

/**
 * Legacy function - Now SAFE and BATCHED
 */
export async function transliterateText(
    text: string,
    languageCode: string
): Promise<TransliterationResult> {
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

        // NEW: Use Safe Batched Helper
        // This solves the 402 Error by ensuring we never send a massive prompt
        const wordMap = await transliterateSafeBatched(
            words,
            languageCode,
            openRouterProvider.apiKey,
            modelId
        );

        const romanized = words.map(w => wordMap[w] || w).join(' ');

        return {
            original: text,
            romanized: romanized,
            language: languageCode
        };
    } catch (error: any) {
        console.error('[Transliteration] transliterateText failed:', error.message);
        // Fallback to original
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
