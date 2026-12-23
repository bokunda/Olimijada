// Runs the whole flow against a running API (npm start). Creates test accounts in the local database.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
const BASE = process.env.API_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}/api`;

function client() {
  let cookie = '';
  return async (method, path, body) => {
    const r = await fetch(BASE + path, {
      method,
      headers: { 'content-type': 'application/json', cookie },
      body: body && JSON.stringify(body),
    });
    const setCookie = r.headers.get('set-cookie');
    if (setCookie) {
      assert.match(setCookie, /HttpOnly/);
      assert.match(setCookie, /SameSite=Strict/);
      cookie = setCookie.split(';')[0];
    }
    const text = await r.text();
    return { status: r.status, body: text && JSON.parse(text) };
  };
}

/** Checks both the status and the error code the client translates. */
async function fails(request, status, code) {
  const r = await request;
  assert.deepEqual([r.status, r.body.code], [status, code]);
}

async function until(k, path, done) {
  for (let i = 0; i < 80; i++) {
    const { body } = await k('GET', path);
    if (done(body)) return body;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${path} did not finish in 40 s`);
}
const playedMatch = (k, id) => until(k, `/matches/${id}`, (m) => ['FINISHED', 'FAILED'].includes(m.status));
const playedTournament = (k, id) => until(k, `/tournaments/${id}`, (t) => t.status !== 'RUNNING');

const password = randomBytes(8).toString('hex');
const account = () => ({ username: 't_' + randomBytes(5).toString('hex'), password, inviteCode: process.env.INVITE_CODE });
const [a, b, guest] = [client(), client(), client()];
const [accountA, accountB] = [account(), account()];

// Access
await fails(guest('GET', '/bots'), 401, 'NOT_SIGNED_IN');
assert.deepEqual(Object.keys((await guest('GET', '/stats')).body), ['users', 'bots', 'games', 'activeTournaments']);
await fails(guest('POST', '/auth/register', { ...account(), inviteCode: 'x' }), 403, 'WRONG_INVITE_CODE');
await fails(guest('POST', '/auth/register', { ...account(), username: 'A' }), 400, 'USERNAME_FORMAT');
assert.equal((await a('POST', '/auth/register', accountA)).status, 201);
assert.equal((await b('POST', '/auth/register', accountB)).status, 201);
await fails(guest('POST', '/auth/register', accountA), 409, 'USERNAME_TAKEN');
await fails(guest('POST', '/auth/login', { ...accountA, password: 'wrong-password' }), 401, 'WRONG_CREDENTIALS');
assert.equal((await client()('POST', '/auth/login', accountA)).status, 200);
await fails(guest('POST', '/auth/login', { username: 'olimijada', password }), 401, 'WRONG_CREDENTIALS');

// Examples are public
const example = await fetch(`${BASE}/examples/CONNECT_FOUR/PYTHON`);
assert.match(example.headers.get('content-disposition'), /attachment; filename="connect_four_careful.py"/);
assert.equal(await example.text(), readFileSync('examples/connect_four_careful.py', 'utf8'));
assert.equal((await fetch(`${BASE}/examples/CHESS/JS`)).status, 400);

// Bots
const addBot = async (k, language, code, game = 'TIC_TAC_TOE') =>
  (await k('POST', '/bots', { name: 'test bot', game, language, code })).body.id;
const newBot = { name: 'bad', game: 'TIC_TAC_TOE', language: 'JS', code: 'x' };
const good = await addBot(a, 'PYTHON', readFileSync('examples/tic_tac_toe_careful.py', 'utf8'));
const slow = await addBot(b, 'JS', 'console.error("secret\\0 message"); for(;;);');
await fails(a('POST', '/bots', { ...newBot, language: 'EXE' }), 400, 'UNSUPPORTED_FILE');
await fails(a('POST', '/bots', { ...newBot, code: 'x'.repeat(50_001) }), 400, 'BOT_CODE_LENGTH');
await fails(a('POST', '/bots', { ...newBot, game: 'CHESS' }), 400, 'INVALID_REQUEST');
const all = (await a('GET', '/bots')).body;
assert.ok(all.every((bot) => !('code' in bot)));
const builtInFor = (game) => all.filter((bot) => bot.owner === 'olimijada' && bot.game === game);
const [builtIn, builtIn4] = [builtInFor('TIC_TAC_TOE'), builtInFor('CONNECT_FOUR')];
assert.deepEqual([builtIn.length, builtIn4.length], [2, 2]);

// Matches
await fails(a('POST', '/matches', { botX: builtIn[0].id, botO: builtIn[1].id }), 403, 'NEEDS_OWN_BOT');
await fails(a('POST', '/matches', { botX: good, botO: 999999 }), 404, 'BOT_NOT_FOUND');
await fails(a('POST', '/matches', { botX: good, botO: builtIn4[0].id }), 400, 'DIFFERENT_GAMES');
const queued = await Promise.all([
  a('POST', '/matches', { botX: good, botO: builtIn[0].id }),
  a('POST', '/matches', { botX: good, botO: slow }),
  a('POST', '/matches', { botX: good, botO: good }),
]);
const [plain, againstSlow, againstItself] = await Promise.all(queued.map((q) => playedMatch(a, q.body.id)));
assert.equal(plain.status, 'FINISHED');
assert.ok(plain.moves.length >= 5);
assert.deepEqual([againstSlow.winner, againstSlow.reason], ['X', 'TIMEOUT']);
assert.ok(againstSlow.eloChange > 0);
assert.deepEqual([againstItself.reason, againstItself.eloChange], ['DRAW', null]);
assert.ok((await a('GET', '/matches?game=CONNECT_FOUR')).body.every((m) => m.game === 'CONNECT_FOUR'));
const ids = async (query) => (await a('GET', `/matches?${query}`)).body.map((m) => m.id);
const mine = [plain, againstSlow, againstItself].map((m) => m.id).sort((x, y) => y - x);
assert.deepEqual(await ids('mine=true'), mine);
assert.deepEqual(await ids(`mine=true&before=${mine[0]}`), mine.slice(1));
assert.deepEqual(await ids('mine=true&active=true'), []);
assert.equal((await a('GET', '/matches?before=x')).status, 400);

// Only the owner can see a log
assert.equal(againstSlow.logO, null);
assert.match((await b('GET', `/matches/${againstSlow.id}`)).body.logO, /secret message/);

// Versions: the rating stays, a finished match keeps its version, and only the owner sees the code
const codeOf = async (k, number) => k('GET', `/bots/${good}/versions/${number}`);
const before = (await a('GET', `/bots/${good}`)).body;
assert.equal(before.history.at(-1).elo, before.elo);
assert.ok(before.opponents.some((o) => o.id === slow && o.wins === 1));
assert.deepEqual((await a('POST', `/bots/${good}/versions`, { language: 'JS', code: 'for(;;);' })).body, { number: 2 });
await fails(b('POST', `/bots/${good}/versions`, { language: 'JS', code: 'x' }), 404, 'BOT_NOT_FOUND');
const updated = (await a('GET', `/bots/${good}`)).body;
assert.deepEqual([updated.version, updated.language, updated.elo], [2, 'JS', before.elo]);
assert.equal((await codeOf(a, 2)).body.code, 'for(;;);');
await fails(codeOf(b, 1), 403, 'BOT_NOT_YOURS');
await fails(codeOf(a, 3), 404, 'VERSION_NOT_FOUND');
const withNew = await playedMatch(a, (await a('POST', '/matches', { botX: good, botO: builtIn[0].id })).body.id);
assert.deepEqual([withNew.versionX, withNew.reason], [2, 'TIMEOUT']);
assert.equal((await a('GET', `/matches/${plain.id}`)).body.versionX, 1);

// Series: ten matches, alternating sides, no effect on ratings
const seriesBot = await addBot(b, 'JS', readFileSync('examples/tic_tac_toe_random.js', 'utf8'));
await fails(b('POST', '/series', { botA: seriesBot, botB: seriesBot }), 400, 'SAME_BOT');
await fails(b('POST', '/series', { botA: builtIn[0].id, botB: builtIn[1].id }), 403, 'NEEDS_OWN_BOT');
const twoSeries = await Promise.all([1, 2].map(() => b('POST', '/series', { botA: seriesBot, botB: builtIn[1].id })));
assert.deepEqual(twoSeries.map((r) => r.status).sort(), [201, 400]);
const seriesId = twoSeries.find((r) => r.status === 201).body.id;
const series = await until(b, `/series/${seriesId}`, (s) => s.matches.every((m) => m.status === 'FINISHED'));
assert.deepEqual(series.matches.map((m) => m.first).join(''), 'ABABABABAB');
const afterSeries = (await b('GET', `/bots/${seriesBot}`)).body;
assert.deepEqual([afterSeries.elo, afterSeries.wins + afterSeries.losses + afterSeries.draws], [1000, 0]);
assert.equal(afterSeries.series[0].id, seriesId);
assert.equal(afterSeries.opponents[0].wins + afterSeries.opponents[0].draws + afterSeries.opponents[0].losses, 10);
assert.deepEqual((await b('GET', `/matches?bot=${seriesBot}`)).body, []);
assert.equal((await b('DELETE', `/bots/${seriesBot}`)).status, 204);

// Trials: code that is not saved plays an unrecorded match
const trialOf = (k, code, opponentId) => k('POST', '/trials', { game: 'REVERSI', language: 'JS', code, opponentId });
const reversiBots = (await a('GET', '/bots')).body.filter((bot) => bot.owner === 'olimijada' && bot.game === 'REVERSI');
await fails(b('GET', '/trials'), 404, 'TRIAL_NOT_FOUND');
await fails(trialOf(a, 'x', builtIn[0].id), 400, 'DIFFERENT_GAMES');
const matchesBefore = await ids('');
const random = readFileSync('examples/reversi_random.js', 'utf8');
assert.equal((await trialOf(a, 'console.error("thinking");' + random, reversiBots[0].id)).status, 202);
await fails(trialOf(a, random, reversiBots[0].id), 400, 'QUEUE_FULL');
const trial = await until(a, '/trials', (t) => ['FINISHED', 'FAILED'].includes(t.status));
assert.deepEqual([trial.status, trial.reason], ['FINISHED', 'MORE_DISCS']);
assert.match(trial.logX, /thinking/);
assert.equal(trial.logO, null);
assert.deepEqual(await ids(''), matchesBefore);

// Deleting
await fails(b('DELETE', `/bots/${good}`), 404, 'BOT_NOT_FOUND');
assert.equal((await a('DELETE', `/bots/${good}`)).status, 204);
await fails(a('POST', '/matches', { botX: good, botO: slow }), 404, 'BOT_NOT_FOUND');
assert.equal((await a('GET', `/matches/${plain.id}`)).status, 200);

// Tournaments: A is an administrator, B is not
const newTournament = { name: 'Test tournament', game: 'CONNECT_FOUR', format: 'LEAGUE' };
await fails(a('POST', '/tournaments', newTournament), 403, 'ADMIN_ONLY');
await fails(a('GET', '/admin/users'), 403, 'ADMIN_ONLY');
const [command, ...args] = process.env.ADMIN_COMMAND?.split(' ') ?? [process.execPath, 'dist/make-admin.js'];
execFileSync(command, [...args, accountA.username]);
const [league, cup] = await Promise.all(
  ['LEAGUE', 'CUP'].map(async (format) => (await a('POST', '/tournaments', { ...newTournament, format })).body.id),
);

const careful4 = readFileSync('examples/connect_four_careful.py', 'utf8');
const botA = await addBot(a, 'PYTHON', careful4, 'CONNECT_FOUR');
const botB = await addBot(b, 'JS', readFileSync('examples/connect_four_random.js', 'utf8'), 'CONNECT_FOUR');
const botB2 = await addBot(b, 'PYTHON', careful4, 'CONNECT_FOUR');
const enter = (k, id, botId) => k('POST', `/tournaments/${id}/entries`, { botId });

await fails(a('POST', `/tournaments/${league}/start`), 400, 'NOT_ENOUGH_BOTS');
await fails(enter(b, league, slow), 400, 'DIFFERENT_GAMES');
await fails(enter(b, league, botA), 403, 'BOT_NOT_YOURS');
await fails(enter(b, league, builtIn4[0].id), 403, 'BOT_NOT_YOURS');
// Two bots of one owner registering at the same time: only one gets in
const both = await Promise.all([enter(b, league, botB), enter(b, league, botB2)]);
assert.deepEqual(both.map((r) => r.status).sort(), [204, 409]);
for (const id of [botB, botB2]) await b('DELETE', `/tournaments/${league}/entries/${id}`);
await fails(b('POST', `/tournaments/${league}/start`), 403, 'ADMIN_ONLY');
for (const id of [league, cup]) {
  assert.equal((await enter(a, id, botA)).status, 204);
  assert.equal((await enter(b, id, botB)).status, 204);
  assert.equal((await enter(a, id, builtIn4[0].id)).status, 204);
}
await fails(b('DELETE', `/tournaments/${league}/entries/${botA}`), 404, 'ENTRY_NOT_FOUND');
await fails(b('DELETE', `/bots/${botB}`), 409, 'BOT_IN_TOURNAMENT');

const totalElo = async () => (await a('GET', '/bots')).body.reduce((sum, bot) => sum + bot.elo, 0);
const eloBefore = await totalElo();
const starts = await Promise.all([1, 2].map(() => a('POST', `/tournaments/${league}/start`)));
assert.deepEqual(starts.map((r) => r.status).sort(), [204, 409]);
assert.equal((await a('POST', `/tournaments/${cup}/start`)).status, 204);
await fails(enter(b, league, botB2), 409, 'REGISTRATION_CLOSED');

// A version added during a tournament does not play in it
assert.equal((await b('POST', `/bots/${botB}/versions`, { language: 'JS', code: 'process.exit(3)' })).status, 201);
const [leagueEnd, cupEnd] = await Promise.all([playedTournament(a, league), playedTournament(a, cup)]);
const botWithSeed = (tournament, seed) => tournament.entries.find((e) => e.seed === seed).botId;
assert.equal(leagueEnd.status, 'FINISHED');
assert.equal(leagueEnd.matches.length, 6);
assert.ok(leagueEnd.standings.every((row) => row.played === 4));
assert.equal(leagueEnd.winnerId, botWithSeed(leagueEnd, leagueEnd.standings[0].seed));
const inLeague = await Promise.all(leagueEnd.matches.map(async (m) => (await a('GET', `/matches/${m.id}`)).body));
assert.ok(inLeague.every((m) => m.reason === 'LINE' || m.reason === 'DRAW'));
assert.equal(cupEnd.matches.length, 4);
assert.equal(cupEnd.winnerId, botWithSeed(cupEnd, cupEnd.rounds.at(-1)[0].winner));
assert.equal(await totalElo(), eloBefore); // what one gains, the other loses
const ranking = (await a('GET', '/leaderboard?game=CONNECT_FOUR')).body;
assert.deepEqual(ranking.map((bot) => bot.elo), ranking.map((bot) => bot.elo).sort((x, y) => y - x));
assert.ok(ranking.some((bot) => bot.id === botA && bot.mine));

// Tournaments with a start time start on their own, or are cancelled without enough bots
const soon = () => new Date(Date.now() + 1500).toISOString();
await fails(a('POST', '/tournaments', { ...newTournament, startsAt: new Date(0).toISOString() }), 400, 'START_IN_PAST');
await fails(a('POST', '/tournaments', { ...newTournament, startsAt: 'x' }), 400, 'INVALID_REQUEST');
const [scheduled, empty] = await Promise.all(
  [1, 2].map(async () => (await a('POST', '/tournaments', { ...newTournament, startsAt: soon() })).body.id),
);
for (const bot of builtIn4) assert.equal((await enter(a, scheduled, bot.id)).status, 204);
const over = (t) => ['FINISHED', 'CANCELLED'].includes(t.status);
const [scheduledEnd, emptyEnd] = await Promise.all([
  until(a, `/tournaments/${scheduled}`, over), until(a, `/tournaments/${empty}`, over),
]);
assert.deepEqual([scheduledEnd.status, emptyEnd.status], ['FINISHED', 'CANCELLED']);

// Cancelling and blocking: a blocked user's session ends at once
const cancelled = (await a('POST', '/tournaments', newTournament)).body.id;
assert.equal((await a('POST', `/tournaments/${cancelled}/cancel`)).status, 204);
await fails(enter(b, cancelled, botB), 409, 'REGISTRATION_CLOSED');
const users = (await a('GET', '/admin/users')).body;
assert.ok(users.every((user) => !('passwordHash' in user)));
const ban = ({ username }, isBanned) =>
  a('POST', `/admin/users/${users.find((user) => user.username === username).id}/ban`, { isBanned });
await fails(ban(accountA, true), 404, 'USER_NOT_FOUND');
assert.equal((await ban(accountB, true)).status, 204);
await fails(b('GET', '/bots'), 401, 'NOT_SIGNED_IN');
await fails(guest('POST', '/auth/login', accountB), 403, 'ACCOUNT_BLOCKED');
await fails(a('POST', '/matches', { botX: botA, botO: botB }), 404, 'BOT_NOT_FOUND');
assert.equal((await ban(accountB, false)).status, 204);
assert.equal((await b('GET', '/bots')).status, 200);

// Passwords: a change ends the other sessions, a reset ends all of them
const other = client();
await other('POST', '/auth/login', accountB);
const change = (currentPassword, newPassword) => b('POST', '/auth/password', { currentPassword, newPassword });
await fails(change('wrong-password', 'new-' + password), 403, 'WRONG_CURRENT_PASSWORD');
await fails(change(password, 'short'), 400, 'PASSWORD_LENGTH');
assert.equal((await change(password, 'new-' + password)).status, 200);
await fails(other('GET', '/bots'), 401, 'NOT_SIGNED_IN');
assert.equal((await b('GET', '/bots')).status, 200);
const reset = (k, { username }) =>
  k('POST', `/admin/users/${users.find((user) => user.username === username).id}/reset-password`);
await fails(reset(b, accountB), 403, 'ADMIN_ONLY');
await fails(reset(a, accountA), 404, 'USER_NOT_FOUND');
const { body: temporary } = await reset(a, accountB);
await fails(b('GET', '/bots'), 401, 'NOT_SIGNED_IN');
await fails(guest('POST', '/auth/login', { ...accountB, password: 'new-' + password }), 401, 'WRONG_CREDENTIALS');
assert.equal((await b('POST', '/auth/login', { ...accountB, password: temporary.password })).status, 200);

for (const id of [slow, botB, botB2]) assert.equal((await b('DELETE', `/bots/${id}`)).status, 204);
assert.equal((await a('DELETE', `/bots/${botA}`)).status, 204);

console.log('The whole flow works.');
