import { type ChildProcessWithoutNullStreams, execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { GreskaBota, type Igrac } from '../igra/mec.js';
import type { ImeIgre, Tabla, Znak } from '../igra/igra.js';

const pokreni = promisify(execFile);
const OZNAKA = 'olimijada.bot=1';

const JEZICI = {
  JS: { slika: 'node:24-alpine', fajl: 'bot.js', komanda: ['node', '--max-old-space-size=48', '/bot/bot.js'] },
  PYTHON: { slika: 'python:3.13-alpine', fajl: 'bot.py', komanda: ['python', '-I', '-u', '/bot/bot.py'] },
} as const;

export type JezikBota = keyof typeof JEZICI;

const PRVI_POTEZ_MS = 8000; // ukljucuje podizanje kontejnera
const POTEZ_MS = 1000;
const MAX_IZLAZ = 1024;
const MAX_DNEVNIK = 4000;

/** Baca gresku ako Docker ne radi ili nedostaje neka slika. */
export async function proveriDocker(): Promise<void> {
  const slike = Object.values(JEZICI).map((j) => j.slika);
  await pokreni('docker', ['image', 'inspect', '--format', 'ok', ...slike], { timeout: 15000 });
}

/** Uklanja kontejnere preostale posle pada servera. */
export async function ocistiKontejnere(): Promise<void> {
  const { stdout } = await pokreni('docker', ['ps', '-aq', '--filter', `label=${OZNAKA}`], { timeout: 15000 });
  const ids = stdout.split(/\s+/).filter(Boolean);
  if (ids.length) await pokreni('docker', ['rm', '-f', ...ids], { timeout: 30000 });
}

/** Jedan bot u jednom mecu: proces u kontejneru, jedan red JSON-a po potezu. */
export class DockerBot implements Igrac {
  dnevnik = '';

  private readonly ime = `olimijada-bot-${randomUUID()}`;
  private folder?: string;
  private proces?: ChildProcessWithoutNullStreams;
  private izlaz = '';
  private izasao?: number | null;
  private kvar?: Error;
  private prviPotez = true;
  private probudi?: () => void;

  constructor(
    private readonly igra: ImeIgre,
    private readonly jezik: JezikBota,
    private readonly kod: string,
  ) {}

  async pokreni(): Promise<void> {
    const { slika, fajl, komanda } = JEZICI[this.jezik];
    this.folder = await mkdtemp(join(tmpdir(), 'olimijada-'));
    await writeFile(join(this.folder, fajl), this.kod, { mode: 0o644 });

    this.proces = spawn('docker', [
      'run', '--rm', '-i', '--init', '--pull', 'never',
      '--name', this.ime,
      '--label', OZNAKA,
      '--network', 'none',
      '--read-only',
      '--user', '65534:65534',
      '--cap-drop', 'ALL',
      '--security-opt', 'no-new-privileges',
      '--memory', '96m', '--memory-swap', '96m',
      '--cpus', '0.5',
      '--pids-limit', '32',
      '--log-driver', 'none',
      '--mount', `type=bind,source=${join(this.folder, fajl)},target=/bot/${fajl},readonly`,
      slika, ...komanda,
    ]);

    this.proces.on('error', (greska) => { this.kvar = greska; this.probudi?.(); });
    this.proces.on('close', (kod) => { this.izasao = kod; this.probudi?.(); });
    this.proces.stdin.on('error', () => {}); // bot je ugasen, obradjuje se kroz close
    this.proces.stdout.setEncoding('utf8').on('data', (deo: string) => {
      // Visak se odbacuje da bot ne bi mogao da potrosi memoriju servera.
      if (this.izlaz.length <= MAX_IZLAZ) this.izlaz += deo.slice(0, MAX_IZLAZ + 1);
      this.probudi?.();
    });
    this.proces.stderr.setEncoding('utf8').on('data', (deo: string) => {
      if (this.dnevnik.length < MAX_DNEVNIK) this.dnevnik += deo.slice(0, MAX_DNEVNIK - this.dnevnik.length);
    });
  }

  async potez(tabla: Tabla, ja: Znak): Promise<number> {
    if (this.izlaz) throw new GreskaBota('ispis pre nego što je bot došao na red');
    this.proces!.stdin.write(JSON.stringify({ igra: this.igra, tabla, ja }) + '\n');
    const red = await this.procitajRed(this.prviPotez ? PRVI_POTEZ_MS : POTEZ_MS);
    this.prviPotez = false;
    if (!/^\d{1,2}$/.test(red)) throw new GreskaBota(`neispravan odgovor "${red.slice(0, 40)}"`);
    return Number(red);
  }

  async ugasi(): Promise<void> {
    if (this.proces && this.izasao === undefined && !this.kvar) {
      const zatvoren = new Promise<void>((gotovo) => this.proces!.once('close', () => gotovo()));
      await pokreni('docker', ['rm', '-f', this.ime], { timeout: 15000 }).catch(() => {});
      this.proces.kill();
      await zatvoren;
    }
    if (this.folder) await rm(this.folder, { recursive: true, force: true });
  }

  private async procitajRed(rokMs: number): Promise<string> {
    const rok = performance.now() + rokMs;
    for (;;) {
      if (this.kvar) throw this.kvar;
      const kraj = this.izlaz.indexOf('\n');
      if (kraj >= 0) {
        const red = this.izlaz.slice(0, kraj).trim();
        this.izlaz = this.izlaz.slice(kraj + 1);
        return red;
      }
      if (this.izlaz.length > MAX_IZLAZ) throw new GreskaBota('predugačak ispis');
      // 125 je greska samog Dockera, a ne bota.
      if (this.izasao === 125) throw new Error(`Docker: ${this.dnevnik}`);
      if (this.izasao !== undefined) throw new GreskaBota(`bot se ugasio (kod ${this.izasao})`);
      const preostalo = rok - performance.now();
      if (preostalo <= 0) throw new GreskaBota('isteklo vreme za potez');
      await new Promise<void>((nastavi) => {
        const tajmer = setTimeout(nastavi, preostalo);
        this.probudi = () => { clearTimeout(tajmer); nastavi(); };
      });
    }
  }
}
