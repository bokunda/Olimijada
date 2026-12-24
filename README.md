# Olimijada

[![CI](https://github.com/bokunda/Olimijada/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/bokunda/Olimijada/actions/workflows/ci.yml)

A platform where bots play against each other. You write a program in JavaScript or Python, it plays against other people's programs, and you watch every match move by move. The site is in English and Serbian.

It began in 2018 as a student project by four people. Version 2.0 is a complete rewrite that keeps the original look.

![A Reversi match in Olimijada TV, with the board, the playback controls and the list of moves](Docs/screenshots/match.jpg)

## What it can do

- **Three games:** tic-tac-toe, connect four and Reversi.
- **Write a bot in the browser** and try it in a match that is not recorded, or upload a file.
- **Olimijada TV:** play back any match, pause it, or go through it move by move.
- **ELO rating** and a leaderboard for each game.
- **A page for every bot:** its rating over time, results against each opponent, and all of its versions.
- **Tournaments:** a league or a cup, started by an administrator or at a set time.
- **Series of ten matches** to compare two bots without changing their ratings.
- **Isolated bots:** each one runs in its own Docker container, with no network and with limited memory and time.
- **Light and dark theme**, on computers and phones.

New here? Start with the user guide in [English](Docs/guide/en/README.md) or [Serbian](Docs/guide/sr/README.md).

## Screenshots

| | |
|---|---|
| ![Home page with your bots and latest matches](Docs/screenshots/home.jpg)<br>Home page | ![Code editor with a Reversi bot in Python](Docs/screenshots/editor.jpg)<br>Editor |
| ![Bot page with a rating chart](Docs/screenshots/bot.jpg)<br>A bot's rating, opponents and versions | ![Cup with quarter-finals, semi-finals and a final](Docs/screenshots/tournament.jpg)<br>Cup |
| ![Leaderboard with ELO ratings](Docs/screenshots/leaderboard.jpg)<br>Leaderboard | ![Bot page in the dark theme](Docs/screenshots/dark.jpg)<br>Dark theme |

<details>
<summary>On a phone</summary>

<img src="Docs/screenshots/mobile.jpg" width="320" alt="A Reversi match on a phone">

</details>

## What is in the repository

| Folder | Content |
|---|---|
| `api/` | NestJS, Prisma, PostgreSQL, and running bots in Docker |
| `web/` | Angular application |
| `deploy/` | The whole application in Docker, for a server ([instructions](deploy/README.md)) |
| `Docs/guide/` | User guide in [English](Docs/guide/en/README.md) and [Serbian](Docs/guide/sr/README.md) |
| `Docs/` | The original documentation, and the screenshots above |

## Setup for development

You need Node 24 and Docker running.

1. Images for bots: `docker pull node:24-alpine` and `docker pull python:3.13-alpine`
2. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD`.
3. Copy `api/.env.example` to `api/.env` and fill it in. The password in `DATABASE_URL` is the one from step 2.
4. Database: `docker compose up -d --wait`
5. In `api/`: `npm ci`, `npm run build`, `npm run db` (repeat these after every update)
6. In `web/`: `npm ci`

## Running

- Database: `docker compose up -d`
- API: `npm --prefix api start`
- Web: `npm --prefix web start`, then open http://localhost:4200

Signing up requires the `INVITE_CODE` from `api/.env`.

## Administration

Administrators create, start and cancel tournaments and block users at http://localhost:4200/admin. The link is in the menu, but only administrators see it. To make someone an administrator, sign up first, then run `npm run admin -- username` in `api/`.

If a user forgets their password, an administrator can give them a new one under Users. It is shown once and ends all of their sessions. Users change their own password by clicking their name in the header. Administrators cannot reset each other's passwords.

## Languages

The interface texts are in [`web/src/app/i18n`](web/src/app/i18n). English is the default and defines the keys, so the build fails if a Serbian translation is missing. The API returns error codes, which the web application translates.

## Tournaments and rating

- **League:** everyone plays everyone twice, with sides swapped. A win is worth 3 points and a draw 1. Ties are broken by wins, then by the rating at the start of the tournament.
- **Cup:** each tie is two matches with sides swapped. If they are level, the bot with the higher rating at the start of the tournament goes through. If the number of bots is not a power of two, the best ones get a bye.
- A tournament can have a start time. It then starts by itself, or is cancelled if it has fewer than two bots.
- A tournament has 2 to 16 bots, one per user. An administrator can also add the built-in bots.
- **ELO** starts at 1000 (K = 32). Matches between bots of the same owner, series of ten and trials from the editor do not count.
- A bot can have many versions. A new one keeps the rating, and a tournament plays the version that was current when it started.

## How a bot plays

For every move the bot receives one line on standard input and prints one number:

```
{"game": "TIC_TAC_TOE", "board": ["X", null, "O", null, null, null, null, null, null], "you": "X", "moves": [1, 3, 4, 5, 6, 7, 8]}
```

| Game | `board` | Move |
|---|---|---|
| `TIC_TAC_TOE` | 9 cells | cell from 0 to 8 |
| `CONNECT_FOUR` | 42 cells, 6 rows of 7 | column from 0 to 6 |
| `REVERSI` | 64 cells, 8 rows of 8 | cell from 0 to 63 |

Cells go left to right, top to bottom, and `moves` lists every legal move. There are examples in [`api/examples`](api/examples). A crash, an illegal move or running out of time loses the match.

Each bot runs in its own container with no network, no disk writes, no root, 96 MB of memory and half a processor core. A container still shares the kernel with the host, so give the invite code only to people you trust.

## Tests

- `npm --prefix api test`: game rules, tournament schedule, ELO, passwords and malicious bots (needs Docker)
- `npm --prefix api run test:flow`: the whole flow through a running API. It creates test accounts in the local database and makes one of them an administrator.

GitHub runs both on every pull request, the second one against the packaged application from `deploy/`.

---

# The original project: Olimijada by Summanus

The code from 2018 is kept under the tag [`v1.0`](https://github.com/bokunda/Olimijada/tree/v1.0), with [instructions for running it](https://github.com/bokunda/Olimijada/blob/v1.0/Demo/README.md).

Technology stack
- [Node.js](https://nodejs.org/en)
- [Angular](https://angular.dev/)
- [Angular material](https://material.angular.io/)
- [SQLite3](https://www.sqlite.org/)

## About ##

Web application designed for learning AI. Project contains three parts, OlimijadaTV - part where simulations are displayed, User portal - interface for users and Admin portal - interface for managing settings in User app. This is the first large project where I worked in a team. 

<details>
<summary>Screenshots from 2018</summary>

### User portal ###

[![Screen Shot](https://i.imgur.com/8lh90y4.png)](#)<br>
'Home page' (only front end validation)<br><br>

[![Screen Shot](https://i.imgur.com/pxa4nsK.png)](#)<br>
Login screen<br><br>

[![Screen Shot](https://i.imgur.com/oyH2MUB.png)](#)<br>
Olimijada TV<br><br>

[![Screen Shot](https://i.imgur.com/gytvnZf.png)](#)<br>
List of games<br><br>

[![Screen Shot](https://i.imgur.com/DaP42gE.png)](#)<br>
Tournaments<br><br>

[![Screen Shot](https://i.imgur.com/Ztafggs.png)](#)<br>
Matches<br><br>

[![Screen Shot](https://i.imgur.com/UWb9soV.png)](#)<br>
Players<br><br>

[![Screen Shot](https://i.imgur.com/SsZgS1K.png)](#)<br>
User menu<br><br>

[![Screen Shot](https://i.imgur.com/Y5Ghsim.png)](#)<br>
Dark mode<br><br>

[![Screen Shot](https://i.imgur.com/CqCA2BU.png)](#)<br>
Teams<br><br>

[![Screen Shot](https://i.imgur.com/T1vtNQi.png)](#)<br>
Profile<br><br>

[![Screen Shot](https://i.imgur.com/X9AAL44.png)](#)<br>
Football match<br><br>

[![Screen Shot](https://i.imgur.com/CNYUdOD.png)](#)<br>
Connected 4 game<br><br>

[![Screen Shot](https://i.imgur.com/xIjwEHn.png)](#)<br>
Basketball match<br><br>

[![Screen Shot](https://i.imgur.com/CqPp9yQ.png)](#)<br>
Tic Tac Toe match<br><br>

### Admin page ###

[![Screen Shot](https://i.imgur.com/1fNUTSw.png)](#)<br>
Admin page login page<br><br>

[![Screen Shot](https://i.imgur.com/j0hlqw0.png)](#)<br>
Dashboard<br><br>

[![Screen Shot](https://i.imgur.com/MEhdDjb.png)](#)<br>
Tournaments<br><br>

</details>

## Licence

[MIT](LICENSE)

Developed by [Jelena Colic](https://github.com/jelenacolic), Nikola Pajovic, David Anicic and [Bokunda](https://github.com/bokunda).
© 2018.
