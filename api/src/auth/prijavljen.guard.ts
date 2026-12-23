import {
  type CanActivate, createParamDecorator, type ExecutionContext, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

export const KOLACIC = 'olimijada';

export interface Sesija {
  id: number;
  username: string;
}

type ZahtevSaSesijom = Request & { sesija?: Sesija };

@Injectable()
export class PrijavljenGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(kontekst: ExecutionContext): Promise<boolean> {
    const zahtev = kontekst.switchToHttp().getRequest<ZahtevSaSesijom>();
    const token = zahtev.headers.cookie
      ?.split('; ')
      .find((deo) => deo.startsWith(`${KOLACIC}=`))
      ?.slice(KOLACIC.length + 1);
    try {
      zahtev.sesija = await this.jwt.verifyAsync<Sesija>(token ?? '');
      return true;
    } catch {
      throw new UnauthorizedException('Prijavi se.');
    }
  }
}

export const Trenutni = createParamDecorator(
  (_: unknown, kontekst: ExecutionContext) => kontekst.switchToHttp().getRequest<ZahtevSaSesijom>().sesija!,
);
