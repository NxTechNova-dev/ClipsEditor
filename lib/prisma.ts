import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

// Define the global variable for Prisma to prevent multiple instances in development
// Global definition ensures we don't create multiple connections in dev
declare global {
  var prisma: PrismaClient | undefined;
}

// Function to create a new Prisma Client instance
const prismaClientSingleton = () => {
  // Check if the DATABASE_URL is defined
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL is missing from environment variables');
  }

  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });
};

// Initialize Prisma
export const prisma = globalThis.prisma ?? prismaClientSingleton();

// In development, persist the Prisma instance across hot reloads to avoid connection exhaustion
if (process.env.NODE_ENV !== 'production') {
  globalThis.prisma = prisma;
}

// Optional: Add a simple check function we can call to verify connection
export async function checkDatabaseConnection() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('✅ Database connection verified');
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
} 