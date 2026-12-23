import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { GAMES, type Mark } from '../game/game.js';
import { type MatchResult, playMatch } from '../game/match.js';
import { checkDocker, DockerBot, removeLeftovers } from '../runner/docker-bot.js';
import { eloChange } from '../tournaments/elo.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';

const CONCURRENCY = 2;
const MAX_ATTEMPTS = 3;

/** The queue is the Match table itself, so it survives a server restart. */
@Injectable()
export class MatchRunnerService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Matches');
  private active = 0;
  private hasNew = false;

  constructor(
    private readonly db: DbService,
    private readonly tournaments: TournamentsService,
  ) {}

  async onApplicationBootstrap() {
    await checkDocker().catch((error) => {
      throw new Error(`Docker is not running or the bot images are missing (see README). ${error.message}`);
    });
    await removeLeftovers();
    await this.db.match.updateMany({ where: { status: 'RUNNING' }, data: { status: 'QUEUED' } });
    await this.tournaments.resumeAll();
    this.wake();
  }

  wake() {
    this.hasNew = true;
    while (this.active < CONCURRENCY) {
      this.active++;
      void this.work().finally(() => this.active--);
    }
  }

  private async work() {
    try {
      // The flag catches a match added just as a worker decides the queue is empty.
      while (this.hasNew) {
        this.hasNew = false;
        for (let id = await this.claim(); id !== null; id = await this.claim()) {
          this.hasNew = true;
          await this.run(id);
        }
      }
    } catch (error) {
      this.logger.error('The match queue stopped', error);
    }
  }

  private async claim(): Promise<number | null> {
    const rows = await this.db.$queryRaw<{ id: number }[]>`
      UPDATE "Match" SET status = 'RUNNING'
      WHERE id = (
        SELECT id FROM "Match" WHERE status = 'QUEUED'
        -- Single matches go first, so a tournament or a series does not hold them up.
        ORDER BY "tournamentId" IS NOT NULL OR "seriesId" IS NOT NULL, id
        LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id`;
    return rows[0]?.id ?? null;
  }

  private async run(id: number) {
    const match = await this.db.match.findUniqueOrThrow({ where: { id }, include: { versionX: true, versionO: true } });
    const x = new DockerBot(match.game, match.versionX.language, match.versionX.code);
    const o = new DockerBot(match.game, match.versionO.language, match.versionO.code);
    try {
      await Promise.all([x.start(), o.start()]);
      const result = await playMatch(GAMES[match.game], { X: x, O: o });
      await this.save(id, result, x.log, o.log);
    } catch (error) {
      this.logger.error(`Match ${id} was not played`, error);
      const final = match.attempts + 1 >= MAX_ATTEMPTS;
      await this.db.match.update({
        where: { id },
        data: {
          attempts: { increment: 1 },
          status: final ? 'FAILED' : 'QUEUED',
          reason: final ? 'PLATFORM_ERROR' : null,
        },
      });
      return;
    } finally {
      await Promise.all([x.stop(), o.stop()]).catch((error) => this.logger.error('Stopping a bot', error));
    }
    if (match.tournamentId) {
      await this.tournaments.advance(match.tournamentId);
      this.wake();
    }
  }

  /** Saves the result and the ratings together, so a match can never be rated twice. */
  private async save(id: number, result: MatchResult, logX: string, logO: string) {
    // Postgres text cannot hold a NUL character, but a bot can print one.
    const clean = (text: string) => text.replaceAll('\0', '');
    const { winner, reason, reasonDetail, moves } = result;
    await this.db.$transaction(async (tx) => {
      const { botXId, botOId, seriesId } = await tx.match.findUniqueOrThrow({ where: { id } });
      // Always locking in the same order keeps parallel matches from deadlocking.
      await tx.$queryRaw`SELECT id FROM "Bot" WHERE id IN (${botXId}, ${botOId}) ORDER BY id FOR UPDATE`;
      const botX = await tx.bot.findUniqueOrThrow({ where: { id: botXId } });
      const botO = await tx.bot.findUniqueOrThrow({ where: { id: botOId } });

      let change: number | null = null;
      if (botX.ownerId !== botO.ownerId && seriesId === null) {
        change = eloChange(botX.elo, botO.elo, winner === 'X' ? 1 : winner === 'O' ? 0 : 0.5);
        const counter = (mark: Mark) => (winner === null ? 'draws' : winner === mark ? 'wins' : 'losses');
        await tx.bot.update({
          where: { id: botXId },
          data: { elo: { increment: change }, [counter('X')]: { increment: 1 } },
        });
        await tx.bot.update({
          where: { id: botOId },
          data: { elo: { decrement: change }, [counter('O')]: { increment: 1 } },
        });
      }
      await tx.match.update({
        where: { id },
        data: {
          status: 'FINISHED',
          winner,
          reason,
          reasonDetail: reasonDetail && clean(reasonDetail),
          moves: moves.map((move) => ({ ...move })),
          eloChange: change,
          logX: clean(logX),
          logO: clean(logO),
          finishedAt: new Date(),
        },
      });
    });
  }
}
