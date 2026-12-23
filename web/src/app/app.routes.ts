import { inject } from '@angular/core';
import { type CanActivateFn, Router, type Routes } from '@angular/router';
import { Api } from './api';
import { Arena } from './arena';
import { MecStrana } from './mec';
import { Prijava } from './prijava';

const prijavljen: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(Api).proveriSesiju()) || router.createUrlTree(['/prijava']);
};

export const routes: Routes = [
  { path: '', component: Arena, canActivate: [prijavljen] },
  { path: 'mec/:id', component: MecStrana, canActivate: [prijavljen] },
  { path: 'prijava', component: Prijava },
  { path: '**', redirectTo: '' },
];
