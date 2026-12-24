import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminController } from './admin/admin.controller.js';
import { AuthController } from './auth/auth.controller.js';
import { BotsController } from './bots/bots.controller.js';
import { config } from './config.js';
import { DbService } from './db/db.service.js';
import { ExamplesService } from './db/examples.service.js';
import { ExamplesController } from './examples/examples.controller.js';
import { LeaderboardController } from './leaderboard/leaderboard.controller.js';
import { MatchRunnerService } from './matches/match-runner.service.js';
import { MatchesController } from './matches/matches.controller.js';
import { SeriesController } from './series/series.controller.js';
import { StatsController } from './stats/stats.controller.js';
import { TournamentClockService } from './tournaments/tournament-clock.service.js';
import { TournamentsController } from './tournaments/tournaments.controller.js';
import { TournamentsService } from './tournaments/tournaments.service.js';
import { TrialsController } from './trials/trials.controller.js';

@Module({
  imports: [
    JwtModule.register({ secret: config.jwtSecret, signOptions: { expiresIn: '7d' } }),
    ThrottlerModule.forRoot([{ limit: 300, ttl: 60_000 }]),
  ],
  controllers: [
    AuthController, BotsController, MatchesController, TournamentsController, LeaderboardController, StatsController,
    AdminController, ExamplesController, SeriesController, TrialsController,
  ],
  providers: [
    DbService, ExamplesService, TournamentsService, MatchRunnerService, TournamentClockService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
