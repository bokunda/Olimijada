import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { BazaService } from '../baza/baza.service.js';
import { IGRE, type Znak } from '../igra/igra.js';
import { odigrajMec, type Rezultat } from '../igra/mec.js';
import { DockerBot, ocistiKontejnere, proveriDocker } from '../runner/docker-bot.js';
import { promenaElo } from '../turniri/elo.js';
import { TurniriService } from '../turniri/turniri.service.js';

const ISTOVREMENO = 2;
const MAX_POKUSAJA = 3;

/** Red meceva je tabela Mec, pa prezivljava restart servera. */
@Injectable()
export class IzvodjacService implements OnApplicationBootstrap {
  private readonly log = new Logger('Mecevi');
  private aktivnih = 0;
  private imaNovih = false;

  constructor(
    private readonly baza: BazaService,
    private readonly turniri: TurniriService,
  ) {}

  async onApplicationBootstrap() {
    await proveriDocker().catch((greska) => {
      throw new Error(`Docker ne radi ili nedostaju slike za botove (vidi README). ${greska.message}`);
    });
    await ocistiKontejnere();
    await this.baza.mec.updateMany({ where: { status: 'U_TOKU' }, data: { status: 'CEKA' } });
    await this.turniri.nastaviSve();
    this.pokreniSledece();
  }

  pokreniSledece() {
    this.imaNovih = true;
    while (this.aktivnih < ISTOVREMENO) {
      this.aktivnih++;
      void this.radi().finally(() => this.aktivnih--);
    }
  }

  private async radi() {
    try {
      // Zastavica hvata mec dodat bas dok radnik zakljucuje da je red prazan.
      while (this.imaNovih) {
        this.imaNovih = false;
        for (let id = await this.preuzmi(); id !== null; id = await this.preuzmi()) {
          this.imaNovih = true;
          await this.odigraj(id);
        }
      }
    } catch (greska) {
      this.log.error('Red mečeva je stao', greska);
    }
  }

  private async preuzmi(): Promise<number | null> {
    const redovi = await this.baza.$queryRaw<{ id: number }[]>`
      UPDATE "Mec" SET status = 'U_TOKU'
      WHERE id = (
        SELECT id FROM "Mec" WHERE status = 'CEKA'
        -- Pojedinacni mecevi imaju prednost, da ih veliki turnir ne bi zadrzao.
        ORDER BY "turnirId" IS NOT NULL, id
        LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id`;
    return redovi[0]?.id ?? null;
  }

  private async odigraj(id: number) {
    const mec = await this.baza.mec.findUniqueOrThrow({ where: { id }, include: { botX: true, botO: true } });
    const x = new DockerBot(mec.igra, mec.botX.jezik, mec.botX.kod);
    const o = new DockerBot(mec.igra, mec.botO.jezik, mec.botO.kod);
    try {
      await Promise.all([x.pokreni(), o.pokreni()]);
      const rezultat = await odigrajMec(IGRE[mec.igra], { X: x, O: o });
      await this.zabelezi(id, rezultat, x.dnevnik, o.dnevnik);
    } catch (greska) {
      this.log.error(`Meč ${id} nije odigran`, greska);
      const konacno = mec.pokusaja + 1 >= MAX_POKUSAJA;
      await this.baza.mec.update({
        where: { id },
        data: {
          pokusaja: { increment: 1 },
          status: konacno ? 'GRESKA' : 'CEKA',
          razlog: konacno ? 'Greška platforme, meč se ne računa.' : null,
        },
      });
      return;
    } finally {
      await Promise.all([x.ugasi(), o.ugasi()]).catch((greska) => this.log.error('Gašenje bota', greska));
    }
    if (mec.turnirId) {
      await this.turniri.napreduj(mec.turnirId);
      this.pokreniSledece();
    }
  }

  /** Upisuje rezultat i ELO zajedno, da rejting ne bi mogao da se racuna dvaput. */
  private async zabelezi(id: number, { pobednik, razlog, potezi }: Rezultat, dnevnikX: string, dnevnikO: string) {
    // Postgres tekst ne prima NUL znak, a bot moze da ga ispise.
    const cist = (tekst: string) => tekst.replaceAll('\0', '');
    await this.baza.$transaction(async (tx) => {
      const { botXId, botOId } = await tx.mec.findUniqueOrThrow({ where: { id } });
      // Isti redosled zakljucavanja za sve meceve sprecava medjusobno blokiranje.
      await tx.$queryRaw`SELECT id FROM "Bot" WHERE id IN (${botXId}, ${botOId}) ORDER BY id FOR UPDATE`;
      const botX = await tx.bot.findUniqueOrThrow({ where: { id: botXId } });
      const botO = await tx.bot.findUniqueOrThrow({ where: { id: botOId } });

      let eloPromena: number | null = null;
      if (botX.korisnikId !== botO.korisnikId) {
        eloPromena = promenaElo(botX.elo, botO.elo, pobednik === 'X' ? 1 : pobednik === 'O' ? 0 : 0.5);
        const ucinak = (znak: Znak) =>
          pobednik === null ? 'nereseno' : pobednik === znak ? 'pobede' : 'porazi';
        await tx.bot.update({
          where: { id: botXId },
          data: { elo: { increment: eloPromena }, [ucinak('X')]: { increment: 1 } },
        });
        await tx.bot.update({
          where: { id: botOId },
          data: { elo: { decrement: eloPromena }, [ucinak('O')]: { increment: 1 } },
        });
      }
      await tx.mec.update({
        where: { id },
        data: {
          status: 'ZAVRSEN',
          pobednik,
          razlog: cist(razlog),
          potezi: potezi.map((p) => ({ ...p })),
          eloPromena,
          dnevnikX: cist(dnevnikX),
          dnevnikO: cist(dnevnikO),
          zavrsen: new Date(),
        },
      });
    });
  }
}
