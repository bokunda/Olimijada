// Prolazi ceo tok kroz pokrenut API (npm start). Pravi test naloge u lokalnoj bazi.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
const nalogB = nalog();
assert.equal((await b('POST', '/auth/registracija', nalogB)).status, 201);
assert.equal((await gost('POST', '/auth/registracija', nalogA)).status, 409);
assert.equal((await gost('POST', '/auth/prijava', { ...nalogA, lozinka: 'pogresna-lozinka' })).status, 401);
assert.equal((await klijent()('POST', '/auth/prijava', nalogA)).status, 200);
assert.equal((await gost('POST', '/auth/prijava', { username: 'olimijada', lozinka })).status, 401);

// Botovi
const dodaj = async (k, jezik, kod, igra = 'XOX') =>
  (await k('POST', '/botovi', { naziv: 'test bot', igra, jezik, kod })).telo.id;
const dobar = await dodaj(a, 'PYTHON', readFileSync('primeri/pazljivi.py', 'utf8'));
const spor = await dodaj(b, 'JS', 'console.error("tajna\\0 poruka"); for(;;);');
assert.equal((await a('POST', '/botovi', { naziv: 'exe', igra: 'XOX', jezik: 'EXE', kod: 'x' })).status, 400);
assert.equal((await a('POST', '/botovi', { naziv: 'veliki', igra: 'XOX', jezik: 'JS', kod: 'x'.repeat(50_001) })).status, 400);
const svi = (await a('GET', '/botovi')).telo;
assert.ok(svi.every((bot) => !('kod' in bot)));
const ugradjeniZa = (igra) => svi.filter((bot) => bot.vlasnik === 'olimijada' && bot.igra === igra);
const ugradjeni = ugradjeniZa('XOX');
const ugradjeni4 = ugradjeniZa('CETIRI_U_NIZU');
assert.equal(ugradjeni.length, 2);
assert.equal(ugradjeni4.length, 2);

// Mecevi
assert.equal((await a('POST', '/mecevi', { botX: ugradjeni[0].id, botO: ugradjeni[1].id })).status, 403);
assert.equal((await a('POST', '/mecevi', { botX: dobar, botO: 999999 })).status, 404);
assert.equal((await a('POST', '/mecevi', { botX: dobar, botO: ugradjeni4[0].id })).status, 400);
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
assert.equal(samSaSobom.eloPromena, null);
assert.ok(protivSporog.eloPromena > 0);

// Dnevnik vidi samo vlasnik
assert.equal(protivSporog.dnevnikO, null);
assert.match((await b('GET', `/mecevi/${protivSporog.id}`)).telo.dnevnikO, /tajna poruka/);

// Brisanje
assert.equal((await b('DELETE', `/botovi/${dobar}`)).status, 404);
assert.equal((await a('DELETE', `/botovi/${dobar}`)).status, 204);
assert.equal((await a('POST', '/mecevi', { botX: dobar, botO: spor })).status, 404);
assert.equal((await a('GET', `/mecevi/${obican.id}`)).status, 200);

// Turniri: A je administrator, B nije
const noviTurnir = { naziv: 'Test turnir', igra: 'CETIRI_U_NIZU', tip: 'LIGA' };
assert.equal((await a('POST', '/turniri', noviTurnir)).status, 403);
assert.equal((await a('GET', '/admin/korisnici')).status, 403);
execFileSync(process.execPath, ['dist/postavi-admina.js', nalogA.username]);
const [ligaId, kupId] = await Promise.all(
  ['LIGA', 'KUP'].map(async (tip) => (await a('POST', '/turniri', { ...noviTurnir, tip })).telo.id),
);

const pazljivi4 = readFileSync('primeri/cetiri_pazljivi.py', 'utf8');
const botA = await dodaj(a, 'PYTHON', pazljivi4, 'CETIRI_U_NIZU');
const botB = await dodaj(b, 'JS', readFileSync('primeri/cetiri_nasumicni.js', 'utf8'), 'CETIRI_U_NIZU');
const botB2 = await dodaj(b, 'PYTHON', pazljivi4, 'CETIRI_U_NIZU');
const prijavi = async (k, id, botId) => (await k('POST', `/turniri/${id}/prijave`, { botId })).status;

assert.equal((await a('POST', `/turniri/${ligaId}/pokreni`)).status, 400);
assert.equal(await prijavi(b, ligaId, spor), 400); // druga igra
assert.equal(await prijavi(b, ligaId, botA), 403);
assert.equal(await prijavi(b, ligaId, ugradjeni4[0].id), 403);
// Istovremene prijave dva bota istog vlasnika: prolazi samo jedna
const dve = await Promise.all([prijavi(b, ligaId, botB), prijavi(b, ligaId, botB2)]);
assert.deepEqual(dve.sort(), [204, 409]);
for (const id of [botB, botB2]) await b('DELETE', `/turniri/${ligaId}/prijave/${id}`);
assert.equal((await b('POST', `/turniri/${ligaId}/pokreni`)).status, 403);
for (const id of [ligaId, kupId]) {
  assert.equal(await prijavi(a, id, botA), 204);
  assert.equal(await prijavi(b, id, botB), 204);
  assert.equal(await prijavi(a, id, ugradjeni4[0].id), 204);
}
assert.equal((await b('DELETE', `/turniri/${ligaId}/prijave/${botA}`)).status, 404);
assert.equal((await b('DELETE', `/botovi/${botB}`)).status, 409);

const zbirElo = async () => (await a('GET', '/botovi')).telo.reduce((zbir, bot) => zbir + bot.elo, 0);
const eloPre = await zbirElo();
const start = await Promise.all([1, 2].map(() => a('POST', `/turniri/${ligaId}/pokreni`)));
assert.deepEqual(start.map((r) => r.status).sort(), [204, 409]);
assert.equal((await a('POST', `/turniri/${kupId}/pokreni`)).status, 204);
assert.equal(await prijavi(b, ligaId, botB2), 409);

async function sacekajTurnir(id) {
  for (let i = 0; i < 80; i++) {
    const { telo } = await a('GET', `/turniri/${id}`);
    if (telo.status !== 'U_TOKU') return telo;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Turnir nije završen za 40 s');
}
const [ligaKraj, kupKraj] = await Promise.all([sacekajTurnir(ligaId), sacekajTurnir(kupId)]);
assert.equal(ligaKraj.status, 'ZAVRSEN');
assert.equal(ligaKraj.mecevi.length, 6);
assert.ok(ligaKraj.tabela.every((red) => red.odigrano === 4));
const nosilac = (turnir, n) => turnir.ucesnici.find((u) => u.nosilac === n).botId;
assert.equal(ligaKraj.pobednikId, nosilac(ligaKraj, ligaKraj.tabela[0].nosilac));
assert.equal(kupKraj.mecevi.length, 4);
assert.equal(kupKraj.pobednikId, nosilac(kupKraj, kupKraj.kola.at(-1)[0].pobednik));
assert.equal(await zbirElo(), eloPre); // sto jedan dobije, drugi izgubi
const rang = (await a('GET', '/rang?igra=CETIRI_U_NIZU')).telo;
assert.deepEqual(rang.map((bot) => bot.elo), rang.map((bot) => bot.elo).sort((x, y) => y - x));
assert.ok(rang.some((bot) => bot.id === botA && bot.moj));

// Otkazivanje i blokada: sesija prestaje odmah
const otkazan = (await a('POST', '/turniri', noviTurnir)).telo.id;
assert.equal((await a('POST', `/turniri/${otkazan}/otkazi`)).status, 204);
assert.equal(await prijavi(b, otkazan, botB), 409);
const korisnici = (await a('GET', '/admin/korisnici')).telo;
assert.ok(korisnici.every((k) => !('lozinkaHash' in k)));
const idOd = (username) => korisnici.find((k) => k.username === username).id;
const blokada = async (username, banovan) =>
  (await a('POST', `/admin/korisnici/${idOd(username)}/blokada`, { banovan })).status;
assert.equal(await blokada(nalogA.username, true), 404);
assert.equal(await blokada(nalogB.username, true), 204);
assert.equal((await b('GET', '/botovi')).status, 401);
assert.equal((await gost('POST', '/auth/prijava', nalogB)).status, 403);
assert.equal((await a('POST', '/mecevi', { botX: botA, botO: botB })).status, 404);
assert.equal(await blokada(nalogB.username, false), 204);
assert.equal((await b('GET', '/botovi')).status, 200);

for (const id of [spor, botB, botB2]) assert.equal((await b('DELETE', `/botovi/${id}`)).status, 204);
assert.equal((await a('DELETE', `/botovi/${botA}`)).status, 204);

console.log('Ceo tok radi.');
