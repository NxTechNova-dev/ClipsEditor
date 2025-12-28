"use server";

import { prisma } from "@/lib/prisma";

/**
 * Seed default UGC templates if none exist
 */
export async function seedUGCTemplates() {
    const existing = await prisma.uGCTemplate.count();

    if (existing > 0) {
        console.log(`[Seed] UGC templates already exist (${existing}), skipping`);
        return { seeded: false, count: existing };
    }

    const defaultTemplates = [
        {
            label: "Product Review",
            code: "review",
            category: "Popular",
            imageUrl: "/placeholders/ugc-review.jpg",
            order: 1,
            isActive: true
        },
        {
            label: "POV Discovery",
            code: "pov",
            category: "Popular",
            imageUrl: "/placeholders/ugc-pov.jpg",
            order: 2,
            isActive: true
        },
        {
            label: "Problem/Solution",
            code: "problem",
            category: "Sales",
            imageUrl: "/placeholders/ugc-problem.jpg",
            order: 3,
            isActive: true
        },
        {
            label: "Top 3 Reasons",
            code: "list",
            category: "Educational",
            imageUrl: "/placeholders/ugc-list.jpg",
            order: 4,
            isActive: true
        },
        {
            label: "Podcast Clip",
            code: "podcast",
            category: "Trending",
            imageUrl: "/placeholders/ugc-podcast.jpg",
            order: 5,
            isActive: true
        },
        {
            label: "Car Vlog",
            code: "car",
            category: "Lifestyle",
            imageUrl: "/placeholders/ugc-car.jpg",
            order: 6,
            isActive: true
        }
    ];

    await prisma.uGCTemplate.createMany({
        data: defaultTemplates
    });

    console.log(`[Seed] Created ${defaultTemplates.length} UGC templates`);
    return { seeded: true, count: defaultTemplates.length };
}
