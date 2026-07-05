-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SocialPlatform" ADD VALUE 'INSTAGRAM';
ALTER TYPE "SocialPlatform" ADD VALUE 'YOUTUBE';
ALTER TYPE "SocialPlatform" ADD VALUE 'DRIBBBLE';
ALTER TYPE "SocialPlatform" ADD VALUE 'WEBSITE';
