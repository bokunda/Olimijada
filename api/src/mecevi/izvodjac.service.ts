import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { BazaService } from '../baza/baza.service.js';
import { odigrajMec } from '../igra/mec.js';
import { DockerBot, ocistiKontejnere, proveriDocker } from '../runner/docker-bot.js';

const ISTOVREMENO = 2;

/** Red meceva je tabela Mec, pa prezivljava restart servera. */
@Injectable()
export class IzvodjacService implements OnApplicationBootstrap {
  private readonly log = new Logger('Mecevi');
  private aktivnih = 0;
  private imaNovih = false;

  constructor(private readonly baza: BazaService) {}

  async onApplicationBootstrap() {
    await proveriDocker().catch((greska) => {
      throw new Error(`Docker ne radi ili nedostaju slike za botove (vidi README). ${greska.message}`);
    });
    await ocistiKontejnere();
    await this.baza.mec.updateMany({ where: { status: 'U_TOKU' }, data: { status: 'CEKA' } });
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
      WHERE id = (SELECT id FROM "Mec" WHERE status = 'CEKA' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id`;
    return redovi[0]?.id ?? null;
  }

  private async odigraj(id: number) {
    const mec = await this.baza.mec.findUniqueOrThrow({ where: { id }, include: { botX: true, botO: true } });
    const x = new DockerBot(mec.botX.jezik, mec.botX.kod);
    const o = new DockerBot(mec.botO.jezik, mec.botO.kod);
    try {
      await Promise.all([x.pokreni(), o.pokreni()]);
      const { pobednik, razlog, potezi } = await odigrajMec({ X: x, O: o });
      await this.zavrsi(id, { status: 'ZAVRSEN', pobednik, razlog, potezi: potezi.map((p) => ({ ...p })) }, x, o);
    } catch (greska) {
      this.log.error(`Meč ${id} nije odigran`, greska);
      await this.zavrsi(id, { status: 'GRESKA', razlog: 'Greška platforme, meč se ne računa.' }, x, o);
    } finally {
      await Promise.all([x.ugasi(), o.ugasi()]).catch((greska) => this.log.error('Gašenje bota', greska));
    }
  }

  private async zavrsi(
    id: number,
    podaci: { status: 'ZAVRSEN' | 'GRESKA'; pobednik?: string | null; razlog: string; potezi?: object[] },
    x: DockerBot,
    o: DockerBot,
  ) {
    // Postgres tekst ne prima NUL znak, a bot moze da ga ispise.
    const cist = (tekst: string) => tekst.replaceAll('\0', '');
    await this.baza.mec.update({
      where: { id },
      data: {
        ...podaci,
        razlog: cist(podaci.razlog),
        dnevnikX: cist(x.dnevnik),
        dnevnikO: cist(o.dnevnik),
        zavrsen: new Date(),
      },
    });
  }
}
