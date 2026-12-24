-- Svi postojeci botovi i mecevi su iks-oks, pa kolona privremeno dobija tu vrednost.
-- CreateEnum
CREATE TYPE "Igra" AS ENUM ('XOX', 'CETIRI_U_NIZU');

-- CreateEnum
CREATE TYPE "TipTurnira" AS ENUM ('LIGA', 'KUP');

-- CreateEnum
CREATE TYPE "StatusTurnira" AS ENUM ('PRIJAVE', 'U_TOKU', 'ZAVRSEN', 'OTKAZAN');

-- DropForeignKey
ALTER TABLE "Mec" DROP CONSTRAINT "Mec_pokrenuoId_fkey";

-- AlterTable
ALTER TABLE "Bot" ADD COLUMN     "elo" INTEGER NOT NULL DEFAULT 1000,
ADD COLUMN     "igra" "Igra" NOT NULL DEFAULT 'XOX',
ADD COLUMN     "nereseno" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pobede" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "porazi" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Korisnik" ADD COLUMN     "admin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "banovan" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Mec" ADD COLUMN     "eloPromena" INTEGER,
ADD COLUMN     "igra" "Igra" NOT NULL DEFAULT 'XOX',
ADD COLUMN     "kolo" INTEGER,
ADD COLUMN     "par" INTEGER,
ADD COLUMN     "pokusaja" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "turnirId" INTEGER,
ALTER COLUMN "pokrenuoId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Turnir" (
    "id" SERIAL NOT NULL,
    "naziv" TEXT NOT NULL,
    "igra" "Igra" NOT NULL,
    "tip" "TipTurnira" NOT NULL,
    "status" "StatusTurnira" NOT NULL DEFAULT 'PRIJAVE',
    "pobednikId" INTEGER,
    "kreiran" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Turnir_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prijava" (
    "turnirId" INTEGER NOT NULL,
    "botId" INTEGER NOT NULL,
    "nosilac" INTEGER,

    CONSTRAINT "Prijava_pkey" PRIMARY KEY ("turnirId","botId")
);

-- CreateIndex
CREATE INDEX "Turnir_status_idx" ON "Turnir"("status");

-- CreateIndex
CREATE INDEX "Mec_turnirId_idx" ON "Mec"("turnirId");

-- AddForeignKey
ALTER TABLE "Prijava" ADD CONSTRAINT "Prijava_turnirId_fkey" FOREIGN KEY ("turnirId") REFERENCES "Turnir"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prijava" ADD CONSTRAINT "Prijava_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mec" ADD CONSTRAINT "Mec_pokrenuoId_fkey" FOREIGN KEY ("pokrenuoId") REFERENCES "Korisnik"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mec" ADD CONSTRAINT "Mec_turnirId_fkey" FOREIGN KEY ("turnirId") REFERENCES "Turnir"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Bot" ALTER COLUMN "igra" DROP DEFAULT;
ALTER TABLE "Mec" ALTER COLUMN "igra" DROP DEFAULT;
