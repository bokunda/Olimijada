import { promenaElo } from './elo.js';
import { type Dvoboj, dvobojiPara, kup, liga, type OdigranDvoboj, tabela } from './raspored.js';

const boljiPobedjuje = (d: Dvoboj): OdigranDvoboj => ({ ...d, zavrsen: true, pobednik: d.x < d.o ? 'X' : 'O' });
const nereseno = (d: Dvoboj): OdigranDvoboj => ({ ...d, zavrsen: true, pobednik: null });

/** Igra kup do kraja, kao sto to radi servis. */
function odigrajKup(broj: number, odigraj: (d: Dvoboj) => OdigranDvoboj) {
  const mecevi: OdigranDvoboj[] = [];
  for (let i = 0; i < 10; i++) {
    const novi = kup(broj, mecevi).flat()
      .filter((p) => !mecevi.some((m) => m.kolo === p.kolo && m.par === p.par))
      .flatMap(dvobojiPara);
    if (!novi.length) break;
    mecevi.push(...novi.map(odigraj));
  }
  return { mecevi, kola: kup(broj, mecevi) };
}

describe('liga', () => {
  it.each([2, 3, 4, 5, 16])('%i ucesnika: svako sa svakim sa obe strane', (broj) => {
    const dvoboji = liga(broj);
    expect(dvoboji).toHaveLength(broj * (broj - 1));
    expect(new Set(dvoboji.map((d) => `${d.x}-${d.o}`)).size).toBe(broj * (broj - 1));
    expect(dvoboji.every((d) => d.x !== d.o)).toBe(true);
    for (const kolo of new Set(dvoboji.map((d) => d.kolo))) {
      const igraju = dvoboji.filter((d) => d.kolo === kolo).flatMap((d) => [d.x, d.o]);
      expect(new Set(igraju).size).toBe(igraju.length);
    }
  });

  it('tabela sabira bodove i ne racuna nezavrsene', () => {
    const [prvi, drugi] = tabela(3, [
      { kolo: 1, par: 0, x: 2, o: 1, zavrsen: true, pobednik: 'X' },
      { kolo: 1, par: 0, x: 1, o: 3, zavrsen: true, pobednik: null },
      { kolo: 1, par: 0, x: 3, o: 2, zavrsen: false, pobednik: null },
    ]);
    expect(prvi).toMatchObject({ nosilac: 2, bodovi: 3, odigrano: 1 });
    expect(drugi).toMatchObject({ nosilac: 1, bodovi: 1, nereseno: 1, porazi: 1 });
  });
});

describe('kup', () => {
  it.each([2, 3, 5, 6, 8, 11, 16])('%i ucesnika: pobedjuje prvi nosilac', (broj) => {
    const { mecevi, kola } = odigrajKup(broj, boljiPobedjuje);
    expect(mecevi).toHaveLength((broj - 1) * 2);
    expect(kola.at(-1)).toHaveLength(1);
    expect(kola.at(-1)![0]).toMatchObject({ a: 1, b: 2, pobednik: 1 });
  });

  it('slobodna mesta dobijaju najbolji nosioci', () => {
    const slobodni = kup(5, [])[0].filter((p) => p.a === null || p.b === null).map((p) => p.pobednik);
    expect(slobodni.sort()).toEqual([1, 2, 3]);
  });

  it('kod izjednacenja prolazi bolji nosilac', () => {
    expect(odigrajKup(4, nereseno).kola.at(-1)![0].pobednik).toBe(1);
  });

  it('par nema pobednika posle samo jednog meca', () => {
    const [prvi] = dvobojiPara(kup(2, [])[0][0]);
    expect(kup(2, [boljiPobedjuje(prvi)])[0][0].pobednik).toBeUndefined();
  });
});

it('ELO: jednaki dele 16, iznenadjenje nosi vise', () => {
  expect(promenaElo(1000, 1000, 1)).toBe(16);
  expect(Math.abs(promenaElo(1000, 1000, 0.5))).toBe(0);
  expect(promenaElo(1000, 1400, 1)).toBe(29);
  expect(promenaElo(1400, 1000, 1)).toBe(3);
});
