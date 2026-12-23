import { IGRE } from './igra.js';
import { GreskaBota, odigrajMec, type Igrac } from './mec.js';

const skripta = (...potezi: number[]): Igrac => ({ potez: async () => potezi.shift()! });
const pada = (greska: Error): Igrac => ({ potez: async () => { throw greska; } });

describe('odigrajMec', () => {
  it('belezi poteze redom i proglasava pobednika', async () => {
    const r = await odigrajMec(IGRE.XOX, { X: skripta(0, 1, 2), O: skripta(3, 4) });
    expect(r.pobednik).toBe('X');
    expect(r.potezi.map((p) => p.znak + p.polje)).toEqual(['X0', 'O3', 'X1', 'O4', 'X2']);
  });

  it('nereseno nema pobednika', async () => {
    const r = await odigrajMec(IGRE.XOX, { X: skripta(0, 2, 3, 7, 8), O: skripta(1, 4, 5, 6) });
    expect(r).toMatchObject({ pobednik: null, razlog: 'Nerešeno' });
  });

  it('zauzeto polje znaci poraz', async () => {
    const r = await odigrajMec(IGRE.XOX, { X: skripta(0), O: skripta(0) });
    expect(r).toMatchObject({ pobednik: 'X', razlog: 'O: nedozvoljen potez (0)' });
  });

  it('greska bota je poraz, a kvar platforme nije', async () => {
    const r = await odigrajMec(IGRE.XOX, { X: pada(new GreskaBota('isteklo vreme')), O: skripta() });
    expect(r).toMatchObject({ pobednik: 'O', razlog: 'X: isteklo vreme' });
    await expect(odigrajMec(IGRE.XOX, { X: pada(new Error('docker')), O: skripta() })).rejects.toThrow('docker');
  });
});
