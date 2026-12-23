import { Body, Controller, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { AdminGuard, PrijavljenGuard } from '../auth/prijavljen.guard.js';
import { BazaService } from '../baza/baza.service.js';

class BlokadaDto {
  @IsBoolean()
  banovan: boolean;
}

/** Ugradjeni nalog nema lozinku i ne prikazuje se. */
const pravi = { lozinkaHash: { not: null } } as const;

@Controller('admin')
@UseGuards(PrijavljenGuard, AdminGuard)
export class AdminController {
  constructor(private readonly baza: BazaService) {}

  @Get('korisnici')
  async korisnici() {
    const korisnici = await this.baza.korisnik.findMany({
      where: pravi,
      select: {
        id: true, username: true, admin: true, banovan: true, kreiran: true,
        _count: { select: { botovi: { where: { obrisan: false } } } },
      },
      orderBy: { username: 'asc' },
    });
    return korisnici.map(({ _count, ...k }) => ({ ...k, botova: _count.botovi }));
  }

  @Post('korisnici/:id/blokada')
  @HttpCode(204)
  async blokada(@Param('id', ParseIntPipe) id: number, @Body() { banovan }: BlokadaDto) {
    const { count } = await this.baza.korisnik.updateMany({ where: { id, admin: false, ...pravi }, data: { banovan } });
    if (!count) throw new NotFoundException('Korisnik ne postoji ili je administrator.');
  }
}
