import {
  type CanActivate, createParamDecorator, type ExecutionContext, ForbiddenException, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { BazaService } from '../baza/baza.service.js';

export const KOLACIC = 'olimijada';

export interface Sesija {
  id: number;
  username: string;
  admin: boolean;
}

type ZahtevSaSesijom = Request & { sesija?: Sesija };

/** Token nosi samo id. Prava i blokada se citaju iz baze, pa vaze odmah. */
@Injectable()
export class PrijavljenGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly baza: BazaService,
  ) {}

  async canActivate(kontekst: ExecutionContext): Promise<boolean> {
    const zahtev = kontekst.switchToHttp().getRequest<ZahtevSaSesijom>();
    const token = zahtev.headers.cookie
      ?.split('; ')
      .find((deo) => deo.startsWith(`${KOLACIC}=`))
      ?.slice(KOLACIC.length + 1);
    const sadrzaj = await this.jwt.verifyAsync<{ id: number }>(token ?? '').catch(() => null);
    const korisnik =
      sadrzaj &&
      (await this.baza.korisnik.findUnique({
        where: { id: sadrzaj.id, banovan: false },
        select: { id: true, username: true, admin: true },
      }));
    if (!korisnik) throw new UnauthorizedException('Prijavi se.');
    zahtev.sesija = korisnik;
    return true;
  }
}

/** Koristi se posle PrijavljenGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(kontekst: ExecutionContext): boolean {
    if (kontekst.switchToHttp().getRequest<ZahtevSaSesijom>().sesija?.admin) return true;
    throw new ForbiddenException('Samo za administratore.');
  }
}

export const Trenutni = createParamDecorator(
  (_: unknown, kontekst: ExecutionContext) => kontekst.switchToHttp().getRequest<ZahtevSaSesijom>().sesija!,
);
