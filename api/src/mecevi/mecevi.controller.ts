import {
  BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseEnumPipe, ParseIntPipe, Post, Query, UseGuards,
} from '@nestjs/common';
import { IsInt } from 'class-validator';
import { PrijavljenGuard, type Sesija, Trenutni } from '../auth/prijavljen.guard.js';
import { BazaService } from '../baza/baza.service.js';
import { Igra } from '../generated/prisma/enums.js';
import { IzvodjacService } from './izvodjac.service.js';

const MAX_U_REDU = 5;

class NoviMecDto {
  @IsInt()
  botX: number;

  @IsInt()
  botO: number;
}

const bot = { select: { id: true, naziv: true, korisnikId: true, korisnik: { select: { username: true } } } } as const;

const zaPrikaz = (b: { id: number; naziv: string; korisnik: { username: string } }) => ({
  id: b.id,
  naziv: b.naziv,
  vlasnik: b.korisnik.username,
});

@Controller('mecevi')
@UseGuards(PrijavljenGuard)
export class MeceviController {
  constructor(
    private readonly baza: BazaService,
    private readonly izvodjac: IzvodjacService,
  ) {}

  @Get()
  async poslednji(@Query('igra', new ParseEnumPipe(Igra)) igra: Igra) {
    const mecevi = await this.baza.mec.findMany({
      where: { igra },
      select: { id: true, status: true, pobednik: true, razlog: true, kreiran: true, botX: bot, botO: bot },
      orderBy: { id: 'desc' },
      take: 30,
    });
    return mecevi.map((m) => ({ ...m, botX: zaPrikaz(m.botX), botO: zaPrikaz(m.botO) }));
  }

  @Get(':id')
  async jedan(@Param('id', ParseIntPipe) id: number, @Trenutni() ja: Sesija) {
    const mec = await this.baza.mec.findUnique({ where: { id }, include: { botX: bot, botO: bot, turnir: { select: { id: true, naziv: true } } } });
    if (!mec) throw new NotFoundException('Meč ne postoji.');
    const { id: _, status, pobednik, razlog, potezi, kreiran } = mec;
    return {
      id, igra: mec.igra, turnir: mec.turnir, eloPromena: mec.eloPromena, status, pobednik, razlog, potezi, kreiran,
      botX: zaPrikaz(mec.botX),
      botO: zaPrikaz(mec.botO),
      // Dnevnik vidi samo vlasnik bota.
      dnevnikX: mec.botX.korisnikId === ja.id ? mec.dnevnikX : null,
      dnevnikO: mec.botO.korisnikId === ja.id ? mec.dnevnikO : null,
    };
  }

  @Post()
  async zakazi(@Body() dto: NoviMecDto, @Trenutni() ja: Sesija) {
    const botovi = await this.baza.bot.findMany({
      where: { id: { in: [dto.botX, dto.botO] }, obrisan: false, korisnik: { banovan: false } },
    });
    if (botovi.length !== new Set([dto.botX, dto.botO]).size) throw new NotFoundException('Bot ne postoji.');
    if (!botovi.some((b) => b.korisnikId === ja.id)) {
      throw new ForbiddenException('Bar jedan bot u meču mora biti tvoj.');
    }
    if (new Set(botovi.map((b) => b.igra)).size > 1) throw new BadRequestException('Botovi ne igraju istu igru.');
    const uRedu = await this.baza.mec.count({
      where: { pokrenuoId: ja.id, turnirId: null, status: { in: ['CEKA', 'U_TOKU'] } },
    });
    if (uRedu >= MAX_U_REDU) throw new BadRequestException('Sačekaj da se završe prethodni mečevi.');

    const { id } = await this.baza.mec.create({
      data: { igra: botovi[0].igra, botXId: dto.botX, botOId: dto.botO, pokrenuoId: ja.id },
    });
    this.izvodjac.pokreniSledece();
    return { id };
  }
}
