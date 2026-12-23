export interface RatedMatch {
  matchId: number;
  finishedAt: Date;
  /** Points this bot gained, negative if it lost them. */
  change: number;
}

/**
 * The rating after each match, oldest first. Takes the newest matches first and counts back from the current rating,
 * so the result is right even when older matches are left out.
 */
export function ratingHistory(currentElo: number, newestFirst: RatedMatch[]) {
  let elo = currentElo;
  return newestFirst
    .map(({ matchId, finishedAt, change }) => {
      const point = { matchId, finishedAt, elo, change };
      elo -= change;
      return point;
    })
    .reverse();
}
