import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsEnum, IsInt, Length } from 'class-validator';
import { ApiError } from '../api-error.js';
import { AdminGuard, CurrentUser, type Session, SessionGuard } from '../auth/session.guard.js';
import { DbService, latestVersion } from '../db/db.service.js';
import { Game, TournamentFormat } from '../generated/prisma/enums.js';
import { MatchRunnerService } from '../matches/match-runner.service.js';
import { cupRounds, standings } from './schedule.js';
import { toSchedule, TournamentsService } from './tournaments.service.js';

const MAX_ENTRIES = 16;

class NewTournamentDto {
  @Length(3, 60, { message: 'TOURNAMENT_NAME_LENGTH' })
  name: string;

  @IsEnum(Game)
  game: Game;

  @IsEnum(TournamentFormat)
  format: TournamentFormat;
}

class EntryDto {
  @IsInt()
  botId: number;
}

@Controller('tournaments')
@UseGuards(SessionGuard)
export class TournamentsController {
  constructor(
    private readonly db: DbService,
    private readonly tournaments: TournamentsService,
    private readonly runner: MatchRunnerService,
  ) {}

  @Get()
  async list() {
    const all = await this.db.tournament.findMany({
      include: { _count: { select: { entries: true } } },
      orderBy: { id: 'desc' },
      take: 50,
    });
    return all.map(({ id, name, game, format, status, createdAt, _count }) => ({
      id, name, game, format, status, createdAt, entryCount: _count.entries,
    }));
  }

  @Get(':id')
  async one(@Param('id', ParseIntPipe) id: number, @CurrentUser() me: Session) {
    const tournament = await this.db.tournament.findUnique({
      where: { id },
      include: {
        entries: {
          include: { bot: { select: { name: true, elo: true, ownerId: true, owner: { select: { username: true } } } } },
          orderBy: [{ seed: 'asc' }, { bot: { elo: 'desc' } }, { botId: 'asc' }],
        },
        matches: {
          select: { id: true, round: true, pairing: true, status: true, winner: true, botXId: true, botOId: true },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!tournament) throw new ApiError('TOURNAMENT_NOT_FOUND');
    const { name, game, format, status, winnerId, entries, matches } = tournament;
    const started = entries.length > 0 && entries.every((entry) => entry.seed !== null);
    return {
      id, name, game, format, status, winnerId, matches,
      entries: entries.map(({ botId, seed, bot }) => ({
        botId, seed, name: bot.name, elo: bot.elo, owner: bot.owner.username, mine: bot.ownerId === me.id,
      })),
      standings: started && format === 'LEAGUE' ? standings(entries.length, toSchedule(tournament)) : null,
      rounds: started && format === 'CUP' ? cupRounds(entries.length, toSchedule(tournament)) : null,
    };
  }

  @Post(':id/entries')
  @HttpCode(204)
  async enter(@Param('id', ParseIntPipe) id: number, @Body() { botId }: EntryDto, @CurrentUser() me: Session) {
    await this.tournaments.locked(id, async (tx) => {
      const tournament = await tx.tournament.findUnique({
        where: { id },
        include: { entries: { include: { bot: true } } },
      });
      if (!tournament) throw new ApiError('TOURNAMENT_NOT_FOUND');
      if (tournament.status !== 'REGISTRATION') throw new ApiError('REGISTRATION_CLOSED');
      const bot = await tx.bot.findFirst({
        where: { id: botId, deleted: false, owner: { isBanned: false } },
        include: { owner: true },
      });
      if (!bot) throw new ApiError('BOT_NOT_FOUND');
      // An administrator can fill the tournament with built-in bots (their owner has no password).
      const builtIn = bot.owner.passwordHash === null;
      if (bot.ownerId !== me.id && !(me.isAdmin && builtIn)) throw new ApiError('BOT_NOT_YOURS');
      if (bot.game !== tournament.game) throw new ApiError('DIFFERENT_GAMES');
      if (tournament.entries.some((e) => e.botId === botId || (!builtIn && e.bot.ownerId === bot.ownerId))) {
        throw new ApiError('ALREADY_REGISTERED');
      }
      if (tournament.entries.length >= MAX_ENTRIES) throw new ApiError('TOURNAMENT_FULL');
      await tx.tournamentEntry.create({ data: { tournamentId: id, botId } });
    });
  }

  @Delete(':id/entries/:botId')
  @HttpCode(204)
  async withdraw(
    @Param('id', ParseIntPipe) id: number,
    @Param('botId', ParseIntPipe) botId: number,
    @CurrentUser() me: Session,
  ) {
    await this.tournaments.locked(id, async (tx) => {
      const { count } = await tx.tournamentEntry.deleteMany({
        where: {
          tournamentId: id, botId, tournament: { status: 'REGISTRATION' },
          ...(me.isAdmin ? {} : { bot: { ownerId: me.id } }),
        },
      });
      if (!count) throw new ApiError('ENTRY_NOT_FOUND');
    });
  }

  @Post()
  @UseGuards(AdminGuard)
  async create(@Body() { name, game, format }: NewTournamentDto) {
    const { id } = await this.db.tournament.create({ data: { name, game, format } });
    return { id };
  }

  @Post(':id/start')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  async start(@Param('id', ParseIntPipe) id: number) {
    await this.tournaments.locked(id, async (tx) => {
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
      if (entries.length < 2) throw new ApiError('NOT_ENOUGH_BOTS');
      for (const [i, { botId, bot }] of entries.entries()) {
        await tx.tournamentEntry.update({
          where: { tournamentId_botId: { tournamentId: id, botId } },
          data: { seed: i + 1, versionId: bot.versions[0].id },
        });
      }
    });
    await this.tournaments.advance(id);
    this.runner.wake();
  }

  @Post(':id/cancel')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  async cancel(@Param('id', ParseIntPipe) id: number) {
    await this.tournaments.locked(id, async (tx) => {
      const { count } = await tx.tournament.updateMany({
        where: { id, status: { in: ['REGISTRATION', 'RUNNING'] } },
        data: { status: 'CANCELLED' },
      });
      if (!count) throw new ApiError('TOURNAMENT_NOT_ACTIVE');
      await tx.match.deleteMany({ where: { tournamentId: id, status: 'QUEUED' } });
    });
  }

  /** Puts matches that a platform failure prevented back in the queue. */
  @Post(':id/retry')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  async retry(@Param('id', ParseIntPipe) id: number) {
    const { count } = await this.db.match.updateMany({
      where: { tournamentId: id, status: 'FAILED', tournament: { status: 'RUNNING' } },
      data: { status: 'QUEUED', attempts: 0, reason: null },
    });
    if (!count) throw new ApiError('NOTHING_TO_RETRY');
    this.runner.wake();
  }
}
