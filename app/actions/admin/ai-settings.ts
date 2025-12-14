"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function updateDefaultAiModels(data: {
    defaultTextModel?: string;
    defaultVoiceModel?: string;
    defaultImageModel?: string;
    defaultVideoModel?: string;
}) {
    try {
        console.log("Updating Default AI Models Input:", data);

        // Helper to clean empty strings to null
        const clean = (val?: string) => (val && val.trim() !== "") ? val : null;

        const updateData = {
            defaultTextModel: clean(data.defaultTextModel),
            defaultVoiceModel: clean(data.defaultVoiceModel),
            defaultImageModel: clean(data.defaultImageModel),
            defaultVideoModel: clean(data.defaultVideoModel),
        };

        console.log("Cleaned Update Data:", updateData);

        // Use findFirst to get the SINGLETON settings row
        const settings = await prisma.appSettings.findFirst();

        if (settings) {
            await prisma.appSettings.update({
                where: { id: settings.id },
                data: updateData
            });
        } else {
            // Create if missing
            await prisma.appSettings.create({
                data: {
                    ...updateData,
                    userRegistration: true, // required default
                }
            });
        }

        revalidatePath("/admin/ai-providers");
        return { success: true };
    } catch (error: any) {
        console.error("Failed to update default AI models:", error);

        let errorMessage = "Failed to update settings";

        if (error instanceof Error) {
            errorMessage = error.message;
        } else if (typeof error === "string") {
            errorMessage = error;
        } else {
            errorMessage = JSON.stringify(error);
        }

        // Log inner error if Prisma
        if (error.code) {
            console.error("Prisma Error Code:", error.code);
            console.error("Prisma Meta:", error.meta);
            errorMessage = `Database Error [${error.code}]: ${errorMessage}`;
        }

        return { success: false, error: errorMessage };
    }
}

export async function getAiSettings() {
    const settings = await prisma.appSettings.findFirst();
    return settings;
}
