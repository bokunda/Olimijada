-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Match_botXId_idx" ON "Match"("botXId");

-- CreateIndex
CREATE INDEX "Match_botOId_idx" ON "Match"("botOId");

