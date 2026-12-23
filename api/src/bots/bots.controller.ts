import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsEnum, Length } from 'class-validator';
import { ApiError } from '../api-error.js';
import { CurrentUser, type Session, SessionGuard } from '../auth/session.guard.js';
import { DbService, latestVersion } from '../db/db.service.js';
import { Game, Language } from '../generated/prisma/enums.js';
import { ratingHistory } from './rating-history.js';

const MAX_BOTS = 20;
const MAX_VERSIONS = 100;
const HISTORY_LENGTH = 200;

class CodeDto {
  @IsEnum(Language, { message: 'UNSUPPORTED_FILE' })
  language: Language;

  @Length(1, 50_000, { message: 'BOT_CODE_LENGTH' })
  code: string;
}

class NewBotDto extends CodeDto {
  @Length(2, 30, { message: 'BOT_NAME_LENGTH' })
  name: string;

  @IsEnum(Game)
  game: Game;
}

const owner = { select: { id: true, username: true } } as const;

@Controller('bots')
@UseGuards(SessionGuard)
export class BotsController {
  constructor(private readonly db: DbService) {}

  @Get()
  async list(@CurrentUser() me: Session) {
    const bots = await this.db.bot.findMany({
      where: { deleted: false, owner: { isBanned: false } },
      select: {
        id: true, name: true, game: true, elo: true, wins: true, draws: true, losses: true, owner,
        versions: { ...latestVersion, select: { number: true, language: true } },
      },
      orderBy: { id: 'asc' },
    });
    return bots.map(({ owner, versions: [{ number, language }], ...bot }) => ({
      ...bot, language, version: number, owner: owner.username, mine: owner.id === me.id,
    }));
  }

  /** Everything the bot's page shows. A deleted bot keeps its page, because old matches lead to it. */
  @Get(':id')
  async one(@Param('id', ParseIntPipe) id: number, @CurrentUser() me: Session) {
    const bot = await this.db.bot.findUnique({
      where: { id },
      select: {
        id: true, name: true, game: true, elo: true, wins: true, draws: true, losses: true, deleted: true, owner,
        versions: { select: { number: true, language: true, createdAt: true }, orderBy: { number: 'desc' } },
      },
    });
    if (!bot) throw new ApiError('BOT_NOT_FOUND');
    const name = { select: { id: true, name: true, owner: { select: { username: true } } } } as const;
    const [rated, opponents, series] = await Promise.all([
      this.db.match.findMany({
        where: { eloChange: { not: null }, OR: [{ botXId: id }, { botOId: id }] },
        select: { id: true, botXId: true, eloChange: true, finishedAt: true },
        orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
        take: HISTORY_LENGTH,
      }),
      this.opponents(id),
      this.db.series.findMany({
        where: { OR: [{ botAId: id }, { botBId: id }] },
        select: { id: true, createdAt: true, botAId: true, botA: name, botB: name },
        orderBy: { id: 'desc' },
        take: 10,
      }),
    ]);
    return {
      ...bot,
      language: bot.versions[0].language,
      version: bot.versions[0].number,
      owner: bot.owner.username,
      mine: bot.owner.id === me.id,
      history: ratingHistory(bot.elo, rated.map((m) => ({
        matchId: m.id, finishedAt: m.finishedAt!, change: m.botXId === id ? m.eloChange! : -m.eloChange!,
      }))),
      opponents,
      series: series.map(({ id: seriesId, createdAt, botAId, botA, botB }) => {
        const other = botAId === id ? botB : botA;
        return { id: seriesId, createdAt, opponent: { id: other.id, name: other.name, owner: other.owner.username } };
      }),
    };
  }

  /** The code is visible only to the owner. */
  @Get(':id/versions/:number')
  async version(
    @Param('id', ParseIntPipe) id: number,
    @Param('number', ParseIntPipe) number: number,
    @CurrentUser() me: Session,
  ) {
    const version = await this.db.botVersion.findUnique({
      where: { botId_number: { botId: id, number } },
      select: { number: true, language: true, code: true, bot: { select: { ownerId: true } } },
    });
    if (!version) throw new ApiError('VERSION_NOT_FOUND');
    if (version.bot.ownerId !== me.id) throw new ApiError('BOT_NOT_YOURS');
    return { number: version.number, language: version.language, code: version.code };
  }

  @Post()
  async create(@Body() { name, game, language, code }: NewBotDto, @CurrentUser() me: Session) {
    const count = await this.db.bot.count({ where: { ownerId: me.id, deleted: false } });
    if (count >= MAX_BOTS) throw new ApiError('TOO_MANY_BOTS');
    const { id } = await this.db.bot.create({
      data: { name, game, ownerId: me.id, versions: { create: { number: 1, language, code } } },
    });
    return { id };
  }

  /** Matches already queued and tournaments already started keep the version they began with. */
  @Post(':id/versions')
  async addVersion(
    @Param('id', ParseIntPipe) id: number,
    @Body() { language, code }: CodeDto,
    @CurrentUser() me: Session,
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Bot" WHERE id = ${id} FOR UPDATE`;
      const bot = await tx.bot.findFirst({
        where: { id, ownerId: me.id, deleted: false },
        select: { versions: latestVersion },
      });
      if (!bot) throw new ApiError('BOT_NOT_FOUND');
      const number = bot.versions[0].number + 1;
      if (number > MAX_VERSIONS) throw new ApiError('TOO_MANY_VERSIONS');
      await tx.botVersion.create({ data: { botId: id, number, language, code } });
      return { number };
    });
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() me: Session) {
    const active = await this.db.tournamentEntry.count({
      where: { botId: id, bot: { ownerId: me.id }, tournament: { status: { in: ['REGISTRATION', 'RUNNING'] } } },
    });
    if (active) throw new ApiError('BOT_IN_TOURNAMENT');
    // The row stays because played matches refer to it.
    const { count } = await this.db.bot.updateMany({
      where: { id, ownerId: me.id, deleted: false },
      data: { deleted: true },
    });
    if (!count) throw new ApiError('BOT_NOT_FOUND');
  }

  /** Results against each opponent, the most frequent first. */
  private async opponents(id: number) {
    const finished = { status: 'FINISHED' } as const;
    const [asX, asO] = await Promise.all([
      this.db.match.groupBy({
        by: ['botOId', 'winner'], where: { ...finished, botXId: id, botOId: { not: id } }, _count: true,
      }),
      this.db.match.groupBy({
        by: ['botXId', 'winner'], where: { ...finished, botOId: id, botXId: { not: id } }, _count: true,
      }),
    ]);
    const results = new Map<number, { wins: number; draws: number; losses: number }>();
    const add = (opponentId: number, winner: string | null, mark: string, count: number) => {
      const row = results.get(opponentId) ?? { wins: 0, draws: 0, losses: 0 };
      row[winner === null ? 'draws' : winner === mark ? 'wins' : 'losses'] += count;
      results.set(opponentId, row);
    };
    for (const row of asX) add(row.botOId, row.winner, 'X', row._count);
    for (const row of asO) add(row.botXId, row.winner, 'O', row._count);

    const bots = await this.db.bot.findMany({
      where: { id: { in: [...results.keys()] } },
      select: { id: true, name: true, owner: { select: { username: true } } },
    });
    const total = (bot: { id: number }) => Object.values(results.get(bot.id)!).reduce((sum, n) => sum + n, 0);
    return bots
      .sort((a, b) => total(b) - total(a) || a.id - b.id)
      .slice(0, 50)
      .map((bot) => ({ id: bot.id, name: bot.name, owner: bot.owner.username, ...results.get(bot.id)! }));
  }
}
