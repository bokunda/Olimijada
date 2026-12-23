import { Controller, Get, ParseEnumPipe, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, type Session, SessionGuard } from '../auth/session.guard.js';
import { DbService } from '../db/db.service.js';
import { Game } from '../generated/prisma/enums.js';

@Controller('leaderboard')
@UseGuards(SessionGuard)
export class LeaderboardController {
  constructor(private readonly db: DbService) {}

  @Get()
  async list(@Query('game', new ParseEnumPipe(Game)) game: Game, @CurrentUser() me: Session) {
    const bots = await this.db.bot.findMany({
      where: {
        game,
        deleted: false,
        owner: { isBanned: false },
        OR: [{ wins: { gt: 0 } }, { draws: { gt: 0 } }, { losses: { gt: 0 } }],
      },
      select: {
        id: true, name: true, elo: true, wins: true, draws: true, losses: true,
        owner: { select: { id: true, username: true } },
      },
      orderBy: [{ elo: 'desc' }, { wins: 'desc' }, { id: 'asc' }],
      take: 100,
    });
    return bots.map(({ owner, ...bot }) => ({ ...bot, owner: owner.username, mine: owner.id === me.id }));
  }
}
