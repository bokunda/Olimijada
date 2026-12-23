import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsEnum, Length } from 'class-validator';
import { ApiError } from '../api-error.js';
import { CurrentUser, type Session, SessionGuard } from '../auth/session.guard.js';
import { DbService } from '../db/db.service.js';
import { Game, Language } from '../generated/prisma/enums.js';

const MAX_BOTS = 20;

class NewBotDto {
  @Length(2, 30, { message: 'BOT_NAME_LENGTH' })
  name: string;

  @IsEnum(Game)
  game: Game;

  @IsEnum(Language, { message: 'UNSUPPORTED_FILE' })
  language: Language;

  @Length(1, 50_000, { message: 'BOT_CODE_LENGTH' })
  code: string;
}

@Controller('bots')
@UseGuards(SessionGuard)
export class BotsController {
  constructor(private readonly db: DbService) {}

  @Get()
  async list(@CurrentUser() me: Session) {
    const bots = await this.db.bot.findMany({
      where: { deleted: false, owner: { isBanned: false } },
      select: {
        id: true, name: true, game: true, language: true, elo: true, wins: true, draws: true, losses: true,
        owner: { select: { id: true, username: true } },
      },
      orderBy: { id: 'asc' },
    });
    return bots.map(({ owner, ...bot }) => ({ ...bot, owner: owner.username, mine: owner.id === me.id }));
  }

  @Post()
  async create(@Body() { name, game, language, code }: NewBotDto, @CurrentUser() me: Session) {
    const count = await this.db.bot.count({ where: { ownerId: me.id, deleted: false } });
    if (count >= MAX_BOTS) throw new ApiError('TOO_MANY_BOTS');
    const { id } = await this.db.bot.create({ data: { name, game, language, code, ownerId: me.id } });
    return { id };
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
}
