
import { prisma } from "@/lib/prisma";

async function cleanup() {
    console.log("Cleaning up 'Javed Test' videos...");
    const videos = await prisma.video.deleteMany({
        where: {
            title: {
                contains: "Javed Test"
            }
        }
    });
    console.log(`Deleted ${videos.count} videos.`);
}

cleanup()
    .catch(e => console.error(e))
    .finally(() => prisma.$disconnect());
