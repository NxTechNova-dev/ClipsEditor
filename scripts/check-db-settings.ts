
import { prisma } from '../lib/prisma';

async function main() {
    console.log("🔍 Checking AppSettings...");
    const settings = await prisma.appSettings.findFirst();
    console.log("Settings:", settings);

    const provider = await prisma.aiProvider.findFirst({ where: { slug: 'openrouter' } });
    console.log("OpenRouter Key Present:", !!provider?.apiKey);
}

main();
