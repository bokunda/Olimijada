import { Body, Controller, Get, HttpCode, Logger, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEnum, IsInt, Length } from 'class-validator';
import { ApiError } from '../api-error.js';
import { CurrentUser, type Session, SessionGuard } from '../auth/session.guard.js';
import { DbService, latestVersion } from '../db/db.service.js';
import type { MatchResult } from '../game/match.js';
import { Game, Language } from '../generated/prisma/enums.js';
import { playBots } from '../runner/play-bots.js';

/** On top of the matches the queue plays. */
const CONCURRENCY = 2;

class TrialDto {
  @IsEnum(Game)
  game: Game;

  @IsEnum(Language, { message: 'UNSUPPORTED_FILE' })
  language: Language;

  @Length(1, 50_000, { message: 'BOT_CODE_LENGTH' })
  code: string;

  @IsInt()
  opponentId: number;
}

interface Trial extends Partial<MatchResult> {
  status: 'QUEUED' | 'RUNNING' | 'FINISHED' | 'FAILED';
  game: Game;
  opponent: { id: number; name: string; owner: string; version: number };
  logX: string | null;
  /** The opponent's log belongs to its owner. */
  logO: null;
}

/** Matches for code that is still being written. Only each user's last one is kept, and only in memory. */
@Controller('trials')
@UseGuards(SessionGuard)
export class TrialsController {
  private readonly logger = new Logger('Trials');
  private readonly trials = new Map<number, Trial>();
  private readonly waiting: (() => void)[] = [];
  private active = 0;

  constructor(private readonly db: DbService) {}

  @Get()
  latest(@CurrentUser() me: Session) {
    const trial = this.trials.get(me.id);
    if (!trial) throw new ApiError('TRIAL_NOT_FOUND');
    return trial;
  }

  @Post()
  @HttpCode(202)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async start(@Body() { game, language, code, opponentId }: TrialDto, @CurrentUser() me: Session) {
    const bot = await this.db.bot.findFirst({
      where: { id: opponentId, deleted: false, owner: { isBanned: false } },
      include: { owner: { select: { username: true } }, versions: latestVersion },
    });
    if (!bot) throw new ApiError('BOT_NOT_FOUND');
    if (bot.game !== game) throw new ApiError('DIFFERENT_GAMES');
    // No await from here to set(), so two requests at once cannot both pass.
    const previous = this.trials.get(me.id)?.status;
    if (previous === 'QUEUED' || previous === 'RUNNING') throw new ApiError('QUEUE_FULL');
    const [version] = bot.versions;
    const trial: Trial = {
      status: 'QUEUED',
      game,
      opponent: { id: bot.id, name: bot.name, owner: bot.owner.username, version: version.number },
      logX: null,
      logO: null,
    };
    this.trials.set(me.id, trial);
    void this.run(trial, { language, code }, version);
  }

  private async run(trial: Trial, mine: { language: Language; code: string }, opponent: typeof mine) {
    if (this.active >= CONCURRENCY) await new Promise<void>((resolve) => this.waiting.push(resolve));
    else this.active++;
    try {
      trial.status = 'RUNNING';
      const { result, logX } = await playBots(trial.game, mine, opponent);
      Object.assign(trial, result, { logX, status: 'FINISHED' });
    } catch (error) {
      this.logger.error('A trial was not played', error);
      trial.status = 'FAILED';
      trial.reason = 'PLATFORM_ERROR';
    } finally {
      // The place goes straight to the next one waiting, if there is any.
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }
}
