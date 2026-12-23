import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { type GameName, GAMES } from '../game/game.js';
import { BotError, playMatch } from '../game/match.js';
import { type BotLanguage, checkDocker, DockerBot } from './docker-bot.js';

// Integration tests: they need Docker running and the images node:24-alpine and python:3.13-alpine.
const example = (name: string) => readFileSync(`examples/${name}`, 'utf8');

async function withBot<T>(
  game: GameName,
  language: BotLanguage,
  code: string,
  action: (bot: DockerBot) => Promise<T>,
): Promise<T> {
  const bot = new DockerBot(game, language, code);
  try {
    await bot.start();
    return await action(bot);
  } finally {
    await bot.stop();
  }
}

const firstMove = (language: BotLanguage, code: string) =>
  withBot('TIC_TAC_TOE', language, code, (bot) => bot.move(GAMES.TIC_TAC_TOE.start, 'X', [0]));

/** The bot tries something and reports 1 if it worked, 0 if it was blocked. */
const attempt = (action: string) => `
import os, socket, subprocess, sys
sys.stdin.readline()
try:
    ${action}
    print(1, flush=True)
except BaseException as e:
    print(e, file=sys.stderr)
    print(0, flush=True)
`;

describe('DockerBot', { timeout: 40000, concurrent: true }, () => {
  beforeAll(() => checkDocker());
  afterAll(() => {
    // Only this process's containers: a running server has its own.
    const leftovers = execFileSync('docker', ['ps', '-aq', '--filter', `label=olimijada.bot=${process.pid}`]).toString();
    expect(leftovers.trim()).toBe('');
  });

  it.each<[GameName, string, string, number]>([
    ['TIC_TAC_TOE', 'tic_tac_toe_random.js', 'tic_tac_toe_careful.py', 5],
    ['CONNECT_FOUR', 'connect_four_random.js', 'connect_four_careful.py', 7],
    ['REVERSI', 'reversi_random.js', 'reversi_careful.py', 9],
  ])('%s: a whole match between a JS and a Python bot', async (game, js, py, atLeast) => {
    const r = await withBot(game, 'JS', example(js), (x) =>
      withBot(game, 'PYTHON', example(py), (o) => playMatch(GAMES[game], { X: x, O: o })),
    );
    expect(['LINE', 'MORE_DISCS', 'DRAW']).toContain(r.reason);
    expect(r.moves.length).toBeGreaterThanOrEqual(atLeast);
  });

  it.each<[string, BotLanguage, string, string]>([
    ['infinite loop', 'JS', 'for(;;);', 'TIMEOUT'],
    ['syntax error', 'PYTHON', 'def (', 'CRASHED'],
    ['invalid answer', 'PYTHON', 'input(); print("left")', 'INVALID_OUTPUT'],
    ['output flood', 'PYTHON', 'input()\nwhile True: print("x" * 100000, end="")', 'OUTPUT_TOO_LONG'],
    ['using up memory', 'JS', 'const a=[]; for(;;) a.push(Buffer.alloc(1e6, 1))', 'CRASHED'],
  ])('%s loses', async (_, language, code, reason) => {
    const error = await firstMove(language, code).catch((e) => e);
    expect(error).toBeInstanceOf(BotError);
    expect(error.reason).toBe(reason);
  });

  it.each([
    ['network', 'socket.create_connection(("1.1.1.1", 53), 2)'],
    ['reaching the host', 'socket.gethostbyname("host.docker.internal")'],
    ['writing to disk', 'open("/tmp/x", "w")'],
    ['changing its code', 'open("/bot/bot.py", "a")'],
    ['root', 'os.setuid(0)'],
    ['too many processes', '[subprocess.Popen(["sleep", "5"]) for _ in range(60)]'],
  ])('blocked: %s', async (_, action) => {
    expect(await firstMove('PYTHON', attempt(action))).toBe(0);
  });

  it('control: an allowed action reports 1', async () => {
    expect(await firstMove('PYTHON', attempt('subprocess.run(["true"], check=True)'))).toBe(1);
  });

  it('can be stopped before its container exists', async () => {
    // The check after all tests finds the container if it stays.
    await withBot('REVERSI', 'JS', 'for(;;);', async () => {});
  });

  it("cannot see the server's secrets", async () => {
    const code = 'import os\ninput()\nprint(int("JWT_SECRET" in os.environ or "DATABASE_URL" in os.environ))';
    expect(await firstMove('PYTHON', code)).toBe(0);
  });
});
