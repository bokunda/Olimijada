import { type ChildProcessWithoutNullStreams, execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import type { Board, GameName, Mark } from '../game/game.js';
import { BotError, type Player } from '../game/match.js';

const run = promisify(execFile);
const LABEL = 'olimijada.bot';

// Docker reads mounted files from the host. When the API itself runs in a container, the host cannot see
// its files, so they go through a volume that both of them use.
const VOLUME = process.env.BOTS_VOLUME;
const FOLDER = process.env.BOTS_FOLDER ?? tmpdir();

const LANGUAGES = {
  JS: { image: 'node:24-alpine', file: 'bot.js', command: ['node', '--max-old-space-size=48', '/bot/bot.js'] },
  PYTHON: { image: 'python:3.13-alpine', file: 'bot.py', command: ['python', '-I', '-u', '/bot/bot.py'] },
} as const;

export type BotLanguage = keyof typeof LANGUAGES;

const FIRST_MOVE_MS = 8000; // includes starting the container
const MOVE_MS = 1000;
const STOP_MS = 20_000;
const MAX_OUTPUT = 1024;
const MAX_LOG = 4000;

/** Throws if Docker is not running or an image is missing. */
export async function checkDocker(): Promise<void> {
  const images = Object.values(LANGUAGES).map((language) => language.image);
  await run('docker', ['image', 'inspect', '--format', 'ok', ...images], { timeout: 15000 });
}

/** Removes containers left behind by a server crash. */
export async function removeLeftovers(): Promise<void> {
  const { stdout } = await run('docker', ['ps', '-aq', '--filter', `label=${LABEL}`], { timeout: 15000 });
  const ids = stdout.split(/\s+/).filter(Boolean);
  if (ids.length) await run('docker', ['rm', '-f', ...ids], { timeout: 30000 });
}

/** One bot in one match: a process in a container, one line of JSON per move. */
export class DockerBot implements Player {
  log = '';

  private readonly container = `olimijada-bot-${randomUUID()}`;
  private folder?: string;
  private process?: ChildProcessWithoutNullStreams;
  private output = '';
  private exitCode?: number | null;
  private failure?: Error;
  private firstMove = true;
  private wake?: () => void;

  constructor(
    private readonly game: GameName,
    private readonly language: BotLanguage,
    private readonly code: string,
  ) {}

  async start(): Promise<void> {
    const { image, file, command } = LANGUAGES[this.language];
    this.folder = await mkdtemp(join(FOLDER, 'olimijada-'));
    await writeFile(join(this.folder, file), this.code, { mode: 0o644 });
    await chmod(this.folder, 0o755); // the bot runs as another user

    this.process = spawn('docker', [
      'run', '--rm', '-i', '--init', '--pull', 'never',
      '--name', this.container,
      '--label', `${LABEL}=${process.pid}`,
      '--network', 'none',
      '--read-only',
      '--user', '65534:65534',
      '--cap-drop', 'ALL',
      '--security-opt', 'no-new-privileges',
      '--memory', '96m', '--memory-swap', '96m',
      '--cpus', '0.5',
      '--pids-limit', '32',
      '--log-driver', 'none',
      '--mount', VOLUME
        ? `type=volume,source=${VOLUME},volume-subpath=${basename(this.folder)},target=/bot,readonly`
        : `type=bind,source=${join(this.folder, file)},target=/bot/${file},readonly`,
      image, ...command,
    ]);

    this.process.on('error', (error) => { this.failure = error; this.wake?.(); });
    this.process.on('close', (code) => { this.exitCode = code; this.wake?.(); });
    this.process.stdin.on('error', () => {}); // the bot has exited, which 'close' handles
    this.process.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      // Extra output is dropped so a bot cannot use up the server's memory.
      if (this.output.length <= MAX_OUTPUT) this.output += chunk.slice(0, MAX_OUTPUT + 1);
      this.wake?.();
    });
    this.process.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      if (this.log.length < MAX_LOG) this.log += chunk.slice(0, MAX_LOG - this.log.length);
    });
  }

  async move(board: Board, you: Mark, moves: number[]): Promise<number> {
    if (this.output) throw new BotError('EARLY_OUTPUT');
    this.process!.stdin.write(JSON.stringify({ game: this.game, board, you, moves }) + '\n');
    const line = await this.readLine(this.firstMove ? FIRST_MOVE_MS : MOVE_MS);
    this.firstMove = false;
    if (!/^\d{1,2}$/.test(line)) throw new BotError('INVALID_OUTPUT', line.slice(0, 40));
    return Number(line);
  }

  async stop(): Promise<void> {
    if (this.process && this.exitCode === undefined && !this.failure) {
      const closed = new Promise<true>((resolve) => this.process!.once('close', () => resolve(true)));
      // Docker may still be creating the container, and then there is nothing to remove yet. Killing the
      // command at that moment would leave the container running, so removing is repeated until it ends.
      const deadline = performance.now() + STOP_MS;
      while (performance.now() < deadline) {
        await run('docker', ['rm', '-f', this.container], { timeout: 15000 }).catch(() => {});
        if (await Promise.race([closed, sleep(200)])) break;
      }
      if (this.exitCode === undefined) this.process.kill();
      await closed;
    }
    if (this.folder) await rm(this.folder, { recursive: true, force: true });
  }

  private async readLine(timeoutMs: number): Promise<string> {
    const deadline = performance.now() + timeoutMs;
    for (;;) {
      if (this.failure) throw this.failure;
      const end = this.output.indexOf('\n');
      if (end >= 0) {
        const line = this.output.slice(0, end).trim();
        this.output = this.output.slice(end + 1);
        return line;
      }
      if (this.output.length > MAX_OUTPUT) throw new BotError('OUTPUT_TOO_LONG');
      // 125 is an error of Docker itself, not of the bot.
      if (this.exitCode === 125) throw new Error(`Docker: ${this.log}`);
      if (this.exitCode !== undefined) throw new BotError('CRASHED', String(this.exitCode));
      const remaining = deadline - performance.now();
      if (remaining <= 0) throw new BotError('TIMEOUT');
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, remaining);
        this.wake = () => { clearTimeout(timer); resolve(); };
      });
    }
  }
}
