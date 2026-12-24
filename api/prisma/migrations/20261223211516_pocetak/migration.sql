-- CreateEnum
CREATE TYPE "Jezik" AS ENUM ('JS', 'PYTHON');

-- CreateEnum
CREATE TYPE "StatusMeca" AS ENUM ('CEKA', 'U_TOKU', 'ZAVRSEN', 'GRESKA');

-- CreateTable
CREATE TABLE "Korisnik" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "lozinkaHash" TEXT,
    "kreiran" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Korisnik_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bot" (
    "id" SERIAL NOT NULL,
    "naziv" TEXT NOT NULL,
    "jezik" "Jezik" NOT NULL,
    "kod" TEXT NOT NULL,
    "obrisan" BOOLEAN NOT NULL DEFAULT false,
    "kreiran" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "korisnikId" INTEGER NOT NULL,

    CONSTRAINT "Bot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mec" (
    "id" SERIAL NOT NULL,
    "status" "StatusMeca" NOT NULL DEFAULT 'CEKA',
    "botXId" INTEGER NOT NULL,
    "botOId" INTEGER NOT NULL,
    "pokrenuoId" INTEGER NOT NULL,
    "pobednik" TEXT,
    "razlog" TEXT,
    "potezi" JSONB NOT NULL DEFAULT '[]',
    "dnevnikX" TEXT NOT NULL DEFAULT '',
    "dnevnikO" TEXT NOT NULL DEFAULT '',
    "kreiran" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "zavrsen" TIMESTAMP(3),

    CONSTRAINT "Mec_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Korisnik_username_key" ON "Korisnik"("username");

-- CreateIndex
CREATE INDEX "Bot_korisnikId_idx" ON "Bot"("korisnikId");

-- CreateIndex
CREATE INDEX "Mec_status_idx" ON "Mec"("status");

-- AddForeignKey
ALTER TABLE "Bot" ADD CONSTRAINT "Bot_korisnikId_fkey" FOREIGN KEY ("korisnikId") REFERENCES "Korisnik"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mec" ADD CONSTRAINT "Mec_botXId_fkey" FOREIGN KEY ("botXId") REFERENCES "Bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mec" ADD CONSTRAINT "Mec_botOId_fkey" FOREIGN KEY ("botOId") REFERENCES "Bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mec" ADD CONSTRAINT "Mec_pokrenuoId_fkey" FOREIGN KEY ("pokrenuoId") REFERENCES "Korisnik"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
