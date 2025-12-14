"use server";

import { prisma } from "../../../lib/prisma";
import { auth } from "../../../auth";
import { revalidatePath } from "next/cache";

export async function getUGCTemplates() {
    const session = await auth();
    // Assuming simple auth check or admin check here
    if (!session?.user) return [];

    return await prisma.uGCTemplate.findMany({
        orderBy: { order: 'asc' }
    });
}

// For Wizard (Public/User fetch)
export async function getActiveUGCTemplates() {
    return await prisma.uGCTemplate.findMany({
        where: { isActive: true },
        orderBy: { order: 'asc' }
    });
}

export async function createUGCTemplate(data: {
    label: string;
    code: string;
    imageUrl: string;
    category?: string;
    order?: number
}) {
    const session = await auth();
    // if (session?.user.role !== 'ADMIN') throw new Error("Unauthorized");

    await prisma.uGCTemplate.create({
        data: {
            ...data,
            isActive: true
        }
    });
    revalidatePath("/dashboard/admin/templates/ugc");
    revalidatePath("/dashboard/generate/ugc-ad");
}

export async function updateUGCTemplate(id: string, data: any) {
    const session = await auth();
    // if (session?.user.role !== 'ADMIN') throw new Error("Unauthorized");

    await prisma.uGCTemplate.update({
        where: { id },
        data
    });
    revalidatePath("/dashboard/admin/templates/ugc");
    revalidatePath("/dashboard/generate/ugc-ad");
}

export async function deleteUGCTemplate(id: string) {
    const session = await auth();
    // if (session?.user.role !== 'ADMIN') throw new Error("Unauthorized");

    await prisma.uGCTemplate.delete({
        where: { id }
    });
    revalidatePath("/dashboard/admin/templates/ugc");
    revalidatePath("/dashboard/generate/ugc-ad");
}
