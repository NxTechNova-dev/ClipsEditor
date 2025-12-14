
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const user = await prisma.user.findFirst({
        where: { email: 'admin@admin.com' }
    }) || await prisma.user.findFirst();
    if (!user) {
        console.error("No user found");
        return;
    }

    await prisma.video.create({
        data: {
            userId: user.id,
            title: "QA Test Video",
            description: "Dummy video for button verification",
            originalUrl: "https://example.com/dummy.mp4",
            uploadPath: "dummy.mp4",
            duration: 120,
            fileSize: 1024 * 1024 * 50,
            status: "completed",
            aspectRatio: "16:9",
            numClipsRequested: 1,
            creditsDeducted: 0
        }
    });

    console.log("Dummy video created for user:", user.email);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
