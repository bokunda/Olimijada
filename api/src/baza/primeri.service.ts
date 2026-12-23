import { Injectable, type OnModuleInit } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { BazaService } from './baza.service.js';

const PRIMERI = [
  { naziv: 'Nasumični', jezik: 'JS', fajl: 'primeri/nasumicni.js' },
  { naziv: 'Pažljivi', jezik: 'PYTHON', fajl: 'primeri/pazljivi.py' },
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
    for (const { naziv, jezik, fajl } of PRIMERI) {
      if (await this.baza.bot.findFirst({ where: { korisnikId, naziv } })) continue;
      await this.baza.bot.create({ data: { naziv, jezik, korisnikId, kod: await readFile(fajl, 'utf8') } });
    }
  }
}
