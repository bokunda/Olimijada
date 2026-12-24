import { Injectable } from '@nestjs/common';
import { ApiError } from '../api-error.js';
import { DbService, latestVersion } from '../db/db.service.js';
import type { Mark } from '../game/game.js';
import type { Prisma } from '../generated/prisma/client.js';
import { cupRounds, leaguePairings, type Pairing, type ScheduledMatch, standings, tiePairings } from './schedule.js';

const forSchedule = {
  entries: { orderBy: { seed: 'asc' } },
  matches: { select: { round: true, pairing: true, status: true, winner: true, botXId: true, botOId: true } },
} as const satisfies Prisma.TournamentInclude;

type TournamentWithMatches = Prisma.TournamentGetPayload<{ include: typeof forSchedule }>;

/** Translates matches from the database (bot ids) to the schedule (seeds). */
export function toSchedule(tournament: Pick<TournamentWithMatches, 'entries' | 'matches'>): ScheduledMatch[] {
  const seeds = new Map(tournament.entries.map((entry) => [entry.botId, entry.seed!]));
  return tournament.matches.map((m) => ({
    round: m.round!,
    pairing: m.pairing!,
    x: seeds.get(m.botXId)!,
    o: seeds.get(m.botOId)!,
    finished: m.status === 'FINISHED',
    winner: m.winner as Mark | null,
  }));
}

@Injectable()
export class TournamentsService {
  constructor(private readonly db: DbService) {}

  /** Locks the tournament so that registration, start and progress cannot overlap. */
  locked<T>(id: number, action: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Tournament" WHERE id = ${id} FOR UPDATE`;
      return action(tx);
    });
  }

  /** Closes registration, ranks the bots, fixes their versions and adds the first matches. */
  async start(id: number, { cancelIfTooFew = false } = {}): Promise<void> {
    await this.locked(id, async (tx) => {
      const { count } = await tx.tournament.updateMany({
        where: { id, status: 'REGISTRATION' },
        data: { status: 'RUNNING' },
      });
      if (!count) throw new ApiError('REGISTRATION_CLOSED');
      await tx.tournamentEntry.deleteMany({ where: { tournamentId: id, bot: { owner: { isBanned: true } } } });
      const entries = await tx.tournamentEntry.findMany({
        where: { tournamentId: id },
        include: { bot: { select: { versions: latestVersion } } },
        orderBy: [{ bot: { elo: 'desc' } }, { botId: 'asc' }],
      });
      if (entries.length < 2) {
        if (!cancelIfTooFew) throw new ApiError('NOT_ENOUGH_BOTS');
        await tx.tournament.update({ where: { id }, data: { status: 'CANCELLED' } });
        return;
      }
      for (const [i, { botId, bot }] of entries.entries()) {
        await tx.tournamentEntry.update({
          where: { tournamentId_botId: { tournamentId: id, botId } },
          data: { seed: i + 1, versionId: bot.versions[0].id },
        });
      }
    });
    await this.advance(id);
  }

  /** Adds the next matches or finishes the tournament. Safe to call repeatedly. */
  advance(id: number): Promise<void> {
    return this.locked(id, async (tx) => {
      const tournament = await tx.tournament.findUniqueOrThrow({ where: { id }, include: forSchedule });
      if (tournament.status !== 'RUNNING') return;

      const size = tournament.entries.length;
      const matches = toSchedule(tournament);
      let next: Pairing[] = [];
      let winner: number | null | undefined;

      if (tournament.format === 'LEAGUE') {
        if (!matches.length) next = leaguePairings(size);
        else if (matches.every((m) => m.finished)) winner = standings(size, matches)[0].seed;
      } else {
        const rounds = cupRounds(size, matches);
        next = rounds.flat()
          .filter((tie) => !matches.some((m) => m.round === tie.round && m.pairing === tie.pairing))
          .flatMap(tiePairings);
        winner = rounds.at(-1)![0].winner;
      }

      const botId = (seed: number) => tournament.entries[seed - 1].botId;
      const versionId = (seed: number) => tournament.entries[seed - 1].versionId!;
      if (next.length) {
        await tx.match.createMany({
          data: next.map(({ round, pairing, x, o }) => ({
            tournamentId: id, game: tournament.game, round, pairing,
            botXId: botId(x), botOId: botId(o), versionXId: versionId(x), versionOId: versionId(o),
          })),
        });
      }
      if (winner) {
        await tx.tournament.update({ where: { id }, data: { status: 'FINISHED', winnerId: botId(winner) } });
      }
    });
  }

  /** Picks up whatever a server shutdown interrupted. */
  async resumeAll() {
    const running = await this.db.tournament.findMany({ where: { status: 'RUNNING' }, select: { id: true } });
    for (const { id } of running) await this.advance(id);
  }
}
