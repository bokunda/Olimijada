import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import type { Dictionary } from './i18n/i18n';
import { en } from './i18n/en';

export type Mark = 'X' | 'O';
export type Game = 'TIC_TAC_TOE' | 'CONNECT_FOUR' | 'REVERSI';
export type Language = 'JS' | 'PYTHON';

/** How games appear in addresses: /games/tic-tac-toe */
export const GAME_SLUGS: Record<Game, string> = {
  TIC_TAC_TOE: 'tic-tac-toe',
  CONNECT_FOUR: 'connect-four',
  REVERSI: 'reversi',
};
export const GAME_IMAGES: Record<Game, string> = {
  TIC_TAC_TOE: '/images/games/tic-tac-toe.png',
  CONNECT_FOUR: '/images/games/connect-four.jpg',
  REVERSI: '/images/games/reversi.png',
};
export const GAMES = Object.keys(GAME_SLUGS) as Game[];
export const gameFromSlug = (slug?: string): Game => GAMES.find((game) => GAME_SLUGS[game] === slug) ?? 'TIC_TAC_TOE';

export interface User {
  username: string;
  isAdmin: boolean;
}

export interface Bot {
  id: number;
  name: string;
  game: Game;
  language: Language;
  version: number;
  elo: number;
  wins: number;
  draws: number;
  losses: number;
  owner: string;
  mine: boolean;
}

export interface MatchBot {
  id: number;
  name: string;
  owner: string;
}

export type MatchStatus = 'QUEUED' | 'RUNNING' | 'FINISHED' | 'FAILED';

export interface MatchSummary {
  id: number;
  game: Game;
  status: MatchStatus;
  winner: Mark | null;
  createdAt: string;
  botX: MatchBot;
  botO: MatchBot;
  tournament: { id: number; name: string } | null;
}

/** The API returns at most this many matches at once. */
export const MATCHES_PER_PAGE = 30;

export interface MatchFilter {
  active: boolean;
  mine?: boolean;
  bot?: number;
  game?: Game;
  before?: number;
}

export interface Match extends MatchSummary {
  reason: keyof Dictionary['match']['reasons'] | null;
  reasonDetail: string | null;
  eloChange: number | null;
  seriesId: number | null;
  /** Null for code that has not been saved. */
  versionX: number | null;
  versionO: number;
  moves: { mark: Mark; cell: number; ms: number }[];
  logX: string | null;
  logO: string | null;
}

export type RankedBot = Omit<Bot, 'game' | 'language' | 'version'>;

export interface RatingPoint {
  matchId: number;
  finishedAt: string;
  elo: number;
  change: number;
}

export interface BotDetails extends Bot {
  deleted: boolean;
  versions: { number: number; language: Language; createdAt: string }[];
  history: RatingPoint[];
  opponents: (MatchBot & { wins: number; draws: number; losses: number })[];
  series: { id: number; createdAt: string; opponent: MatchBot }[];
}

export interface BotVersion {
  number: number;
  language: Language;
  code: string;
}

/** A and B are the two bots; `first` plays X. */
export interface Series {
  id: number;
  game: Game;
  botA: MatchBot;
  botB: MatchBot;
  matches: { id: number; status: MatchStatus; first: 'A' | 'B'; winner: 'A' | 'B' | null }[];
}

/** A match for code that is still being written. The result is there once it has finished. */
export interface Trial extends Pick<Match, 'game' | 'status' | 'logX' | 'logO'> {
  opponent: MatchBot & { version: number };
  winner?: Match['winner'];
  reason?: Match['reason'];
  reasonDetail?: Match['reasonDetail'];
  moves?: Match['moves'];
}

export type TournamentFormat = 'LEAGUE' | 'CUP';
export type TournamentStatus = 'REGISTRATION' | 'RUNNING' | 'FINISHED' | 'CANCELLED';

interface TournamentBase {
  id: number;
  name: string;
  game: Game;
  format: TournamentFormat;
  status: TournamentStatus;
  /** Null when an administrator starts it. */
  startsAt: string | null;
}

export interface TournamentSummary extends TournamentBase {
  createdAt: string;
  entryCount: number;
}

export interface TournamentMatch {
  id: number;
  round: number;
  pairing: number;
  status: MatchStatus;
  winner: Mark | null;
  botXId: number;
  botOId: number;
}

/** a, b and winner are seeds: null is a bye, a missing value is not known yet. */
export interface CupTie {
  round: number;
  pairing: number;
  a?: number | null;
  b?: number | null;
  scoreA: number;
  scoreB: number;
  winner?: number | null;
}

export interface Tournament extends TournamentBase {
  winnerId: number | null;
  entries: { botId: number; seed: number | null; name: string; elo: number; owner: string; mine: boolean }[];
  matches: TournamentMatch[];
  standings: { seed: number; played: number; wins: number; draws: number; losses: number; points: number }[] | null;
  rounds: CupTie[][] | null;
}

export interface Stats {
  users: number;
  bots: number;
  games: number;
  activeTournaments: TournamentBase[];
}

export interface AdminUser extends User {
  id: number;
  isBanned: boolean;
  botCount: number;
}

export interface Credentials {
  username: string;
  password: string;
  inviteCode?: string;
}

export const isActive = (match: Pick<MatchSummary, 'status'>) =>
  match.status === 'QUEUED' || match.status === 'RUNNING';

/** Errors are kept as keys and translated in the template, so they follow a language change. */
export type ErrorKey = keyof Dictionary['errors'];

export function errorKey(error: unknown): ErrorKey {
  if (!(error instanceof HttpErrorResponse)) return 'UNKNOWN';
  if (error.status === 429) return 'TOO_MANY_REQUESTS';
  const code = error.error?.code;
  if (code in en.errors) return code;
  return error.status >= 400 && error.status < 500 ? 'INVALID_REQUEST' : 'UNKNOWN';
}

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  /** undefined until the session has been checked, null when nobody is logged in. */
  readonly user = signal<User | null | undefined>(undefined);

  async checkSession(): Promise<User | null> {
    if (this.user() === undefined) {
      this.user.set(await this.wait(this.http.get<User>('/api/auth/me')).catch(() => null));
    }
    return this.user() ?? null;
  }

  async signIn(credentials: Credentials) {
    const path = credentials.inviteCode === undefined ? 'login' : 'register';
    this.user.set(await this.wait(this.http.post<User>(`/api/auth/${path}`, credentials)));
  }

  async logOut() {
    await this.wait(this.http.post('/api/auth/logout', {}));
    this.user.set(null);
  }

  async changePassword(currentPassword: string, newPassword: string) {
    this.user.set(await this.wait(this.http.post<User>('/api/auth/password', { currentPassword, newPassword })));
  }

  stats = () => this.wait(this.http.get<Stats>('/api/stats'));

  bots = () => this.wait(this.http.get<Bot[]>('/api/bots'));
  addBot = (bot: { name: string; game: Game; language: Language; code: string }) =>
    this.wait(this.http.post<{ id: number }>('/api/bots', bot));
  bot = (id: number) => this.wait(this.http.get<BotDetails>(`/api/bots/${id}`));
  version = (id: number, number: number) =>
    this.wait(this.http.get<BotVersion>(`/api/bots/${id}/versions/${number}`));
  addVersion = (id: number, { language, code }: { language: Language; code: string }) =>
    this.wait(this.http.post<{ number: number }>(`/api/bots/${id}/versions`, { language, code }));
  deleteBot = (id: number) => this.wait(this.http.delete(`/api/bots/${id}`));

  matches = ({ active, mine = false, bot, game, before }: MatchFilter) =>
    this.wait(
      this.http.get<MatchSummary[]>('/api/matches', {
        params: { active, mine, ...(game && { game }), ...(bot && { bot }), ...(before && { before }) },
      }),
    );
  match = (id: number) => this.wait(this.http.get<Match>(`/api/matches/${id}`));
  playMatch = (botX: number, botO: number) =>
    this.wait(this.http.post<{ id: number }>('/api/matches', { botX, botO }));

  series = (id: number) => this.wait(this.http.get<Series>(`/api/series/${id}`));
  startTrial = (trial: { game: Game; language: Language; code: string; opponentId: number }) =>
    this.wait(this.http.post('/api/trials', trial));
  trial = () => this.wait(this.http.get<Trial>('/api/trials'));
  example = (game: Game, language: Language) =>
    this.wait(this.http.get(`/api/examples/${game}/${language}`, { responseType: 'text' }));
  playSeries = (botA: number, botB: number) =>
    this.wait(this.http.post<{ id: number }>('/api/series', { botA, botB }));

  leaderboard = (game: Game) => this.wait(this.http.get<RankedBot[]>('/api/leaderboard', { params: { game } }));

  tournaments = () => this.wait(this.http.get<TournamentSummary[]>('/api/tournaments'));
  tournament = (id: number) => this.wait(this.http.get<Tournament>(`/api/tournaments/${id}`));
  enterTournament = (id: number, botId: number) =>
    this.wait(this.http.post(`/api/tournaments/${id}/entries`, { botId }));
  withdraw = (id: number, botId: number) => this.wait(this.http.delete(`/api/tournaments/${id}/entries/${botId}`));

  // Administrators only
  createTournament = (tournament: { name: string; game: Game; format: TournamentFormat; startsAt?: string }) =>
    this.wait(this.http.post<{ id: number }>('/api/tournaments', tournament));
  manageTournament = (id: number, action: 'start' | 'cancel' | 'retry') =>
    this.wait(this.http.post(`/api/tournaments/${id}/${action}`, {}));
  users = () => this.wait(this.http.get<AdminUser[]>('/api/admin/users'));
  setBanned = (id: number, isBanned: boolean) =>
    this.wait(this.http.post(`/api/admin/users/${id}/ban`, { isBanned }));

  resetPassword = (id: number) =>
    this.wait(this.http.post<{ password: string }>(`/api/admin/users/${id}/reset-password`, {}));

  private wait<T>(request: Observable<T>) {
    return firstValueFrom(request);
  }
}
