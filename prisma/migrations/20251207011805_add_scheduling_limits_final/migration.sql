-- AlterTable
ALTER TABLE "SubscriptionPlan" ADD COLUMN     "maxScheduledPosts" INTEGER NOT NULL DEFAULT 5;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "maxScheduledPosts" INTEGER NOT NULL DEFAULT 0;
