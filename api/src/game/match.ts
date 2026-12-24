import type { EndReason } from '../generated/prisma/enums.js';
import { type Board, type GameRules, type Mark, other, type Position, play, start } from './game.js';

export interface Player {
  /** Returns one of the legal moves. Throws BotError when the bot does not answer properly. */
  move(board: Board, you: Mark, moves: number[]): Promise<number>;
}

/** The bot's own fault: it loses the match. Any other error is a platform failure. */
export class BotError extends Error {
  constructor(
    readonly reason: EndReason,
    readonly detail: string | null = null,
  ) {
    super(reason);
  }
}

export interface PlayedMove {
  mark: Mark;
  cell: number;
  ms: number;
}

export interface MatchResult {
  winner: Mark | null;
  reason: EndReason;
  reasonDetail: string | null;
  moves: PlayedMove[];
}

export async function playMatch(game: GameRules, players: Record<Mark, Player>): Promise<MatchResult> {
  let position: Position = start(game);
  const moves: PlayedMove[] = [];

  while (position.turn !== null) {
    const mark = position.turn;
    const startedAt = performance.now();
    try {
      const move = await players[mark].move(position.board, mark, game.moves(position.board, mark));
      const played = play(game, position, move);
      if (!played) throw new BotError('ILLEGAL_MOVE', String(move));
      position = played;
      moves.push({ mark, cell: played.cell, ms: Math.round(performance.now() - startedAt) });
    } catch (error) {
      if (!(error instanceof BotError)) throw error;
      return { winner: other(mark), reason: error.reason, reasonDetail: error.detail, moves };
    }
  }

  const end = game.outcome(position.board);
  return end === 'DRAW'
    ? { winner: null, reason: 'DRAW', reasonDetail: null, moves }
    : { winner: end, reason: game.reason, reasonDetail: null, moves };
}
