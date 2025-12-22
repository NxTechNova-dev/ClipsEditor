import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcryptjs'
import { FeatureKey } from '../data/featureRegistry'
import { syncFeaturesToDb } from '../lib/features/sync'

const prisma = new PrismaClient()

type PlanFeatureInput = {
  key: FeatureKey
  enabled?: boolean
  config?: Record<string, any>
}

async function upsertPlan(
  planId: string,
  data: Parameters<PrismaClient['subscriptionPlan']['upsert']>[0]['create'],
  featureConfig: PlanFeatureInput[]
) {
  const plan = await prisma.subscriptionPlan.upsert({
    where: { id: planId },
    create: { ...data, id: planId },
    update: data,
  })

  await prisma.planFeature.deleteMany({ where: { planId: plan.id } })

  const featureRecords = await prisma.feature.findMany({
    where: {
      key: {
        in: featureConfig.map((f) => f.key),
      },
    },
  })
  const featureIdMap = new Map(featureRecords.map((feature) => [feature.key as FeatureKey, feature.id]))

  for (const feature of featureConfig) {
    const featureId = featureIdMap.get(feature.key)
    if (!featureId) continue

    await prisma.planFeature.create({
      data: {
        planId: plan.id,
        featureId,
        enabled: feature.enabled ?? true,
        config: feature.config ?? {},
      },
    })
  }

  return plan
}

async function main() {
  console.log('Starting seeding process...')

  await prisma.planFeature.deleteMany({})
  await prisma.subscriptionPlan.deleteMany({})

  console.log('Syncing feature registry...')
  await syncFeaturesToDb(prisma)

  console.log('Creating subscription plans...')

  const basicPlan = await upsertPlan(
    '01',
    {
      name: 'Starter',
      description: 'Perfect for creators just starting their journey',
      monthlyPrice: 29,
      yearlyPrice: 290,
      features: [
        '2,000 credits per month',
        'Input processing: ~200 minutes',
        'Output generation: ~600 minutes',
        'Cropping from long videos',
        '300 MB/video',
        'Import music and sound effects',
        'Import your own video',
        'Captions with styling',
      ],
      minutesAllowed: 200,
      creditsAllowed: 2000,
      maxFileSize: 300,
      maxConcurrentRequests: 2,
      storageLimit: 5,
      isActive: true,
    },
    [
      { key: 'ai_clip_generation', config: { max_clips_per_month: 200 } },
      { key: 'short_to_short', config: { max_edits_per_month: 200 } },
      { key: 'templates_library', config: { tier: 'standard' } },
      { key: 'storage_management', config: { storage_gb: 5, max_file_size_mb: 300 } },
      { key: 'social_accounts', config: { max_social_accounts: 1 } },
      { key: 'smart_cropping', enabled: false }, // Upgrade to Pro for AI cropping
      { key: 'auto_captions', enabled: true },
      { key: 'framing_preserve_frame', enabled: false }, // Upgrade to Pro
      { key: 'framing_smart', enabled: false }, // Upgrade to Agency
    ]
  )

  const advancedPlan = await upsertPlan(
    '02',
    {
      name: 'Pro',
      description: 'For serious creators growing their audience fast',
      monthlyPrice: 79,
      yearlyPrice: 790,
      features: [
        '5,000 credits per month',
        'Input processing: ~500 minutes',
        'Output generation: ~1500 minutes',
        'Auto-Crop to vertical format (9:16)',
        '2GB and 4 hours / long video',
        'Import long video by local file or YouTube link',
        'Faceless video: 20 per week',
      ],
      minutesAllowed: 500,
      creditsAllowed: 5000,
      maxFileSize: 2000,
      maxConcurrentRequests: 5,
      storageLimit: 20,
      isActive: true,
    },
    [
      { key: 'ai_clip_generation', config: { max_clips_per_month: 500 } },
      { key: 'short_to_short', config: { max_edits_per_month: 500 } },
      { key: 'faceless_video', config: { max_per_week: 20 } },
      { key: 'templates_library', config: { tier: 'advanced' } },
      { key: 'storage_management', config: { storage_gb: 20, max_file_size_mb: 2000 } },
      { key: 'social_accounts', config: { max_social_accounts: 3 } },
      { key: 'auto_broll', enabled: true },
      { key: 'smart_cropping', enabled: true }, // Pro feature: AI face tracking
      { key: 'auto_captions', enabled: true },
      { key: 'framing_preserve_frame', enabled: true }, // Pro: Preserve frame mode
      { key: 'framing_smart', enabled: false }, // Upgrade to Agency for Smart
      { key: 'high_quality_captions', enabled: true, config: { creditMultiplier: 2.0 } }, // Pro: High Quality
    ]
  )

  const expertPlan = await upsertPlan(
    '03',
    {
      name: 'Agency',
      description: 'Maximum power for scaling multiple channels',
      monthlyPrice: 199,
      yearlyPrice: 1990,
      features: [
        '15,000 credits per month',
        'Input processing: ~1500 minutes',
        'Output generation: ~5000 minutes',
        'Program & Publish to all platforms (YouTube, TikTok, Instagram, etc)',
        'Analyze content performance',
        'Faceless video: 100 per week',
        'Priority support',
      ],
      minutesAllowed: 1500,
      creditsAllowed: 15000,
      maxFileSize: 5000,
      maxConcurrentRequests: 10,
      storageLimit: 100,
      isActive: true,
    },
    [
      { key: 'ai_clip_generation', config: { max_clips_per_month: 2000 } },
      { key: 'short_to_short', config: { max_edits_per_month: 2000 } },
      { key: 'faceless_video', config: { max_per_week: 100 } },
      { key: 'direct_publishing', enabled: true },
      { key: 'schedule_publishing', enabled: true },
      { key: 'analytics_dashboard', enabled: true },
      { key: 'templates_library', config: { tier: 'premium' } },
      { key: 'storage_management', config: { storage_gb: 100, max_file_size_mb: 5000 } },
      { key: 'social_accounts', config: { max_social_accounts: 10 } },
      { key: 'auto_broll', enabled: true },
      { key: 'api_access', enabled: true },
      { key: 'priority_support', enabled: true },
      { key: 'smart_cropping', enabled: true }, // Full AI face tracking
      { key: 'auto_captions', enabled: true },
      { key: 'framing_preserve_frame', enabled: true }, // Agency: Preserve frame
      { key: 'framing_smart', enabled: true, config: { maxFps: 2 } }, // Agency: Smart framing
      { key: 'high_quality_captions', enabled: true, config: { creditMultiplier: 2.0 } }, // Agency: High Quality
    ]
  )

  const lifetimePlan = await upsertPlan(
    'lifetime',
    {
      name: 'Lifetime Admin',
      description: 'Unlimited access for administrators',
      monthlyPrice: 0,
      yearlyPrice: 0,
      lifetimePrice: 0,
      isLifetime: true,
      features: [
        'Unlimited credits',
        'Unlimited processing',
        'All features enabled',
        'Priority support',
        'Admin access'
      ],
      minutesAllowed: 999999,
      creditsAllowed: 999999,
      maxFileSize: 10000,
      maxConcurrentRequests: 50,
      storageLimit: 1000,
      isActive: true,
    },
    [
      { key: 'ai_clip_generation', config: { max_clips_per_month: 99999 } },
      { key: 'short_to_short', config: { max_edits_per_month: 99999 } },
      { key: 'faceless_video', config: { max_per_week: 99999 } },
      { key: 'direct_publishing', enabled: true },
      { key: 'schedule_publishing', enabled: true },
      { key: 'analytics_dashboard', enabled: true },
      { key: 'templates_library', config: { tier: 'premium' } },
      { key: 'storage_management', config: { storage_gb: 1000, max_file_size_mb: 10000 } },
      { key: 'social_accounts', config: { max_social_accounts: 100 } },
      { key: 'auto_broll', enabled: true },
      { key: 'api_access', enabled: true },
      { key: 'priority_support', enabled: true },
      { key: 'smart_cropping', enabled: true }, // Unlimited AI cropping
      { key: 'auto_captions', enabled: true },
      { key: 'framing_preserve_frame', enabled: true }, // Lifetime: Preserve frame
      { key: 'framing_smart', enabled: true, config: { maxFps: 5 } }, // Lifetime: Smart framing
    ]
  )

  console.log('Created plans:', basicPlan.name, advancedPlan.name, expertPlan.name, lifetimePlan.name)

  console.log('Creating admin user...')

  const hashedPassword = await bcrypt.hash('123456789', 10)

  let adminUser = await prisma.user.findUnique({
    where: {
      email: 'admin@admin.com'
    }
  })

  if (!adminUser) {
    adminUser = await prisma.user.create({
      data: {
        name: 'admin',
        email: 'admin@admin.com',
        password: hashedPassword,
        role: 'ADMIN',
        updatedAt: new Date(),
        createdAt: new Date()
      }
    })
    console.log('Admin user created successfully')
  } else {
    console.log('Admin user already exists')
  }

  // Assign Lifetime Subscription to Admin
  const existingSub = await prisma.subscription.findUnique({
    where: { userId: adminUser.id }
  })

  if (!existingSub) {
    await prisma.subscription.create({
      data: {
        userId: adminUser.id,
        planId: lifetimePlan.id,
        plan: lifetimePlan.name,
        status: 'active',
        startDate: new Date(),
        minutesAllowed: lifetimePlan.minutesAllowed,
        creditsAllowed: lifetimePlan.creditsAllowed || 999999,
        stripeCustomerId: 'admin_cust_id', // Mock ID
        stripeSubscriptionId: 'admin_sub_id', // Mock ID
        stripePriceId: 'price_lifetime',
        stripeCurrentPeriodEnd: new Date('2099-12-31')
      }
    })
    console.log('Assigned Lifetime Admin subscription to admin user')

    // Update user subscription status
    await prisma.user.update({
      where: { id: adminUser.id },
      data: {
        isSubscribed: true,
        credits: 999999
      }
    })
  } else {
    // Ensure it's pointing to lifetime plan
    if (existingSub.planId !== lifetimePlan.id) {
      await prisma.subscription.update({
        where: { id: existingSub.id },
        data: {
          planId: lifetimePlan.id,
          plan: lifetimePlan.name,
          status: 'active',
          minutesAllowed: lifetimePlan.minutesAllowed,
          creditsAllowed: lifetimePlan.creditsAllowed
        }
      })
      console.log('Updated admin subscription to Lifetime Admin plan')
    }
  }

  console.log('Creating test trial user...')

  const existingTrialUser = await prisma.user.findUnique({
    where: {
      email: 'trial@test.com'
    }
  })

  if (!existingTrialUser) {
    const trialUser = await prisma.user.create({
      data: {
        name: 'Trial User',
        email: 'trial@test.com',
        password: await bcrypt.hash('password123', 10),
        role: 'USER',
        trialCreditsUsed: 0,
        hasRequiredPayment: false,
        updatedAt: new Date(),
        createdAt: new Date()
      }
    })

    await prisma.creditTransaction.create({
      data: {
        userId: trialUser.id,
        type: 'TRIAL',
        amount: 30,
        description: 'Initial trial credits (3 free reels)',
        createdAt: new Date()
      }
    })

    console.log('Trial user created with 30 trial credits')
  } else {
    console.log('Trial user already exists')
  }

  // ... existing code ...
  console.log('Seeding clips...')
  await seedClips()

  console.log('Seeding completed successfully')
}

async function seedClips() {
  console.log('🌱 starting seed for clips...');

  // 1. Find the admin user
  const user = await prisma.user.findFirst({
    where: { email: 'admin@admin.com' }
  });

  if (!user) {
    console.error('❌ User admin@admin.com not found. Please ensure seed.ts has run.');
    return;
  }

  console.log(`👤 Using user: ${user.email} (${user.id})`);

  // 2. Ensure a video exists
  let video = await prisma.video.findFirst({
    where: {
      userId: user.id,
      status: 'completed'
    }
  });

  if (!video) {
    console.log('📹 No video found, creating dummy video...');
    video = await prisma.video.create({
      data: {
        userId: user.id,
        title: 'Seed Test Video',
        description: 'Created by seed script',
        originalUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        duration: 600, // 10 mins
        fileSize: 10485760, // 10MB
        status: 'completed',
        uploadPath: 'seeds/test.mp4',
        aspectRatio: '16:9',
      }
    });
  }

  console.log(`🎬 Using video: ${video.title} (${video.id})`);

  // 3. Create a Clip if none exist for this video
  const existingClip = await prisma.clip.findFirst({
    where: { videoId: video.id }
  });

  if (existingClip) {
    console.log(`✅ Clip already exists: ${existingClip.id}`);
  } else {
    const clip = await prisma.clip.create({
      data: {
        videoId: video.id,
        title: 'Seed Test Clip',
        url: video.originalUrl, // reusing same url for test
        startTime: 10,
        endTime: 30,
        duration: 20,
        filename: 'clip_test.mp4',
        processingId: 'seed-proc-id-123',
        previewText: 'This is a test clip generated by seeding.'
      }
    });
    console.log(`✅ Created new clip: ${clip.id}`);
  }
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
