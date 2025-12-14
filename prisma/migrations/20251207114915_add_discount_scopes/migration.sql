-- CreateEnum
CREATE TYPE "DiscountScope" AS ENUM ('GLOBAL', 'SUBSCRIPTION', 'CREDITS');

-- CreateEnum
CREATE TYPE "DiscountInterval" AS ENUM ('MONTHLY', 'YEARLY', 'LIFETIME');

-- AlterTable
ALTER TABLE "Discount" ADD COLUMN     "planInterval" "DiscountInterval",
ADD COLUMN     "scope" "DiscountScope" NOT NULL DEFAULT 'GLOBAL';
