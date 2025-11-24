import { PrismaClient } from '@prisma/client';
import { FEATURE_DEFINITIONS } from '@/data/featureRegistry';

export async function syncFeaturesToDb(prisma: PrismaClient) {
  const synced: Awaited<ReturnType<PrismaClient['feature']['findMany']>> = [];
  for (const definition of FEATURE_DEFINITIONS) {
    const feature = await prisma.feature.upsert({
      where: { key: definition.key },
      create: {
        key: definition.key,
        name: definition.name,
        description: definition.description,
        category: definition.category,
        isExperimental: definition.isExperimental ?? false,
      },
      update: {
        name: definition.name,
        description: definition.description,
        category: definition.category,
        isExperimental: definition.isExperimental ?? false,
      },
    });
    synced.push(feature);
  }

  return synced;
}
