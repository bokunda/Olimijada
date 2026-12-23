import type { EndReason } from '../generated/prisma/enums.js';
import { type Board, emptyBoard, type GameRules, type Mark, nextMark, outcome, play } from './game.js';

export interface Player {
  /** Returns a move. Throws BotError when the bot does not answer properly. */
  move(board: Board, you: Mark): Promise<number>;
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
  let board = emptyBoard(game);
  const moves: PlayedMove[] = [];

  while (outcome(game, board) === null) {
    const mark = nextMark(board);
    const startedAt = performance.now();
    try {
      const move = await players[mark].move(board, mark);
      const played = play(game, board, move);
      if (!played) throw new BotError('ILLEGAL_MOVE', String(move));
      board = played.board;
      moves.push({ mark, cell: played.cell, ms: Math.round(performance.now() - startedAt) });
    } catch (error) {
      if (!(error instanceof BotError)) throw error;
      return { winner: mark === 'X' ? 'O' : 'X', reason: error.reason, reasonDetail: error.detail, moves };
    }
  }

  const end = outcome(game, board);
  return end === 'DRAW'
    ? { winner: null, reason: 'DRAW', reasonDetail: null, moves }
    : { winner: end, reason: 'LINE', reasonDetail: null, moves };
}
