
import { prisma } from "@/lib/prisma";

async function checkLatestVideo() {
    // Find the video by ID if we can or just take the last one created
    // Since createdAt might be missing or named differently, let's check schema.
    // Actually, let's just grab all and take the last one.
    const videos = await prisma.video.findMany({
        where: { title: { contains: "Javed Test" } },
        take: 1,
        orderBy: { id: 'desc' }, // Assuming ID is sortable (cuid/uuid usually roughly works or just matches recently created)
        include: { clips: true }
    });

    const video = videos[0];

    if (!video) {
        console.log("No video found");
        return;
    }

    console.log("Video ID:", video.id);
    console.log("Title:", video.title);
    console.log("Status:", video.status);
    console.log("Language:", video.language);
    console.log("Script Type:", video.scriptType);
    console.log("Romanized Text URL:", video.romanizedText);
    console.log("Text Direction:", video.textDirection);
    console.log("Error:", video.error);

    if (video.clips.length > 0) {
        console.log("--- Clip Data ---");
        console.log("Clip ID:", video.clips[0].id);
        console.log("Clip Title:", video.clips[0].title);
        console.log("Clip Script Type:", video.clips[0].scriptType);
        console.log("Clip Romanized Text URL:", video.clips[0].romanizedText);
        console.log("Clip Language:", video.clips[0].language);
    } else {
        console.log("No clips found.");
    }
}

checkLatestVideo()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
