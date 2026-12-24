-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "seriesId" INTEGER,
ADD COLUMN     "versionOId" INTEGER,
ADD COLUMN     "versionXId" INTEGER;

-- AlterTable
ALTER TABLE "TournamentEntry" ADD COLUMN     "versionId" INTEGER;

-- CreateTable
CREATE TABLE "BotVersion" (
    "id" SERIAL NOT NULL,
    "botId" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "language" "Language" NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BotVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Series" (
    "id" SERIAL NOT NULL,
    "botAId" INTEGER NOT NULL,
    "botBId" INTEGER NOT NULL,
    "requestedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Series_pkey" PRIMARY KEY ("id")
);

-- The code every bot has now becomes its version 1, and everything played so far was played with it.
INSERT INTO "BotVersion" ("botId", "number", "language", "code", "createdAt")
SELECT "id", 1, "language", "code", "createdAt" FROM "Bot" ORDER BY "id";

UPDATE "Match" SET
    "versionXId" = (SELECT "id" FROM "BotVersion" WHERE "botId" = "Match"."botXId"),
    "versionOId" = (SELECT "id" FROM "BotVersion" WHERE "botId" = "Match"."botOId");

UPDATE "TournamentEntry" SET "versionId" = (SELECT "id" FROM "BotVersion" WHERE "botId" = "TournamentEntry"."botId")
WHERE "seed" IS NOT NULL;

ALTER TABLE "Match" ALTER COLUMN "versionXId" SET NOT NULL,
ALTER COLUMN "versionOId" SET NOT NULL;

ALTER TABLE "Bot" DROP COLUMN "code",
DROP COLUMN "language";

-- CreateIndex
CREATE UNIQUE INDEX "BotVersion_botId_number_key" ON "BotVersion"("botId", "number");

-- CreateIndex
CREATE INDEX "Series_botAId_idx" ON "Series"("botAId");

-- CreateIndex
CREATE INDEX "Series_botBId_idx" ON "Series"("botBId");

-- CreateIndex
CREATE INDEX "Match_seriesId_idx" ON "Match"("seriesId");

-- AddForeignKey
ALTER TABLE "BotVersion" ADD CONSTRAINT "BotVersion_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Series" ADD CONSTRAINT "Series_botAId_fkey" FOREIGN KEY ("botAId") REFERENCES "Bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Series" ADD CONSTRAINT "Series_botBId_fkey" FOREIGN KEY ("botBId") REFERENCES "Bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Series" ADD CONSTRAINT "Series_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentEntry" ADD CONSTRAINT "TournamentEntry_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "BotVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_versionXId_fkey" FOREIGN KEY ("versionXId") REFERENCES "BotVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_versionOId_fkey" FOREIGN KEY ("versionOId") REFERENCES "BotVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series"("id") ON DELETE SET NULL ON UPDATE CASCADE;

