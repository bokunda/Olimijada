import { Controller, Get } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { GAMES } from '../game/game.js';

/** Public numbers for the home page. */
@Controller('stats')
export class StatsController {
  constructor(private readonly db: DbService) {}

  @Get()
  async stats() {
    const [users, bots, activeTournaments] = await Promise.all([
      this.db.user.count({ where: { passwordHash: { not: null }, isBanned: false } }),
      this.db.bot.count({ where: { deleted: false, owner: { isBanned: false } } }),
      this.db.tournament.findMany({
        where: { status: { in: ['REGISTRATION', 'RUNNING'] } },
        select: { id: true, name: true, game: true, format: true, status: true, startsAt: true },
        orderBy: { id: 'desc' },
        take: 2,
      }),
    ]);
    return { users, bots, games: Object.keys(GAMES).length, activeTournaments };
  }
}
