import { hesiraj, proveri } from './lozinka.js';

it('proverava lozinku i koristi razlicit salt', async () => {
  const [a, b] = await Promise.all([hesiraj('tajna-lozinka'), hesiraj('tajna-lozinka')]);
  expect(a).not.toBe(b);
  expect(await proveri('tajna-lozinka', a)).toBe(true);
  expect(await proveri('pogresna', a)).toBe(false);
});
