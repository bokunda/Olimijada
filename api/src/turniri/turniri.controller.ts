import {
  BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException,
  Param, ParseIntPipe, Post, UseGuards,
} from '@nestjs/common';
import { IsEnum, IsInt, IsString, Length } from 'class-validator';
import { AdminGuard, PrijavljenGuard, type Sesija, Trenutni } from '../auth/prijavljen.guard.js';
import { BazaService } from '../baza/baza.service.js';
import { Igra, TipTurnira } from '../generated/prisma/enums.js';
import { IzvodjacService } from '../mecevi/izvodjac.service.js';
import { kup, tabela } from './raspored.js';
import { dvoboji, TurniriService } from './turniri.service.js';

const MAX_PRIJAVA = 16;

class NoviTurnirDto {
  @IsString()
  @Length(3, 60, { message: 'Naziv mora imati 3-60 znakova.' })
  naziv: string;

  @IsEnum(Igra, { message: 'Nepoznata igra.' })
  igra: Igra;

  @IsEnum(TipTurnira, { message: 'Izaberi ligu ili kup.' })
  tip: TipTurnira;
}

class PrijavaDto {
  @IsInt()
  botId: number;
}

@Controller('turniri')
@UseGuards(PrijavljenGuard)
export class TurniriController {
  constructor(
    private readonly baza: BazaService,
    private readonly turniri: TurniriService,
    private readonly izvodjac: IzvodjacService,
  ) {}

  @Get()
  async svi() {
    const turniri = await this.baza.turnir.findMany({
      include: { _count: { select: { prijave: true } } },
      orderBy: { id: 'desc' },
      take: 50,
    });
    return turniri.map(({ id, naziv, igra, tip, status, _count }) => ({
      id, naziv, igra, tip, status, prijava: _count.prijave,
    }));
  }

  @Get(':id')
  async jedan(@Param('id', ParseIntPipe) id: number, @Trenutni() ja: Sesija) {
    const turnir = await this.baza.turnir.findUnique({
      where: { id },
      include: {
        prijave: {
          include: { bot: { select: { naziv: true, elo: true, korisnikId: true, korisnik: { select: { username: true } } } } },
          orderBy: [{ nosilac: 'asc' }, { bot: { elo: 'desc' } }, { botId: 'asc' }],
        },
        mecevi: {
          select: { id: true, kolo: true, par: true, status: true, pobednik: true, botXId: true, botOId: true },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!turnir) throw new NotFoundException('Turnir ne postoji.');
    const { naziv, igra, tip, status, pobednikId, prijave, mecevi } = turnir;
    const poceo = prijave.length > 0 && prijave.every((p) => p.nosilac !== null);
    return {
      id, naziv, igra, tip, status, pobednikId, mecevi,
      ucesnici: prijave.map(({ botId, nosilac, bot }) => ({
        botId, nosilac, naziv: bot.naziv, elo: bot.elo, vlasnik: bot.korisnik.username, moj: bot.korisnikId === ja.id,
      })),
      tabela: poceo && tip === 'LIGA' ? tabela(prijave.length, dvoboji(turnir)) : null,
      kola: poceo && tip === 'KUP' ? kup(prijave.length, dvoboji(turnir)) : null,
    };
  }

  @Post(':id/prijave')
  @HttpCode(204)
  async prijavi(@Param('id', ParseIntPipe) id: number, @Body() { botId }: PrijavaDto, @Trenutni() ja: Sesija) {
    await this.turniri.zakljucan(id, async (tx) => {
      const turnir = await tx.turnir.findUnique({ where: { id }, include: { prijave: { include: { bot: true } } } });
      if (!turnir) throw new NotFoundException('Turnir ne postoji.');
      if (turnir.status !== 'PRIJAVE') throw new ConflictException('Prijave su završene.');
      const bot = await tx.bot.findFirst({
        where: { id: botId, obrisan: false, korisnik: { banovan: false } },
        include: { korisnik: true },
      });
      if (!bot) throw new NotFoundException('Bot ne postoji.');
      // Admin moze da dopuni turnir ugradjenim botovima (nalog bez lozinke).
      const ugradjen = bot.korisnik.lozinkaHash === null;
      if (bot.korisnikId !== ja.id && !(ja.admin && ugradjen)) throw new ForbiddenException('Bot nije tvoj.');
      if (bot.igra !== turnir.igra) throw new BadRequestException('Bot ne igra ovu igru.');
      if (turnir.prijave.some((p) => p.botId === botId || (!ugradjen && p.bot.korisnikId === bot.korisnikId))) {
        throw new ConflictException('Već imaš prijavljenog bota.');
      }
      if (turnir.prijave.length >= MAX_PRIJAVA) throw new ConflictException('Turnir je popunjen.');
      await tx.prijava.create({ data: { turnirId: id, botId } });
    });
  }

  @Delete(':id/prijave/:botId')
  @HttpCode(204)
  async odjavi(
    @Param('id', ParseIntPipe) id: number,
    @Param('botId', ParseIntPipe) botId: number,
    @Trenutni() ja: Sesija,
  ) {
    await this.turniri.zakljucan(id, async (tx) => {
      const { count } = await tx.prijava.deleteMany({
        where: { turnirId: id, botId, turnir: { status: 'PRIJAVE' }, ...(ja.admin ? {} : { bot: { korisnikId: ja.id } }) },
      });
      if (!count) throw new NotFoundException('Prijava ne postoji ili je turnir već počeo.');
    });
  }

  @Post()
  @UseGuards(AdminGuard)
  async napravi(@Body() { naziv, igra, tip }: NoviTurnirDto) {
    const { id } = await this.baza.turnir.create({ data: { naziv, igra, tip } });
    return { id };
  }

  @Post(':id/pokreni')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  async pokreni(@Param('id', ParseIntPipe) id: number) {
    await this.turniri.zakljucan(id, async (tx) => {
      const { count } = await tx.turnir.updateMany({ where: { id, status: 'PRIJAVE' }, data: { status: 'U_TOKU' } });
      if (!count) throw new ConflictException('Turnir ne postoji ili je već počeo.');
      await tx.prijava.deleteMany({ where: { turnirId: id, bot: { korisnik: { banovan: true } } } });
      const prijave = await tx.prijava.findMany({
        where: { turnirId: id },
        orderBy: [{ bot: { elo: 'desc' } }, { botId: 'asc' }],
      });
      if (prijave.length < 2) throw new BadRequestException('Potrebna su bar dva bota.');
      for (const [i, { botId }] of prijave.entries()) {
        await tx.prijava.update({ where: { turnirId_botId: { turnirId: id, botId } }, data: { nosilac: i + 1 } });
      }
    });
    await this.turniri.napreduj(id);
    this.izvodjac.pokreniSledece();
  }

  @Post(':id/otkazi')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  async otkazi(@Param('id', ParseIntPipe) id: number) {
    await this.turniri.zakljucan(id, async (tx) => {
      const { count } = await tx.turnir.updateMany({
        where: { id, status: { in: ['PRIJAVE', 'U_TOKU'] } },
        data: { status: 'OTKAZAN' },
      });
      if (!count) throw new ConflictException('Turnir ne postoji ili je završen.');
      await tx.mec.deleteMany({ where: { turnirId: id, status: 'CEKA' } });
    });
  }

  /** Vraca u red meceve koji nisu odigrani zbog kvara platforme. */
  @Post(':id/ponovi')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  async ponovi(@Param('id', ParseIntPipe) id: number) {
    const { count } = await this.baza.mec.updateMany({
      where: { turnirId: id, status: 'GRESKA', turnir: { status: 'U_TOKU' } },
      data: { status: 'CEKA', pokusaja: 0, razlog: null },
    });
    if (!count) throw new ConflictException('Nema mečeva za ponavljanje.');
    this.izvodjac.pokreniSledece();
  }
}
