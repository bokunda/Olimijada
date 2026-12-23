import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { ApiError } from '../api-error.js';
import { DbService } from '../db/db.service.js';
import { MatchRunnerService } from '../matches/match-runner.service.js';
import { TournamentsService } from './tournaments.service.js';

const EVERY_MS = 5000;

/** Starts tournaments whose time has come, including those missed while the server was down. */
@Injectable()
export class TournamentClockService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('Tournaments');
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = false;

  constructor(
    private readonly db: DbService,
    private readonly tournaments: TournamentsService,
    private readonly runner: MatchRunnerService,
  ) {}

  onApplicationBootstrap() {
    void this.tick();
  }

  onApplicationShutdown() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private async tick() {
    try {
      const due = await this.db.tournament.findMany({
        where: { status: 'REGISTRATION', startsAt: { lte: new Date() } },
        select: { id: true },
      });
      for (const { id } of due) {
        await this.tournaments.start(id, { cancelIfTooFew: true }).catch((error) => {
          // An administrator may have started or cancelled it a moment earlier.
          if (!(error instanceof ApiError)) this.logger.error(`Tournament ${id} did not start`, error);
        });
        this.runner.wake();
      }
    } catch (error) {
      this.logger.error('Checking start times', error);
    }
    if (!this.stopped) this.timer = setTimeout(() => this.tick(), EVERY_MS);
  }
}
