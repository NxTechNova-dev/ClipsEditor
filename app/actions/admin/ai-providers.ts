"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AiProviderFormSchema, type AiProviderFormData } from "@/lib/admin/ai-providers-schemas";

export async function getAiProviders() {
    try {
        const providers = await prisma.aiProvider.findMany({
            orderBy: { createdAt: 'desc' }
        });
        return { success: true, data: providers };
    } catch (error) {
        console.error("Error fetching AI providers:", error);
        return { success: false, error: "Failed to fetch providers" };
    }
}

export async function getAiProviderById(id: string) {
    try {
        const provider = await prisma.aiProvider.findUnique({
            where: { id }
        });
        if (!provider) return { success: false, error: "Provider not found" };

        // Ensure models is parsed correctly if it's a string, though Prisma usually handles JSON
        return { success: true, data: provider };
    } catch (error) {
        console.error("Error fetching AI provider:", error);
        return { success: false, error: "Failed to fetch provider" };
    }
}

export async function createAiProvider(data: AiProviderFormData) {
    try {
        const validated = AiProviderFormSchema.parse(data);

        // check if slug exists
        const existing = await prisma.aiProvider.findUnique({
            where: { slug: validated.slug }
        });

        if (existing) {
            return { success: false, error: "Provider with this slug already exists" };
        }

        const provider = await prisma.aiProvider.create({
            data: {
                ...validated,
                models: validated.models as any // Cast for Prisma JSON
            }
        });

        revalidatePath("/admin/ai-providers");
        return { success: true, data: provider };
    } catch (error) {
        console.error("Error creating AI provider:", error);
        if (error instanceof z.ZodError) {
            return { success: false, error: error.errors[0].message };
        }
        return { success: false, error: "Failed to create provider" };
    }
}

export async function updateAiProvider(id: string, data: Partial<AiProviderFormData>) {
    try {
        // partial validation
        const existing = await prisma.aiProvider.findUnique({ where: { id } });
        if (!existing) return { success: false, error: "Provider not found" };

        const updated = await prisma.aiProvider.update({
            where: { id },
            data: {
                ...data,
                models: data.models ? (data.models as any) : undefined
            }
        });

        revalidatePath("/admin/ai-providers");
        revalidatePath(`/admin/ai-providers/${id}`);
        return { success: true, data: updated };
    } catch (error) {
        console.error("Error updating AI provider:", error);
        return { success: false, error: "Failed to update provider" };
    }
}

export async function deleteAiProvider(id: string) {
    try {
        await prisma.aiProvider.delete({
            where: { id }
        });

        revalidatePath("/admin/ai-providers");
        return { success: true };
    } catch (error) {
        console.error("Error deleting AI provider:", error);
        return { success: false, error: "Failed to delete provider" };
    }
}

export async function toggleAiProviderStatus(id: string, currentStatus: boolean) {
    try {
        const updated = await prisma.aiProvider.update({
            where: { id },
            data: { isActive: !currentStatus }
        });
        revalidatePath("/admin/ai-providers");
        return { success: true, data: updated };
    } catch (error) {
        return { success: false, error: "Failed to toggle status" };
    }
}
