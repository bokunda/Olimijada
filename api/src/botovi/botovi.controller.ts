import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Post, UseGuards,
} from '@nestjs/common';
import { IsEnum, IsString, Length, MaxLength } from 'class-validator';
import { PrijavljenGuard, type Sesija, Trenutni } from '../auth/prijavljen.guard.js';
import { BazaService } from '../baza/baza.service.js';
import { Igra, Jezik } from '../generated/prisma/enums.js';

const MAX_BOTOVA = 20;

class NoviBotDto {
  @IsString()
  @Length(2, 30, { message: 'Naziv mora imati 2-30 znakova.' })
  naziv: string;

  @IsEnum(Igra, { message: 'Nepoznata igra.' })
  igra: Igra;

  @IsEnum(Jezik, { message: 'Podržani su samo .js i .py fajlovi.' })
  jezik: Jezik;

  @IsString()
  @Length(1, undefined, { message: 'Fajl je prazan.' })
  @MaxLength(50_000, { message: 'Bot može imati najviše 50.000 znakova.' })
  kod: string;
}

@Controller('botovi')
@UseGuards(PrijavljenGuard)
export class BotoviController {
  constructor(private readonly baza: BazaService) {}

  @Get()
  async svi(@Trenutni() ja: Sesija) {
    const botovi = await this.baza.bot.findMany({
      where: { obrisan: false, korisnik: { banovan: false } },
      select: { id: true, naziv: true, igra: true, jezik: true, elo: true, korisnik: { select: { id: true, username: true } } },
      orderBy: { id: 'asc' },
    });
    return botovi.map(({ korisnik, ...bot }) => ({ ...bot, vlasnik: korisnik.username, moj: korisnik.id === ja.id }));
  }

  @Post()
  async dodaj(@Body() dto: NoviBotDto, @Trenutni() ja: Sesija) {
    const broj = await this.baza.bot.count({ where: { korisnikId: ja.id, obrisan: false } });
    if (broj >= MAX_BOTOVA) throw new BadRequestException(`Možeš imati najviše ${MAX_BOTOVA} botova.`);
    const { id } = await this.baza.bot.create({
      data: { naziv: dto.naziv, igra: dto.igra, jezik: dto.jezik, kod: dto.kod, korisnikId: ja.id },
    });
    return { id };
  }

  @Delete(':id')
  @HttpCode(204)
  async obrisi(@Param('id', ParseIntPipe) id: number, @Trenutni() ja: Sesija) {
    const naTurniru = await this.baza.prijava.count({
      where: { botId: id, bot: { korisnikId: ja.id }, turnir: { status: { in: ['PRIJAVE', 'U_TOKU'] } } },
    });
    if (naTurniru) throw new ConflictException('Bot je prijavljen na turnir. Odjavi ga ili sačekaj kraj.');
    // Red ostaje u bazi jer ga koriste odigrani mecevi.
    const { count } = await this.baza.bot.updateMany({
      where: { id, korisnikId: ja.id, obrisan: false },
      data: { obrisan: true },
    });
    if (!count) throw new NotFoundException('Bot ne postoji.');
  }
}
