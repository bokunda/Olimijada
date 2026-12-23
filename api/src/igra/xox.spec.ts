import { ishod, jeDozvoljen, naPotezu, odigraj, PRAZNA_TABLA, type Tabla } from './xox.js';

const odigrajSve = (potezi: number[]) => potezi.reduce<Tabla>(odigraj, PRAZNA_TABLA);

describe('iks-oks', () => {
  it('X igra prvi, pa se smenjuju', () => {
    expect(naPotezu(PRAZNA_TABLA)).toBe('X');
    expect(naPotezu(odigrajSve([4]))).toBe('O');
  });

  it.each([
    ['red', [0, 3, 1, 4, 2], 'X'],
    ['kolona', [0, 1, 3, 4, 8, 7], 'O'],
    ['dijagonala', [0, 1, 4, 2, 8], 'X'],
    ['pobeda poslednjim potezom', [0, 1, 2, 3, 4, 5, 7, 6, 8], 'X'],
    ['nereseno', [0, 1, 2, 4, 3, 5, 7, 6, 8], 'NERESENO'],
    ['nezavrseno', [0, 1], null],
  ])('ishod: %s', (_, potezi, ocekivano) => {
    expect(ishod(odigrajSve(potezi))).toBe(ocekivano);
  });

  it.each([-1, 9, 1.5, NaN, 0])('odbija polje %s kad je 0 zauzeto', (polje) => {
    const tabla = odigrajSve([0]);
    expect(jeDozvoljen(tabla, polje)).toBe(false);
    expect(() => odigraj(tabla, polje)).toThrow();
  });

  it('ne dozvoljava potez posle kraja i ne menja staru tablu', () => {
    expect(jeDozvoljen(odigrajSve([0, 3, 1, 4, 2]), 8)).toBe(false);
    odigraj(PRAZNA_TABLA, 0);
    expect(PRAZNA_TABLA[0]).toBeNull();
  });
});
