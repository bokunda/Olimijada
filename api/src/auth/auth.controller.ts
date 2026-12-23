import {
  Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, Post, Res, UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { IsString, Length, Matches } from 'class-validator';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Response } from 'express';
import { BazaService } from '../baza/baza.service.js';
import { podesavanja } from '../podesavanja.js';
import { hesiraj, proveri } from './lozinka.js';
import { KOLACIC, PrijavljenGuard, type Sesija, Trenutni } from './prijavljen.guard.js';

class PrijavaDto {
  @Matches(/^[a-z0-9_]{3,20}$/, { message: 'Korisničko ime: 3-20 malih slova, cifara ili _.' })
  username: string;

  @IsString()
  @Length(10, 100, { message: 'Lozinka mora imati bar 10 znakova.' })
  lozinka: string;
}

class RegistracijaDto extends PrijavaDto {
  @IsString()
  @Length(1, 200, { message: 'Unesi pozivnicu.' })
  pozivnica: string;
}

const TRAJANJE_MS = 7 * 24 * 60 * 60 * 1000;
const hes = (tekst: string) => createHash('sha256').update(tekst).digest();
// Poredi se i kad korisnik ne postoji, da vreme odgovora ne bi odavalo korisnicka imena.
const lazniHes = hesiraj('nepostojeci korisnik');

@Controller('auth')
export class AuthController {
  constructor(
    private readonly baza: BazaService,
    private readonly jwt: JwtService,
  ) {}

  @Post('registracija')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async registracija(@Body() dto: RegistracijaDto, @Res({ passthrough: true }) odgovor: Response) {
    if (!timingSafeEqual(hes(dto.pozivnica), hes(podesavanja.pozivnica))) {
      throw new ForbiddenException('Pozivnica nije ispravna.');
    }
    const lozinkaHash = await hesiraj(dto.lozinka);
    const korisnik = await this.baza.korisnik
      .create({ data: { username: dto.username, lozinkaHash } })
      .catch((greska) => {
        if (greska.code === 'P2002') throw new ConflictException('Korisničko ime je zauzeto.');
        throw greska;
      });
    return this.zapocniSesiju(korisnik, odgovor);
  }

  @Post('prijava')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async prijava(@Body() dto: PrijavaDto, @Res({ passthrough: true }) odgovor: Response) {
    const korisnik = await this.baza.korisnik.findUnique({ where: { username: dto.username } });
    const ispravna = await proveri(dto.lozinka, korisnik?.lozinkaHash ?? (await lazniHes));
    if (!korisnik?.lozinkaHash || !ispravna) {
      throw new UnauthorizedException('Pogrešno korisničko ime ili lozinka.');
    }
    if (korisnik.banovan) throw new ForbiddenException('Nalog je blokiran.');
    return this.zapocniSesiju(korisnik, odgovor);
  }

  @Post('odjava')
  @HttpCode(204)
  odjava(@Res({ passthrough: true }) odgovor: Response) {
    odgovor.clearCookie(KOLACIC);
  }

  @Get('ja')
  @UseGuards(PrijavljenGuard)
  ja(@Trenutni() sesija: Sesija) {
    return { username: sesija.username, admin: sesija.admin };
  }

  private async zapocniSesiju({ id, username, admin }: Sesija, odgovor: Response) {
    odgovor.cookie(KOLACIC, await this.jwt.signAsync({ id }), {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: TRAJANJE_MS,
    });
    return { username, admin };
  }
}
