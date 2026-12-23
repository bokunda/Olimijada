import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const PARAMETRI = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

const izvedi = (lozinka: string, so: Buffer) =>
  new Promise<Buffer>((uspeh, greska) =>
    scrypt(lozinka, so, 32, PARAMETRI, (e, kljuc) => (e ? greska(e) : uspeh(kljuc))),
  );

export async function hesiraj(lozinka: string): Promise<string> {
  const so = randomBytes(16);
  return `${so.toString('hex')}:${(await izvedi(lozinka, so)).toString('hex')}`;
}

export async function proveri(lozinka: string, zapis: string): Promise<boolean> {
  const [so, hes] = zapis.split(':').map((deo) => Buffer.from(deo, 'hex'));
  return timingSafeEqual(await izvedi(lozinka, so), hes);
}
