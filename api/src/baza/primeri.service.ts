import { Injectable, type OnModuleInit } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { BazaService } from './baza.service.js';

const PRIMERI = [
  { igra: 'XOX', naziv: 'Nasumični', jezik: 'JS', fajl: 'primeri/nasumicni.js' },
  { igra: 'XOX', naziv: 'Pažljivi', jezik: 'PYTHON', fajl: 'primeri/pazljivi.py' },
  { igra: 'CETIRI_U_NIZU', naziv: 'Nasumični', jezik: 'JS', fajl: 'primeri/cetiri_nasumicni.js' },
  { igra: 'CETIRI_U_NIZU', naziv: 'Pažljivi', jezik: 'PYTHON', fajl: 'primeri/cetiri_pazljivi.py' },
] as const;

/** Dodaje ugradjene protivnike. Nalog "olimijada" nema lozinku, pa prijava nije moguca. */
@Injectable()
export class PrimeriService implements OnModuleInit {
  constructor(private readonly baza: BazaService) {}

  async onModuleInit() {
    const { id: korisnikId } = await this.baza.korisnik.upsert({
      where: { username: 'olimijada' },
      create: { username: 'olimijada' },
      update: {},
    });
    for (const { igra, naziv, jezik, fajl } of PRIMERI) {
      if (await this.baza.bot.findFirst({ where: { korisnikId, igra, naziv } })) continue;
      await this.baza.bot.create({ data: { igra, naziv, jezik, korisnikId, kod: await readFile(fajl, 'utf8') } });
    }
  }
}
