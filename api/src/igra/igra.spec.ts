import { IGRE, type Igra, ishod, naPotezu, odigraj, praznaTabla } from './igra.js';

const { XOX, CETIRI_U_NIZU } = IGRE;
const odigrajSve = (igra: Igra, potezi: number[]) =>
  potezi.reduce((tabla, potez) => odigraj(igra, tabla, potez)!.tabla, praznaTabla(igra));

describe('iks-oks', () => {
  it('ima 8 linija i X igra prvi', () => {
    expect(XOX.linije).toHaveLength(8);
    expect(naPotezu(praznaTabla(XOX))).toBe('X');
    expect(naPotezu(odigrajSve(XOX, [4]))).toBe('O');
  });

  it.each([
    ['red', [0, 3, 1, 4, 2], 'X'],
    ['kolona', [0, 1, 3, 4, 8, 7], 'O'],
    ['dijagonala', [0, 1, 4, 2, 8], 'X'],
    ['pobeda poslednjim potezom', [0, 1, 2, 3, 4, 5, 7, 6, 8], 'X'],
    ['nereseno', [0, 1, 2, 4, 3, 5, 7, 6, 8], 'NERESENO'],
    ['nezavrseno', [0, 1], null],
  ])('ishod: %s', (_, potezi, ocekivano) => {
    expect(ishod(XOX, odigrajSve(XOX, potezi))).toBe(ocekivano);
  });

  it.each([-1, 9, 1.5, NaN, 0])('odbija potez %s kad je 0 zauzeto', (potez) => {
    expect(odigraj(XOX, odigrajSve(XOX, [0]), potez)).toBeNull();
  });

  it('ne dozvoljava potez posle kraja', () => {
    expect(odigraj(XOX, odigrajSve(XOX, [0, 3, 1, 4, 2]), 8)).toBeNull();
  });
});

describe('cetiri u nizu', () => {
  it('ima 69 linija i zeton pada na dno', () => {
    expect(CETIRI_U_NIZU.linije).toHaveLength(69);
    const prvi = odigraj(CETIRI_U_NIZU, praznaTabla(CETIRI_U_NIZU), 3)!;
    expect(prvi.polje).toBe(38);
    expect(odigraj(CETIRI_U_NIZU, prvi.tabla, 3)!.polje).toBe(31);
  });

  it.each([
    ['uspravno', [0, 1, 0, 1, 0, 1, 0], 'X'],
    ['vodoravno', [0, 0, 1, 1, 2, 2, 3], 'X'],
    ['dijagonala nagore', [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], 'X'],
    ['dijagonala nadole', [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3], 'X'],
    ['nema prelivanja preko ivice reda', [4, 4, 5, 5, 6, 6, 0], null],
  ])('ishod: %s', (_, potezi, ocekivano) => {
    expect(ishod(CETIRI_U_NIZU, odigrajSve(CETIRI_U_NIZU, potezi))).toBe(ocekivano);
  });

  it.each([-1, 7, 0.5, NaN, 0])('odbija kolonu %s kad je 0 puna', (kolona) => {
    expect(odigraj(CETIRI_U_NIZU, odigrajSve(CETIRI_U_NIZU, [0, 0, 0, 0, 0, 0]), kolona)).toBeNull();
  });
});
