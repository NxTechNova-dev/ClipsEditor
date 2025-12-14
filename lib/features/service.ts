import { prisma } from '@/lib/prisma';
import { FeatureKey } from '@/data/featureRegistry';

export interface FeatureAccess {
  key: FeatureKey;
  enabled: boolean;
  config?: Record<string, unknown> | null;
}

async function loadPlanWithFeatures(planId?: string, planName?: string) {
  if (!planId && !planName) return null;

  if (planId) {
    const plan = await prisma.subscriptionPlan.findUnique({
      where: { id: planId },
      include: {
        planFeatures: {
          include: { feature: true },
        },
      },
    });
    if (plan) return plan;
  }

  if (planName) {
    const plan = await prisma.subscriptionPlan.findFirst({
      where: { name: planName },
      include: {
        planFeatures: {
          include: { feature: true },
        },
      },
    });
    if (plan) return plan;
  }

  return null;
}

export async function getFeatureAccessForUser(userId: string): Promise<FeatureAccess[]> {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    include: {
      featureOverrides: {
        include: { feature: true },
      },
      subscriptionPlan: {
        include: {
          planFeatures: {
            include: { feature: true },
          },
        },
      },
    },
  });

  if (!subscription) return [];

  const plan =
    subscription.subscriptionPlan ||
    (await loadPlanWithFeatures(subscription.planId || undefined, subscription.plan || undefined));

  if (!plan) return [];

  const accessMap = new Map<FeatureKey, FeatureAccess>();

  for (const planFeature of plan.planFeatures) {
    const key = planFeature.feature.key as FeatureKey;
    accessMap.set(key, {
      key,
      enabled: !!planFeature.enabled,
      config: (planFeature.config as Record<string, unknown>) ?? null,
    });
  }

  for (const override of subscription.featureOverrides || []) {
    const key = override.feature.key as FeatureKey;
    const existing = accessMap.get(key) || { key, enabled: false, config: null };
    const enabled = override.enabled !== null && override.enabled !== undefined ? override.enabled : existing.enabled;
    const config = override.config !== null && override.config !== undefined ? (override.config as Record<string, unknown>) : existing.config;
    accessMap.set(key, { key, enabled, config });
  }

  return Array.from(accessMap.values());
}

export async function hasFeatureForUser(userId: string, featureKey: FeatureKey) {
  const features = await getFeatureAccessForUser(userId);
  return features.some((feature) => feature.key === featureKey && feature.enabled);
}

export async function getFeatureConfigForUser(userId: string, featureKey: FeatureKey) {
  const features = await getFeatureAccessForUser(userId);
  const feature = features.find((item) => item.key === featureKey);
  return feature?.config ?? null;
}
