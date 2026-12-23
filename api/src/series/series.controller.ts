import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsInt } from 'class-validator';
import { ApiError } from '../api-error.js';
import { CurrentUser, type Session, SessionGuard } from '../auth/session.guard.js';
import { DbService, latestVersion } from '../db/db.service.js';
import { MatchRunnerService } from '../matches/match-runner.service.js';

const LENGTH = 10;

class NewSeriesDto {
  @IsInt()
  botA: number;

  @IsInt()
  botB: number;
}

/** Ten matches with sides swapped. They do not change ratings, so they can be used for measuring. */
@Controller('series')
@UseGuards(SessionGuard)
export class SeriesController {
  constructor(
    private readonly db: DbService,
    private readonly runner: MatchRunnerService,
  ) {}

  @Get(':id')
  async one(@Param('id', ParseIntPipe) id: number) {
    const bot = { select: { id: true, name: true, game: true, owner: { select: { username: true } } } } as const;
    const series = await this.db.series.findUnique({
      where: { id },
      include: {
        botA: bot,
        botB: bot,
        matches: { select: { id: true, status: true, winner: true, botXId: true }, orderBy: { id: 'asc' } },
      },
    });
    if (!series) throw new ApiError('SERIES_NOT_FOUND');
    const view = ({ id, name, owner }: typeof series.botA) => ({ id, name, owner: owner.username });
    return {
      id,
      game: series.botA.game,
      createdAt: series.createdAt,
      botA: view(series.botA),
      botB: view(series.botB),
      matches: series.matches.map((m) => ({
        id: m.id,
        status: m.status,
        first: m.botXId === series.botAId ? 'A' : 'B',
        winner: m.winner && ((m.winner === 'X') === (m.botXId === series.botAId) ? 'A' : 'B'),
      })),
    };
  }

  @Post()
  async create(@Body() { botA, botB }: NewSeriesDto, @CurrentUser() me: Session) {
    if (botA === botB) throw new ApiError('SAME_BOT');
    const bots = await this.db.bot.findMany({
      where: { id: { in: [botA, botB] }, deleted: false, owner: { isBanned: false } },
      include: { versions: latestVersion },
    });
    const [a, b] = [botA, botB].map((id) => bots.find((bot) => bot.id === id));
    if (!a || !b) throw new ApiError('BOT_NOT_FOUND');
    if (a.ownerId !== me.id && b.ownerId !== me.id) throw new ApiError('NEEDS_OWN_BOT');
    if (a.game !== b.game) throw new ApiError('DIFFERENT_GAMES');

    const { id } = await this.db.$transaction(async (tx) => {
      // The lock keeps two requests at once from both finding no active series.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${me.id} FOR UPDATE`;
      const active = await tx.match.count({
        where: { requestedById: me.id, seriesId: { not: null }, status: { in: ['QUEUED', 'RUNNING'] } },
      });
      if (active) throw new ApiError('QUEUE_FULL');
      return tx.series.create({
        data: {
          botAId: botA,
          botBId: botB,
          requestedById: me.id,
          matches: {
            create: Array.from({ length: LENGTH }, (_, i) => {
              const [x, o] = i % 2 ? [b, a] : [a, b];
              return {
                game: a.game, botXId: x.id, botOId: o.id, versionXId: x.versions[0].id, versionOId: o.versions[0].id,
                requestedById: me.id,
              };
            }),
          },
        },
      });
    });
    this.runner.wake();
    return { id };
  }
}
