/*
  Warnings:

  - You are about to drop the `NavbarFeature` table. If the table is not empty, all the data it contains will be lost.

*/
-- AlterTable
ALTER TABLE "AppSettings" ADD COLUMN     "enableGoogleLogin" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Subscription" ALTER COLUMN "minutesAllowed" SET DEFAULT 60;

-- AlterTable
ALTER TABLE "SubscriptionPlan" ADD COLUMN     "isFree" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isLifetime" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lifetimePrice" DOUBLE PRECISION,
ADD COLUMN     "stripeLifetimePriceId" TEXT,
ALTER COLUMN "minutesAllowed" SET DEFAULT 60,
ALTER COLUMN "maxFileSize" SET DEFAULT 100,
ALTER COLUMN "maxConcurrentRequests" SET DEFAULT 2;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "credits" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "maxConcurrentRequests" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "storageLimit" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Video" ADD COLUMN     "clipId" TEXT,
ADD COLUMN     "externalCreatedAt" TIMESTAMP(3),
ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "filename" TEXT,
ADD COLUMN     "hasSrt" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "hasWordTimestamps" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "previewText" TEXT,
ADD COLUMN     "processingId" TEXT,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "subtitleFormat" TEXT,
ADD COLUMN     "subtitleId" TEXT,
ADD COLUMN     "subtitleUrl" TEXT,
ADD COLUMN     "withCaptions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "wordTimestampFormat" TEXT,
ADD COLUMN     "wordTimestampId" TEXT,
ADD COLUMN     "wordTimestampUrl" TEXT;

-- DropTable
DROP TABLE "NavbarFeature";

-- CreateTable
CREATE TABLE "Feature" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "isExperimental" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Feature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanFeature" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "featureId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanFeature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionFeatureOverride" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "featureId" TEXT NOT NULL,
    "enabled" BOOLEAN,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionFeatureOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeaturePricing" (
    "id" TEXT NOT NULL,
    "featureKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeaturePricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserFeaturePurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "featureKey" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "totalPrice" DOUBLE PRECISION NOT NULL,
    "stripePaymentId" TEXT,
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "UserFeaturePurchase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Feature_key_key" ON "Feature"("key");

-- CreateIndex
CREATE UNIQUE INDEX "PlanFeature_planId_featureId_key" ON "PlanFeature"("planId", "featureId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionFeatureOverride_subscriptionId_featureId_key" ON "SubscriptionFeatureOverride"("subscriptionId", "featureId");

-- CreateIndex
CREATE UNIQUE INDEX "FeaturePricing_featureKey_key" ON "FeaturePricing"("featureKey");

-- CreateIndex
CREATE INDEX "FeaturePricing_featureKey_idx" ON "FeaturePricing"("featureKey");

-- CreateIndex
CREATE INDEX "FeaturePricing_isActive_idx" ON "FeaturePricing"("isActive");

-- CreateIndex
CREATE INDEX "UserFeaturePurchase_userId_idx" ON "UserFeaturePurchase"("userId");

-- CreateIndex
CREATE INDEX "UserFeaturePurchase_featureKey_idx" ON "UserFeaturePurchase"("featureKey");

-- CreateIndex
CREATE INDEX "UserFeaturePurchase_purchasedAt_idx" ON "UserFeaturePurchase"("purchasedAt");

-- AddForeignKey
ALTER TABLE "PlanFeature" ADD CONSTRAINT "PlanFeature_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanFeature" ADD CONSTRAINT "PlanFeature_featureId_fkey" FOREIGN KEY ("featureId") REFERENCES "Feature"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionFeatureOverride" ADD CONSTRAINT "SubscriptionFeatureOverride_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionFeatureOverride" ADD CONSTRAINT "SubscriptionFeatureOverride_featureId_fkey" FOREIGN KEY ("featureId") REFERENCES "Feature"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserFeaturePurchase" ADD CONSTRAINT "UserFeaturePurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
