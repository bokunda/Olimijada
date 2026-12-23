import { inject } from '@angular/core';
import { type CanActivateFn, Router, type Routes, type UrlMatcher } from '@angular/router';
import { Api } from './api';
import { AccountPage } from './pages/account';
import { BotPage } from './pages/bot';
import { FaqPage } from './pages/faq';
import { GamesPage } from './pages/games';
import { HomePage } from './pages/home';
import { LeaderboardPage } from './pages/leaderboard';
import { LoginPage } from './pages/login';
import { MatchesPage } from './pages/matches';
import { SeriesPage } from './pages/series';
import { TournamentPage } from './pages/tournament';
import { TournamentsPage } from './pages/tournaments';

const signedIn: CanActivateFn = async (_, state) => {
  const router = inject(Router);
  return !!(await inject(Api).checkSession()) || router.createUrlTree(['/login'], { queryParams: { returnTo: state.url } });
};

const admin: CanActivateFn = async (_, state) => {
  const router = inject(Router);
  const user = await inject(Api).checkSession();
  if (!user) return router.createUrlTree(['/login'], { queryParams: { returnTo: state.url } });
  return user.isAdmin || router.createUrlTree(['/']);
};

/** Both the list and one match, so that the list stays as it is when another match is chosen. */
const matches: UrlMatcher = (segments) => {
  if (segments[0]?.path !== 'matches' || segments.length > 2) return null;
  return segments[1] ? { consumed: segments, posParams: { id: segments[1] } } : { consumed: segments };
};

/** Lets the home page know at once whether to greet a guest or a user. */
const sessionChecked: CanActivateFn = async () => {
  await inject(Api).checkSession();
  return true;
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: HomePage, canActivate: [sessionChecked] },
  { path: 'login', component: LoginPage },
  { path: 'games', component: GamesPage },
  { path: 'games/:game', component: GamesPage },
  { path: 'faq', component: FaqPage },
  {
    path: '',
    canActivate: [signedIn],
    children: [
      { matcher: matches, component: MatchesPage },
      { path: 'account', component: AccountPage },
      { path: 'games/:game/new', loadComponent: async () => (await import('./pages/editor')).EditorPage },
      { path: 'bots/:id/edit', loadComponent: async () => (await import('./pages/editor')).EditorPage },
      { path: 'bots/:id', component: BotPage },
      { path: 'series/:id', component: SeriesPage },
      { path: 'tournaments', component: TournamentsPage },
      { path: 'tournaments/:id', component: TournamentPage },
      { path: 'leaderboard', component: LeaderboardPage },
      { path: 'leaderboard/:game', component: LeaderboardPage },
    ],
  },
  {
    path: 'admin',
    canActivate: [admin],
    children: [
      { path: '', loadComponent: async () => (await import('./admin/dashboard')).AdminDashboardPage },
      { path: 'tournaments', loadComponent: async () => (await import('./admin/tournaments')).AdminTournamentsPage },
      { path: 'tournaments/:id', component: TournamentPage, data: { manage: true } },
      { path: 'users', loadComponent: async () => (await import('./admin/users')).AdminUsersPage },
    ],
  },
  { path: '**', redirectTo: '' },
];
