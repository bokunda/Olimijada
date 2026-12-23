import { Logger } from '@nestjs/common';
import { type GameName, GAMES } from '../game/game.js';
import { type MatchResult, playMatch } from '../game/match.js';
import { type BotLanguage, DockerBot } from './docker-bot.js';

interface BotCode {
  language: BotLanguage;
  code: string;
}

/** Postgres text cannot hold a NUL character, but a bot can print one. */
const clean = (text: string) => text.replaceAll('\0', '');

/** Plays one match between two programs, each in its own container. Throws only when the platform fails. */
export async function playBots(game: GameName, botX: BotCode, botO: BotCode) {
  const x = new DockerBot(game, botX.language, botX.code);
  const o = new DockerBot(game, botO.language, botO.code);
  try {
    await Promise.all([x.start(), o.start()]);
    const { reasonDetail, ...rest } = await playMatch(GAMES[game], { X: x, O: o });
    const result: MatchResult = { ...rest, reasonDetail: reasonDetail && clean(reasonDetail) };
    return { result, logX: clean(x.log), logO: clean(o.log) };
  } finally {
    await Promise.all([x.stop(), o.stop()]).catch((error) => new Logger('Bots').error('Stopping a bot', error));
  }
}
