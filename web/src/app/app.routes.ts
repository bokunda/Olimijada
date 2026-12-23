import { inject } from '@angular/core';
import { type CanActivateFn, Router, type Routes } from '@angular/router';
import { Api } from './api';
import { FaqPage } from './pages/faq';
import { GamesPage } from './pages/games';
import { HomePage } from './pages/home';
import { LeaderboardPage } from './pages/leaderboard';
import { LoginPage } from './pages/login';
import { MatchesPage } from './pages/matches';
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

export const routes: Routes = [
  { path: '', component: HomePage },
  { path: 'login', component: LoginPage },
  { path: 'games', component: GamesPage },
  { path: 'games/:game', component: GamesPage },
  { path: 'faq', component: FaqPage },
  {
    path: '',
    canActivate: [signedIn],
    children: [
      { path: 'matches', component: MatchesPage },
      { path: 'matches/:id', component: MatchesPage },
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
