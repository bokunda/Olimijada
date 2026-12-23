// Prolazi ceo tok kroz pokrenut API (npm start). Pravi test naloge u lokalnoj bazi.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

process.loadEnvFile('.env');
const BAZA = `http://127.0.0.1:${process.env.PORT ?? 3000}/api`;

function klijent() {
  let kolacic = '';
  return async (metod, putanja, telo) => {
    const r = await fetch(BAZA + putanja, {
      method: metod,
      headers: { 'content-type': 'application/json', cookie: kolacic },
      body: telo && JSON.stringify(telo),
    });
    const novi = r.headers.get('set-cookie');
    if (novi) {
      assert.match(novi, /HttpOnly/);
      assert.match(novi, /SameSite=Strict/);
      kolacic = novi.split(';')[0];
    }
    const tekst = await r.text();
    return { status: r.status, telo: tekst && JSON.parse(tekst) };
  };
}

async function sacekaj(k, id) {
  for (let i = 0; i < 60; i++) {
    const { telo } = await k('GET', `/mecevi/${id}`);
    if (telo.status === 'ZAVRSEN' || telo.status === 'GRESKA') return telo;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Meč nije završen za 30 s');
}

const lozinka = randomBytes(8).toString('hex');
const nalog = () => ({ username: 't_' + randomBytes(5).toString('hex'), lozinka, pozivnica: process.env.POZIVNICA });
const [a, b, gost] = [klijent(), klijent(), klijent()];
const nalogA = nalog();

// Pristup
assert.equal((await gost('GET', '/botovi')).status, 401);
assert.equal((await gost('POST', '/auth/registracija', { ...nalog(), pozivnica: 'x' })).status, 403);
assert.equal((await a('POST', '/auth/registracija', nalogA)).status, 201);
assert.equal((await b('POST', '/auth/registracija', nalog())).status, 201);
assert.equal((await gost('POST', '/auth/registracija', nalogA)).status, 409);
assert.equal((await gost('POST', '/auth/prijava', { ...nalogA, lozinka: 'pogresna-lozinka' })).status, 401);
assert.equal((await klijent()('POST', '/auth/prijava', nalogA)).status, 200);
assert.equal((await gost('POST', '/auth/prijava', { username: 'olimijada', lozinka })).status, 401);

// Botovi
const dodaj = async (k, jezik, kod) => (await k('POST', '/botovi', { naziv: 'test bot', jezik, kod })).telo.id;
const dobar = await dodaj(a, 'PYTHON', readFileSync('primeri/pazljivi.py', 'utf8'));
const spor = await dodaj(b, 'JS', 'console.error("tajna\\0 poruka"); for(;;);');
assert.equal((await a('POST', '/botovi', { naziv: 'exe', jezik: 'EXE', kod: 'x' })).status, 400);
assert.equal((await a('POST', '/botovi', { naziv: 'veliki', jezik: 'JS', kod: 'x'.repeat(50_001) })).status, 400);
const svi = (await a('GET', '/botovi')).telo;
assert.ok(svi.every((bot) => !('kod' in bot)));
const ugradjeni = svi.filter((bot) => bot.vlasnik === 'olimijada');
assert.equal(ugradjeni.length, 2);

// Mecevi
assert.equal((await a('POST', '/mecevi', { botX: ugradjeni[0].id, botO: ugradjeni[1].id })).status, 403);
assert.equal((await a('POST', '/mecevi', { botX: dobar, botO: 999999 })).status, 404);
const zakazani = await Promise.all([
  a('POST', '/mecevi', { botX: dobar, botO: ugradjeni[0].id }),
  a('POST', '/mecevi', { botX: dobar, botO: spor }),
  a('POST', '/mecevi', { botX: dobar, botO: dobar }),
]);
const [obican, protivSporog, samSaSobom] = await Promise.all(zakazani.map((z) => sacekaj(a, z.telo.id)));
assert.equal(obican.status, 'ZAVRSEN');
assert.ok(obican.potezi.length >= 5);
assert.deepEqual([protivSporog.pobednik, protivSporog.razlog], ['X', 'O: isteklo vreme za potez']);
assert.equal(samSaSobom.razlog, 'Nerešeno');

// Dnevnik vidi samo vlasnik
assert.equal(protivSporog.dnevnikO, null);
assert.match((await b('GET', `/mecevi/${protivSporog.id}`)).telo.dnevnikO, /tajna poruka/);

// Brisanje
assert.equal((await b('DELETE', `/botovi/${dobar}`)).status, 404);
assert.equal((await a('DELETE', `/botovi/${dobar}`)).status, 204);
assert.equal((await a('POST', '/mecevi', { botX: dobar, botO: spor })).status, 404);
assert.equal((await a('GET', `/mecevi/${obican.id}`)).status, 200);
await b('DELETE', `/botovi/${spor}`);

console.log('Ceo tok radi.');
