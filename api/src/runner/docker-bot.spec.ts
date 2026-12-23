import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { GreskaBota, odigrajMec } from '../igra/mec.js';
import { IGRE, type ImeIgre, praznaTabla } from '../igra/igra.js';
import { DockerBot, type JezikBota, proveriDocker } from './docker-bot.js';

// Integracioni testovi: traze pokrenut Docker i slike node:24-alpine i python:3.13-alpine.
const primer = (ime: string) => readFileSync(`primeri/${ime}`, 'utf8');

async function saBotom<T>(
  igra: ImeIgre,
  jezik: JezikBota,
  kod: string,
  radnja: (bot: DockerBot) => Promise<T>,
): Promise<T> {
  const bot = new DockerBot(igra, jezik, kod);
  try {
    await bot.pokreni();
    return await radnja(bot);
  } finally {
    await bot.ugasi();
  }
}

const prviPotez = (jezik: JezikBota, kod: string) =>
  saBotom('XOX', jezik, kod, (bot) => bot.potez(praznaTabla(IGRE.XOX), 'X'));

/** Bot izvrsi radnju i javi 1 ako je uspela, a 0 ako je blokirana. */
const pokusaj = (radnja: string) => `
import os, socket, subprocess, sys
sys.stdin.readline()
try:
    ${radnja}
    print(1, flush=True)
except BaseException as e:
    print(e, file=sys.stderr)
    print(0, flush=True)
`;

describe('DockerBot', { timeout: 40000, concurrent: true }, () => {
  beforeAll(() => proveriDocker());
  afterAll(() => {
    const ostali = execFileSync('docker', ['ps', '-aq', '--filter', 'label=olimijada.bot=1']).toString();
    expect(ostali.trim()).toBe('');
  });

  it.each<[ImeIgre, string, string, number]>([
    ['XOX', 'nasumicni.js', 'pazljivi.py', 5],
    ['CETIRI_U_NIZU', 'cetiri_nasumicni.js', 'cetiri_pazljivi.py', 7],
  ])('%s: ceo mec izmedju JS i Python bota', async (igra, js, py, najmanje) => {
    const r = await saBotom(igra, 'JS', primer(js), (x) =>
      saBotom(igra, 'PYTHON', primer(py), (o) => odigrajMec(IGRE[igra], { X: x, O: o })),
    );
    expect(['Tri u nizu', 'Četiri u nizu', 'Nerešeno']).toContain(r.razlog);
    expect(r.potezi.length).toBeGreaterThanOrEqual(najmanje);
  });

  it.each<[string, JezikBota, string, string]>([
    ['beskonacna petlja', 'JS', 'for(;;);', 'isteklo vreme'],
    ['sintaksna greska', 'PYTHON', 'def (', 'bot se ugasio'],
    ['neispravan odgovor', 'PYTHON', 'input(); print("levo")', 'neispravan odgovor'],
    ['poplava ispisa', 'PYTHON', 'input()\nwhile True: print("x" * 100000, end="")', 'predugačak ispis'],
    ['ispis bez kraja i memorija', 'JS', 'const a=[]; for(;;) a.push(Buffer.alloc(1e6, 1))', 'bot se ugasio'],
  ])('%s je poraz', async (_, jezik, kod, poruka) => {
    const greska = await prviPotez(jezik, kod).catch((e) => e);
    expect(greska).toBeInstanceOf(GreskaBota);
    expect(greska.message).toContain(poruka);
  });

  it.each([
    ['mreza', 'socket.create_connection(("1.1.1.1", 53), 2)'],
    ['pristup hostu', 'socket.gethostbyname("host.docker.internal")'],
    ['pisanje na disk', 'open("/tmp/x", "w")'],
    ['izmena koda', 'open("/bot/bot.py", "a")'],
    ['root', 'os.setuid(0)'],
    ['previse procesa', '[subprocess.Popen(["sleep", "5"]) for _ in range(60)]'],
  ])('blokirano: %s', async (_, radnja) => {
    expect(await prviPotez('PYTHON', pokusaj(radnja))).toBe(0);
  });

  it('kontrola: dozvoljena radnja javlja 1', async () => {
    expect(await prviPotez('PYTHON', pokusaj('subprocess.run(["true"], check=True)'))).toBe(1);
  });

  it('ne vidi tajne servera', async () => {
    const kod = 'import os\ninput()\nprint(int("JWT_SECRET" in os.environ or "DATABASE_URL" in os.environ))';
    expect(await prviPotez('PYTHON', kod)).toBe(0);
  });
});
