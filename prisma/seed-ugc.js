
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const templates = [
        { code: 'review', label: 'GENERAL', image: '/assets/generate/talking-head.png', order: 1 },
        { code: 'pov', label: 'SELFIE', image: '/assets/generate/ugc-selfie.png', order: 2 },
        { code: 'problem', label: 'SELLING', image: '/assets/generate/ugc-selling.png', order: 3 },
        { code: 'list', label: 'ASMR', image: '/assets/generate/ugc-asmr.png', order: 4 },
        { code: 'podcast', label: 'PODCAST', image: '/assets/generate/ugc-podcast.png', order: 5 },
        { code: 'car', label: 'CAR TALKING', image: '/assets/generate/ugc-car.png', order: 6 },
    ];

    console.log('Seeding UGC Templates...');

    for (const t of templates) {
        await prisma.uGCTemplate.create({
            data: {
                label: t.label,
                code: t.code,
                imageUrl: t.image,
                category: 'UGC',
                order: t.order,
                isActive: true
            }
        });
    }

    console.log('Done!');
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
