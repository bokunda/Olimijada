import { Injectable } from '@nestjs/common';
import { BazaService } from '../baza/baza.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { Znak } from '../igra/igra.js';
import { type Dvoboj, dvobojiPara, kup, liga, type OdigranDvoboj, tabela } from './raspored.js';

type Transakcija = Prisma.TransactionClient;

const zaRaspored = {
  prijave: { orderBy: { nosilac: 'asc' } },
  mecevi: { select: { kolo: true, par: true, status: true, pobednik: true, botXId: true, botOId: true } },
} as const satisfies Prisma.TurnirInclude;

type TurnirSaMecevima = Prisma.TurnirGetPayload<{ include: typeof zaRaspored }>;

/** Prevodi meceve iz baze (id bota) u raspored (redni broj nosioca). */
export function dvoboji(turnir: Pick<TurnirSaMecevima, 'prijave' | 'mecevi'>): OdigranDvoboj[] {
  const nosilac = new Map(turnir.prijave.map((p) => [p.botId, p.nosilac!]));
  return turnir.mecevi.map((m) => ({
    kolo: m.kolo!,
    par: m.par!,
    x: nosilac.get(m.botXId)!,
    o: nosilac.get(m.botOId)!,
    zavrsen: m.status === 'ZAVRSEN',
    pobednik: m.pobednik as Znak | null,
  }));
}

@Injectable()
export class TurniriService {
  constructor(private readonly baza: BazaService) {}

  /** Zakljucava turnir da se prijave, start i napredovanje ne bi preklopili. */
  zakljucan<T>(id: number, radnja: (tx: Transakcija) => Promise<T>): Promise<T> {
    return this.baza.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Turnir" WHERE id = ${id} FOR UPDATE`;
      return radnja(tx);
    });
  }

  /** Dodaje sledece meceve ili zavrsava turnir. Bezbedno je pozvati vise puta. */
  napreduj(id: number): Promise<void> {
    return this.zakljucan(id, async (tx) => {
      const turnir = await tx.turnir.findUniqueOrThrow({ where: { id }, include: zaRaspored });
      if (turnir.status !== 'U_TOKU') return;

      const broj = turnir.prijave.length;
      const mecevi = dvoboji(turnir);
      let novi: Dvoboj[] = [];
      let pobednik: number | null | undefined;

      if (turnir.tip === 'LIGA') {
        if (!mecevi.length) novi = liga(broj);
        else if (mecevi.every((m) => m.zavrsen)) pobednik = tabela(broj, mecevi)[0].nosilac;
      } else {
        const kola = kup(broj, mecevi);
        novi = kola.flat()
          .filter((p) => !mecevi.some((m) => m.kolo === p.kolo && m.par === p.par))
          .flatMap(dvobojiPara);
        pobednik = kola.at(-1)![0].pobednik;
      }

      const bot = (nosilac: number) => turnir.prijave[nosilac - 1].botId;
      if (novi.length) {
        await tx.mec.createMany({
          data: novi.map((d) => ({
            turnirId: id, igra: turnir.igra, kolo: d.kolo, par: d.par, botXId: bot(d.x), botOId: bot(d.o),
          })),
        });
      }
      if (pobednik) {
        await tx.turnir.update({ where: { id }, data: { status: 'ZAVRSEN', pobednikId: bot(pobednik) } });
      }
    });
  }

  /** Dovrsava ono sto je prekinuto gasenjem servera. */
  async nastaviSve() {
    const aktivni = await this.baza.turnir.findMany({ where: { status: 'U_TOKU' }, select: { id: true } });
    for (const { id } of aktivni) await this.napreduj(id);
  }
}
