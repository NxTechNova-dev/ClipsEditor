import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

// Define the global variable for Prisma to prevent multiple instances in development
declare global {
  var prisma: PrismaClient | undefined;
}

// Detect if we are in a build environment
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build' ||
  process.env.npm_lifecycle_event === 'build';

// Function to create a new Prisma Client instance
const prismaClientSingleton = (): PrismaClient | null => {
  // If DATABASE_URL is missing
  if (!process.env.DATABASE_URL) {
    if (isBuildPhase) {
      // During build, this is expected - just return null quietly
      console.log('[Prisma] Build phase detected without DATABASE_URL. Skipping Prisma initialization.');
      return null;
    } else {
      // At runtime, this is a problem
      console.error('❌ DATABASE_URL is missing from environment variables');
      return null;
    }
  }

  try {
    return new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    });
  } catch (error) {
    console.error('❌ Failed to create PrismaClient:', error);
    return null;
  }
};

// Initialize Prisma - may be null during build
const prismaInstance = globalThis.prisma ?? prismaClientSingleton();

// Export prisma - consumers MUST check for null
export const prisma = prismaInstance as PrismaClient;

// In development, persist the Prisma instance across hot reloads
if (process.env.NODE_ENV !== 'production' && prismaInstance) {
  globalThis.prisma = prismaInstance;
}

// Helper to check if Prisma is available
export function isPrismaAvailable(): boolean {
  return prismaInstance !== null;
}

// Optional: Add a simple check function we can call to verify connection
export async function checkDatabaseConnection() {
  if (!prismaInstance) {
    console.warn('[Prisma] Cannot check connection - Prisma is not initialized');
    return false;
  }
  try {
    await prismaInstance.$queryRaw`SELECT 1`;
    console.log('✅ Database connection verified');
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
} 