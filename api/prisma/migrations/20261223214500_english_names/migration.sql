-- Renames everything to English. No rows are lost.
ALTER TYPE "Igra" RENAME TO "Game";
ALTER TYPE "Game" RENAME VALUE 'XOX' TO 'TIC_TAC_TOE';
ALTER TYPE "Game" RENAME VALUE 'CETIRI_U_NIZU' TO 'CONNECT_FOUR';
ALTER TYPE "Jezik" RENAME TO "Language";
ALTER TYPE "TipTurnira" RENAME TO "TournamentFormat";
ALTER TYPE "TournamentFormat" RENAME VALUE 'LIGA' TO 'LEAGUE';
ALTER TYPE "TournamentFormat" RENAME VALUE 'KUP' TO 'CUP';
ALTER TYPE "StatusTurnira" RENAME TO "TournamentStatus";
ALTER TYPE "TournamentStatus" RENAME VALUE 'PRIJAVE' TO 'REGISTRATION';
ALTER TYPE "TournamentStatus" RENAME VALUE 'U_TOKU' TO 'RUNNING';
ALTER TYPE "TournamentStatus" RENAME VALUE 'ZAVRSEN' TO 'FINISHED';
ALTER TYPE "TournamentStatus" RENAME VALUE 'OTKAZAN' TO 'CANCELLED';
ALTER TYPE "StatusMeca" RENAME TO "MatchStatus";
ALTER TYPE "MatchStatus" RENAME VALUE 'CEKA' TO 'QUEUED';
ALTER TYPE "MatchStatus" RENAME VALUE 'U_TOKU' TO 'RUNNING';
ALTER TYPE "MatchStatus" RENAME VALUE 'ZAVRSEN' TO 'FINISHED';
ALTER TYPE "MatchStatus" RENAME VALUE 'GRESKA' TO 'FAILED';

ALTER TABLE "Korisnik" RENAME TO "User";
ALTER TABLE "User" RENAME COLUMN "lozinkaHash" TO "passwordHash";
ALTER TABLE "User" RENAME COLUMN "admin" TO "isAdmin";
ALTER TABLE "User" RENAME COLUMN "banovan" TO "isBanned";
ALTER TABLE "User" RENAME COLUMN "kreiran" TO "createdAt";
ALTER TABLE "User" RENAME CONSTRAINT "Korisnik_pkey" TO "User_pkey";
ALTER SEQUENCE "Korisnik_id_seq" RENAME TO "User_id_seq";
ALTER TABLE "Bot" RENAME COLUMN "naziv" TO "name";
ALTER TABLE "Bot" RENAME COLUMN "igra" TO "game";
ALTER TABLE "Bot" RENAME COLUMN "jezik" TO "language";
ALTER TABLE "Bot" RENAME COLUMN "kod" TO "code";
ALTER TABLE "Bot" RENAME COLUMN "obrisan" TO "deleted";
ALTER TABLE "Bot" RENAME COLUMN "kreiran" TO "createdAt";
ALTER TABLE "Bot" RENAME COLUMN "korisnikId" TO "ownerId";
ALTER TABLE "Bot" RENAME COLUMN "pobede" TO "wins";
ALTER TABLE "Bot" RENAME COLUMN "nereseno" TO "draws";
ALTER TABLE "Bot" RENAME COLUMN "porazi" TO "losses";
ALTER TABLE "Turnir" RENAME TO "Tournament";
ALTER TABLE "Tournament" RENAME COLUMN "naziv" TO "name";
ALTER TABLE "Tournament" RENAME COLUMN "igra" TO "game";
ALTER TABLE "Tournament" RENAME COLUMN "tip" TO "format";
ALTER TABLE "Tournament" RENAME COLUMN "pobednikId" TO "winnerId";
ALTER TABLE "Tournament" RENAME COLUMN "kreiran" TO "createdAt";
ALTER TABLE "Tournament" RENAME CONSTRAINT "Turnir_pkey" TO "Tournament_pkey";
ALTER SEQUENCE "Turnir_id_seq" RENAME TO "Tournament_id_seq";
ALTER TABLE "Prijava" RENAME TO "TournamentEntry";
ALTER TABLE "TournamentEntry" RENAME COLUMN "turnirId" TO "tournamentId";
ALTER TABLE "TournamentEntry" RENAME COLUMN "nosilac" TO "seed";
ALTER TABLE "TournamentEntry" RENAME CONSTRAINT "Prijava_pkey" TO "TournamentEntry_pkey";
ALTER TABLE "Mec" RENAME TO "Match";
ALTER TABLE "Match" RENAME COLUMN "igra" TO "game";
ALTER TABLE "Match" RENAME COLUMN "pokusaja" TO "attempts";
ALTER TABLE "Match" RENAME COLUMN "pokrenuoId" TO "requestedById";
ALTER TABLE "Match" RENAME COLUMN "turnirId" TO "tournamentId";
ALTER TABLE "Match" RENAME COLUMN "kolo" TO "round";
ALTER TABLE "Match" RENAME COLUMN "par" TO "pairing";
ALTER TABLE "Match" RENAME COLUMN "pobednik" TO "winner";
ALTER TABLE "Match" RENAME COLUMN "razlog" TO "reason";
ALTER TABLE "Match" RENAME COLUMN "potezi" TO "moves";
ALTER TABLE "Match" RENAME COLUMN "eloPromena" TO "eloChange";
ALTER TABLE "Match" RENAME COLUMN "dnevnikX" TO "logX";
ALTER TABLE "Match" RENAME COLUMN "dnevnikO" TO "logO";
ALTER TABLE "Match" RENAME COLUMN "kreiran" TO "createdAt";
ALTER TABLE "Match" RENAME COLUMN "zavrsen" TO "finishedAt";
ALTER TABLE "Match" RENAME CONSTRAINT "Mec_pkey" TO "Match_pkey";
ALTER SEQUENCE "Mec_id_seq" RENAME TO "Match_id_seq";

ALTER TABLE "Bot" RENAME CONSTRAINT "Bot_korisnikId_fkey" TO "Bot_ownerId_fkey";
ALTER TABLE "Match" RENAME CONSTRAINT "Mec_botXId_fkey" TO "Match_botXId_fkey";
ALTER TABLE "Match" RENAME CONSTRAINT "Mec_botOId_fkey" TO "Match_botOId_fkey";
ALTER TABLE "Match" RENAME CONSTRAINT "Mec_pokrenuoId_fkey" TO "Match_requestedById_fkey";
ALTER TABLE "Match" RENAME CONSTRAINT "Mec_turnirId_fkey" TO "Match_tournamentId_fkey";
ALTER TABLE "TournamentEntry" RENAME CONSTRAINT "Prijava_turnirId_fkey" TO "TournamentEntry_tournamentId_fkey";
ALTER TABLE "TournamentEntry" RENAME CONSTRAINT "Prijava_botId_fkey" TO "TournamentEntry_botId_fkey";
ALTER INDEX "Korisnik_username_key" RENAME TO "User_username_key";
ALTER INDEX "Bot_korisnikId_idx" RENAME TO "Bot_ownerId_idx";
ALTER INDEX "Mec_status_idx" RENAME TO "Match_status_idx";
ALTER INDEX "Mec_turnirId_idx" RENAME TO "Match_tournamentId_idx";
ALTER INDEX "Turnir_status_idx" RENAME TO "Tournament_status_idx";

-- Results used to be stored as Serbian sentences; they become codes that the client can translate.
CREATE TYPE "EndReason" AS ENUM ('LINE', 'DRAW', 'ILLEGAL_MOVE', 'TIMEOUT', 'CRASHED', 'INVALID_OUTPUT', 'OUTPUT_TOO_LONG', 'EARLY_OUTPUT', 'PLATFORM_ERROR');
ALTER TABLE "Match" ADD COLUMN "reasonDetail" TEXT;
UPDATE "Match" SET "reasonDetail" = coalesce(substring("reason" from 'potez \((.*)\)$'), substring("reason" from 'odgovor "(.*)"$'), substring("reason" from '\(kod (.*)\)$'));
ALTER TABLE "Match" ALTER COLUMN "reason" TYPE "EndReason" USING (CASE
  WHEN "reason" IS NULL THEN NULL
  WHEN "reason" LIKE '_: nedozvoljen potez%' THEN 'ILLEGAL_MOVE'
  WHEN "reason" LIKE '_: isteklo vreme%' THEN 'TIMEOUT'
  WHEN "reason" LIKE '_: bot se ugasio%' THEN 'CRASHED'
  WHEN "reason" LIKE '_: neispravan odgovor%' THEN 'INVALID_OUTPUT'
  WHEN "reason" LIKE '_: predugačak ispis%' THEN 'OUTPUT_TOO_LONG'
  WHEN "reason" LIKE '_: ispis pre%' THEN 'EARLY_OUTPUT'
  WHEN "reason" = 'Nerešeno' THEN 'DRAW'
  WHEN "reason" LIKE '% u nizu' THEN 'LINE'
  ELSE 'PLATFORM_ERROR'
END)::"EndReason";

UPDATE "Match" SET "moves" = (
  SELECT jsonb_agg(jsonb_build_object('mark', m->'znak', 'cell', m->'polje', 'ms', m->'ms') ORDER BY n)
  FROM jsonb_array_elements("moves") WITH ORDINALITY AS t(m, n))
WHERE jsonb_array_length("moves") > 0;

-- The built-in opponents; their code is refreshed when the server starts.
UPDATE "Bot" SET "name" = CASE "name" WHEN 'Nasumični' THEN 'Random' ELSE 'Careful' END
WHERE "name" IN ('Nasumični', 'Pažljivi') AND "ownerId" = (SELECT "id" FROM "User" WHERE "username" = 'olimijada');
