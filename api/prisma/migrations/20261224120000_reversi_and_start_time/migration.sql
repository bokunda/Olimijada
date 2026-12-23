-- AlterEnum
ALTER TYPE "EndReason" ADD VALUE 'MORE_DISCS';

-- AlterEnum
ALTER TYPE "Game" ADD VALUE 'REVERSI';

-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN     "startsAt" TIMESTAMP(3);

