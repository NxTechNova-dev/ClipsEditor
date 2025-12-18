import { z } from "zod";

export const AiCategoryEnum = z.enum(["TEXT", "VOICE", "IMAGE", "VIDEO", "TRANSCRIPTION"]);
export type AiCategory = z.infer<typeof AiCategoryEnum>;

export const AiModelSchema = z.object({
    id: z.string().min(1, "Model ID is required"),
    name: z.string().min(1, "Model Name is required"),
    contextWindow: z.number().optional(),
    costMultipler: z.number().default(1),
    category: AiCategoryEnum.default("TEXT"),
    isActive: z.boolean().default(true),
});

export const AiProviderFormSchema = z.object({
    name: z.string().min(1, "Name is required"),
    slug: z.string().min(1, "Slug is required").regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with dashes"),
    apiKey: z.string().min(1, "API Key is required"),
    baseUrl: z.string().optional(),
    description: z.string().optional(),
    models: z.array(AiModelSchema).default([]),
    isActive: z.boolean().default(true),
});

export type AiProviderFormData = z.infer<typeof AiProviderFormSchema>;
