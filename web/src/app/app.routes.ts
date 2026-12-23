import { inject } from '@angular/core';
import { type CanActivateFn, Router, type Routes } from '@angular/router';
import { Api } from './api';
import { Arena } from './arena';
import { MecStrana } from './mec';
import { Korisnici } from './korisnici';
import { Prijava } from './prijava';
import { Rang } from './rang';
import { TurnirStrana } from './turnir';
import { Turniri } from './turniri';

const prijavljen: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(Api).proveriSesiju()) || router.createUrlTree(['/prijava']);
};

export const routes: Routes = [
  { path: '', component: Arena, canActivate: [prijavljen] },
  { path: 'mec/:id', component: MecStrana, canActivate: [prijavljen] },
  { path: 'turniri', component: Turniri, canActivate: [prijavljen] },
  { path: 'turniri/:id', component: TurnirStrana, canActivate: [prijavljen] },
  { path: 'rang', component: Rang, canActivate: [prijavljen] },
  { path: 'korisnici', component: Korisnici, canActivate: [prijavljen] },
  { path: 'prijava', component: Prijava },
  { path: '**', redirectTo: '' },
];
