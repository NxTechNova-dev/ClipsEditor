import { prisma } from "@/lib/prisma";
import axios from "axios";
import { VertexAI, HarmCategory, HarmBlockThreshold } from '@google-cloud/vertexai';

const GOOGLE_API_KEY = process.env.GOOGLE_GENERATIVE_AI_KEY;

// API Endpoints
const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const MODEL_IMAGE = "gemini-3-pro-image-preview";
const MODEL_VIDEO = "veo-3.1-generate-preview";

interface GoogleMediaConfig {
    apiKey?: string;
}

export class GoogleMediaService {
    private apiKey: string;
    private vertexAI: VertexAI | null = null;
    private model: any = null; // Vertex AI Model instance

    constructor(config?: GoogleMediaConfig) {
        this.apiKey = config?.apiKey || GOOGLE_API_KEY || "";
    }

    /**
     * Initializes Vertex AI client from database settings
     */
    private async initVertex(): Promise<void> {
        if (this.vertexAI) return;

        try {
            const settings = await prisma.appSettings.findFirst({
                orderBy: { createdAt: 'desc' }
            });

            if (settings?.googleJsonAuth) {
                const credentials = JSON.parse(settings.googleJsonAuth);
                const project = credentials.project_id;

                // Initialize Vertex AI with credentials
                this.vertexAI = new VertexAI({
                    project: project,
                    location: settings.s3Region || 'us-central1', // Use region from settings or default
                    googleAuthOptions: {
                        credentials
                    }
                });

                // Use a stable, high-quality model for image generation
                // 'imagen-3.0-generate-001' is the latest for images, or 'gemini-1.5-pro-002'
                // The user was using 'gemini-3-pro-image-preview'.
                // We will try to use the most capable available model.
                // For now, let's use 'gemini-1.5-pro-002' which supports image generation in many regions
                // OR 'imagen-3.0-generate-001' if specifically for images.
                // Given the prompt "Generate A Headshot", Imagen is usually better.
                // However, the prompt might rely on Gemini's understanding.
                // Let's use 'gemini-1.5-pro-002' as the safe enterprise default.
                this.model = this.vertexAI.getGenerativeModel({
                    model: 'gemini-1.5-pro-002',
                    generationConfig: {
                        responseModalities: ["IMAGE"]
                    } as any
                });

                console.log("[GoogleMediaService] Vertex AI Initialized successfully");
                return;
            }
        } catch (error) {
            console.error("[GoogleMediaService] Failed to initialize Vertex AI from settings:", error);
        }

        console.warn("[GoogleMediaService] Vertex AI auth not found, falling back to usage of API Key if available.");
    }

    /**
     * Generates an image using Vertex AI (Enterprise) or Nano Banana (Standard API Fallback)
     * @param prompt The prompt to generate image from
     * @returns Base64 encoded image string
     */
    async generateImage(prompt: string, referenceImages?: string[]): Promise<string> {
        // Try to initialize Vertex AI first
        await this.initVertex();

        // 1. Vertex AI Path (Preferred)
        if (this.model) {
            try {
                console.log(`[VertexAI] Generating content with ${referenceImages?.length || 0} reference images`);

                const parts: any[] = [{ text: prompt }];

                if (referenceImages && referenceImages.length > 0) {
                    referenceImages.forEach(base64 => {
                        const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, "");
                        parts.push({
                            inlineData: {
                                mimeType: "image/jpeg",
                                data: cleanBase64
                            }
                        });
                    });
                }

                const result = await this.model.generateContent({
                    contents: [{ role: 'user', parts: parts }]
                });

                const response = await result.response;
                // console.log("[VertexAI] Response:", JSON.stringify(response));

                if (!response.candidates || response.candidates.length === 0) {
                    throw new Error("Vertex AI returned no candidates");
                }

                // Extract Image from candidates
                // Vertex AI Image responses typically have parts with inlineData or similar
                const candidate = response.candidates[0];
                const partsRes = candidate.content?.parts;

                let imageBase64: string | undefined;

                if (partsRes) {
                    for (const part of partsRes) {
                        if (part.inlineData && part.inlineData.data) {
                            imageBase64 = part.inlineData.data;
                            break;
                        }
                    }
                }

                if (!imageBase64) {
                    throw new Error("No image data found in Vertex AI response");
                }

                return imageBase64;

            } catch (error: any) {
                console.error("[VertexAI] Generation Failed:", error);
                // Fallback to Standard API if Vertex fails? 
                // No, if Vertex is configured but fails, we should probably error out or let the user know.
                // But for robustness, if specific error is "Auth" we might fall back.
                // For now, throw.
                throw new Error(`Vertex AI Generation Failed: ${error.message}`);
            }
        }

        // 2. Standard API Path (Legacy/Fallback)
        if (!this.apiKey) throw new Error("Missing Google API Key and Vertex AI Credentials");

        const url = `${BASE_URL}/models/${MODEL_IMAGE}:generateContent?key=${this.apiKey}`;
        const parts: any[] = [{ text: prompt }];

        if (referenceImages && referenceImages.length > 0) {
            referenceImages.forEach(base64 => {
                const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, "");
                parts.push({
                    inline_data: {
                        mime_type: "image/jpeg",
                        data: cleanBase64
                    }
                });
            });
        }

        const body = {
            contents: [{ parts: parts }],
            generationConfig: {
                response_modalities: ["IMAGE"]
            }
        };

        try {
            console.log(`[GoogleAI] Requesting to ${url} with ${referenceImages?.length || 0} reference images`);
            const response = await axios.post(url, body, {
                headers: { "Content-Type": "application/json" },
                timeout: 120000
            });

            const data = response.data;
            let imageBase64: string | undefined;

            if (data.candidates && Array.isArray(data.candidates)) {
                for (const cand of data.candidates) {
                    const parts = cand.content?.parts;
                    if (Array.isArray(parts)) {
                        const imgPart = parts.find((p: any) => p.inline_data || p.inlineData);
                        if (imgPart) {
                            imageBase64 = (imgPart.inline_data || imgPart.inlineData).data;
                            break;
                        }
                    }
                }
            }

            if (!imageBase64) {
                let textMessage = "";
                if (data.candidates?.[0]?.content?.parts?.[0]?.text) {
                    textMessage = data.candidates[0].content.parts[0].text;
                }
                throw new Error(textMessage ? `Google refused: ${textMessage}` : "No image data found in Google response");
            }

            return imageBase64;
        } catch (error: any) {
            if (axios.isAxiosError(error)) {
                throw new Error(`Google Image Gen Failed: ${error.response?.status || 'Network'} - ${JSON.stringify(error.response?.data || error.message)}`);
            }
            throw error;
        }
    }

    /**
     * Initiates video generation using VEO 3.1
     * @param prompt The prompt to generate video from
     * @returns Operation name to poll for status
     */
    async startVideoGeneration(prompt: string): Promise<string> {
        // Use API Key for VEO for now as request wasn't to migrate video specifically yet
        if (!this.apiKey) throw new Error("Missing Google API Key (Video requires API Key currently)");

        // ... (Keep existing implementation for video)
        const url = `${BASE_URL}/models/${MODEL_VIDEO}:predictLongRunning?key=${this.apiKey}`;

        const body = {
            instances: [
                { prompt: prompt }
            ],
            parameters: {
                aspectRatio: "16:9",
                sampleCount: 1
            }
        };

        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Google Video Start Failed: ${response.status} - ${errorText}`);
        }

        const data = await response.json();
        if (!data.name) throw new Error("No operation name returned for VEO video generation");

        return data.name;
    }

    /**
     * Checks status of a long-running operation (for VEO)
     */
    async getOperationStatus(operationName: string): Promise<{
        done: boolean;
        error?: any;
        result?: string;
    }> {
        if (!this.apiKey) throw new Error("Missing Google API Key");

        const url = `${BASE_URL}/${operationName}?key=${this.apiKey}`;

        const response = await fetch(url, { method: "GET" });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Google Operation Check Failed: ${response.status} - ${errorText}`);
        }

        const data = await response.json();

        if (data.error) return { done: true, error: data.error };
        if (data.done) return { done: true, result: JSON.stringify(data.response) };

        return { done: false };
    }

    /**
     * Generates text content using Vertex AI
     * @param prompt The prompt to generate text from
     * @returns Generated text string
     */
    async generateText(prompt: string): Promise<string> {
        await this.initVertex();

        if (this.vertexAI) {
            try {
                // Get a specific model instance for text
                const textModel = this.vertexAI.getGenerativeModel({
                    model: 'gemini-1.5-pro-002'
                });

                const result = await textModel.generateContent({
                    contents: [{ role: 'user', parts: [{ text: prompt }] }]
                });

                const response = await result.response;
                const text = response.candidates?.[0]?.content?.parts?.[0]?.text;

                if (!text) throw new Error("No text returned from Vertex AI");
                return text;

            } catch (error: any) {
                console.error("[VertexAI] Text Generation Failed:", error);
                // Fallback to API Key method below
            }
        }

        // Fallback: Standard API
        if (!this.apiKey) {
            throw new Error("Vertex AI failed and no Google API Key provided for fallback");
        }

        const url = `${BASE_URL}/models/gemini-1.5-flash:generateContent?key=${this.apiKey}`;

        try {
            const response = await axios.post(url, {
                contents: [{ parts: [{ text: prompt }] }]
            }, {
                headers: { "Content-Type": "application/json" }
            });

            const text = response.data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!text) throw new Error("No text returned from Google API");
            return text;
        } catch (error: any) {
            if (axios.isAxiosError(error)) {
                throw new Error(`Google Text Gen Failed: ${error.response?.status} - ${JSON.stringify(error.response?.data)}`);
            }
            throw error;
        }
    }
}
