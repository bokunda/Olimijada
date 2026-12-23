import { Body, Controller, Get, Param, ParseBoolPipe, ParseEnumPipe, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { IsInt } from 'class-validator';
import { ApiError } from '../api-error.js';
import { CurrentUser, type Session, SessionGuard } from '../auth/session.guard.js';
import { DbService } from '../db/db.service.js';
import { Game } from '../generated/prisma/enums.js';
import { MatchRunnerService } from './match-runner.service.js';

const MAX_QUEUED = 5;

class NewMatchDto {
  @IsInt()
  botX: number;

  @IsInt()
  botO: number;
}

const bot = { select: { id: true, name: true, ownerId: true, owner: { select: { username: true } } } } as const;

const toView = ({ id, name, owner }: { id: number; name: string; owner: { username: string } }) => ({
  id, name, owner: owner.username,
});

@Controller('matches')
@UseGuards(SessionGuard)
export class MatchesController {
  constructor(
    private readonly db: DbService,
    private readonly runner: MatchRunnerService,
  ) {}

  /** Finished matches newest first; active ones in the order they will be played. Older pages: before = last id. */
  @Get()
  async list(
    @CurrentUser() me: Session,
    @Query('game', new ParseEnumPipe(Game, { optional: true })) game?: Game,
    @Query('mine', new ParseBoolPipe({ optional: true })) mine?: boolean,
    @Query('active', new ParseBoolPipe({ optional: true })) active?: boolean,
    @Query('before', new ParseIntPipe({ optional: true })) before?: number,
  ) {
    const matches = await this.db.match.findMany({
      where: {
        game,
        status: { in: active ? ['QUEUED', 'RUNNING'] : ['FINISHED', 'FAILED'] },
        id: { lt: before },
        OR: mine ? [{ botX: { ownerId: me.id } }, { botO: { ownerId: me.id } }] : undefined,
      },
      select: {
        id: true, game: true, status: true, winner: true, createdAt: true, botX: bot, botO: bot,
        tournament: { select: { id: true, name: true } },
      },
      orderBy: active ? [{ status: 'desc' }, { id: 'asc' }] : { id: 'desc' },
      take: 30,
    });
    return matches.map((m) => ({ ...m, botX: toView(m.botX), botO: toView(m.botO) }));
  }

  @Get(':id')
  async one(@Param('id', ParseIntPipe) id: number, @CurrentUser() me: Session) {
    const match = await this.db.match.findUnique({
      where: { id },
      select: {
        id: true, game: true, status: true, winner: true, reason: true, reasonDetail: true, moves: true,
        eloChange: true, createdAt: true, logX: true, logO: true, botX: bot, botO: bot,
        tournament: { select: { id: true, name: true } },
      },
    });
    if (!match) throw new ApiError('MATCH_NOT_FOUND');
    return {
      ...match,
      botX: toView(match.botX),
      botO: toView(match.botO),
      // Only the bot's owner can see its log.
      logX: match.botX.ownerId === me.id ? match.logX : null,
      logO: match.botO.ownerId === me.id ? match.logO : null,
    };
  }

  @Post()
  async create(@Body() { botX, botO }: NewMatchDto, @CurrentUser() me: Session) {
    const bots = await this.db.bot.findMany({
      where: { id: { in: [botX, botO] }, deleted: false, owner: { isBanned: false } },
    });
    if (bots.length !== new Set([botX, botO]).size) throw new ApiError('BOT_NOT_FOUND');
    if (!bots.some((b) => b.ownerId === me.id)) throw new ApiError('NEEDS_OWN_BOT');
    if (new Set(bots.map((b) => b.game)).size > 1) throw new ApiError('DIFFERENT_GAMES');
    const queued = await this.db.match.count({
      where: { requestedById: me.id, tournamentId: null, status: { in: ['QUEUED', 'RUNNING'] } },
    });
    if (queued >= MAX_QUEUED) throw new ApiError('QUEUE_FULL');

    const { id } = await this.db.match.create({
      data: { game: bots[0].game, botXId: botX, botOId: botO, requestedById: me.id },
    });
    this.runner.wake();
    return { id };
  }
}
