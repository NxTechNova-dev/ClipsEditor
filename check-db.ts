
const { PrismaClient } = require('@prisma/client');

async function main() {
    console.log('Testing Prisma connection...');
    const prisma = new PrismaClient();
    try {
        await prisma.$connect();
        console.log('Successfully connected to database');
        const branding = await prisma.brandingSettings.findFirst();
        console.log('Branding settings:', branding);
    } catch (e) {
        console.error('Failed to connect to database:', e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
