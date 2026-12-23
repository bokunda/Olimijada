import { Controller, Get, ParseEnumPipe, Query, UseGuards } from '@nestjs/common';
import { PrijavljenGuard, type Sesija, Trenutni } from '../auth/prijavljen.guard.js';
import { BazaService } from '../baza/baza.service.js';
import { Igra } from '../generated/prisma/enums.js';

@Controller('rang')
@UseGuards(PrijavljenGuard)
export class RangController {
  constructor(private readonly baza: BazaService) {}

  @Get()
  async lista(@Query('igra', new ParseEnumPipe(Igra)) igra: Igra, @Trenutni() ja: Sesija) {
    const botovi = await this.baza.bot.findMany({
      where: {
        igra,
        obrisan: false,
        korisnik: { banovan: false },
        OR: [{ pobede: { gt: 0 } }, { nereseno: { gt: 0 } }, { porazi: { gt: 0 } }],
      },
      select: {
        id: true, naziv: true, elo: true, pobede: true, nereseno: true, porazi: true,
        korisnik: { select: { id: true, username: true } },
      },
      orderBy: [{ elo: 'desc' }, { pobede: 'desc' }, { id: 'asc' }],
      take: 100,
    });
    return botovi.map(({ korisnik, ...bot }) => ({ ...bot, vlasnik: korisnik.username, moj: korisnik.id === ja.id }));
  }
}
