"use server";

import { prisma } from "@/lib/prisma";

/**
 * Seed or update UGC templates with the correct image URLs
 */
export async function seedUGCTemplates() {
    const defaultTemplates = [
        {
            label: "Product Review",
            code: "review",
            category: "Popular",
            imageUrl: "/placeholders/ugc-review.png",
            order: 1,
            isActive: true
        },
        {
            label: "POV Discovery",
            code: "pov",
            category: "Popular",
            imageUrl: "/placeholders/ugc-pov.png",
            order: 2,
            isActive: true
        },
        {
            label: "Problem/Solution",
            code: "problem",
            category: "Sales",
            imageUrl: "/placeholders/ugc-problem.png",
            order: 3,
            isActive: true
        },
        {
            label: "Top 3 Reasons",
            code: "list",
            category: "Educational",
            imageUrl: "/placeholders/ugc-list.png",
            order: 4,
            isActive: true
        },
        {
            label: "Podcast Clip",
            code: "podcast",
            category: "Trending",
            imageUrl: "/placeholders/ugc-podcast.png",
            order: 5,
            isActive: true
        },
        {
            label: "Car Vlog",
            code: "car",
            category: "Lifestyle",
            imageUrl: "/placeholders/ugc-car.png",
            order: 6,
            isActive: true
        }
    ];

    // Upsert each template (update if exists, create if not)
    let updated = 0;
    let created = 0;

    for (const template of defaultTemplates) {
        const existing = await prisma.uGCTemplate.findFirst({
            where: { code: template.code }
        });

        if (existing) {
            await prisma.uGCTemplate.update({
                where: { id: existing.id },
                data: { imageUrl: template.imageUrl }
            });
            updated++;
        } else {
            await prisma.uGCTemplate.create({ data: template });
            created++;
        }
    }

    console.log(`[Seed] UGC templates: ${created} created, ${updated} updated`);
    return { created, updated, total: defaultTemplates.length };
}
