# Olimijada

Platforma na kojoj botovi igraju jedni protiv drugih. Dodaš program u JavaScript-u ili Python-u, on odigra meč, a ti ga pogledaš potez po potez.

| Folder | Sadržaj |
|---|---|
| `api/` | NestJS, Prisma, PostgreSQL i izvršavanje botova u Docker-u |
| `web/` | Angular aplikacija |
| `Demo/` | Verzija iz 2018, kao referenca ([uputstvo](Demo/README.md)) |
| `Docs/` | Originalna dokumentacija |

## Prvo pokretanje

Potrebni su Node 24 i pokrenut Docker.

1. Slike za botove: `docker pull node:24-alpine` i `docker pull python:3.13-alpine`
2. Kopiraj `.env.example` u `.env` i upiši `POSTGRES_PASSWORD`.
3. Kopiraj `api/.env.example` u `api/.env` i popuni ga. Lozinka u `DATABASE_URL` je ista kao u koraku 2.
4. Baza: `docker compose up -d --wait`
5. Iz `api/`: `npm ci`, `npm run build`, `npm run baza`
6. Iz `web/`: `npm ci`

## Pokretanje

- Baza: `docker compose up -d`
- API: `npm --prefix api start`
- Web: `npm --prefix web start`, pa otvori http://localhost:4200

Za registraciju treba `POZIVNICA` iz `api/.env`.

Administrator pravi i pokreće turnire i blokira korisnike. Registruj nalog, pa iz `api/` pokreni `npm run admin -- korisnicko_ime`.

## Turniri i rejting

- **Liga:** svako sa svakim dvaput, uz zamenu strana. Pobeda nosi 3 boda, nerešeno 1. Kod istih bodova odlučuju pobede, pa bolji rejting na početku turnira.
- **Kup:** svaki par igra dva meča uz zamenu strana. Kod izjednačenja prolazi bot sa boljim rejtingom na početku turnira, a najbolji dobijaju slobodan prolaz ako broj botova nije stepen dvojke.
- Na turniru može biti od 2 do 16 botova, po jedan od svakog korisnika. Administrator može da doda i ugrađene botove.
- **ELO** počinje od 1000 (K = 32). Mečevi između botova istog vlasnika se ne računaju.

## Kako bot igra

Za svaki potez bot dobija jedan red na standardni ulaz i ispisuje jedan broj:

```
{"igra": "XOX", "tabla": ["X", null, "O", null, null, null, null, null, null], "ja": "X"}
```

| Igra | `tabla` | Potez |
|---|---|---|
| `XOX` | 9 polja | polje od 0 do 8 |
| `CETIRI_U_NIZU` | 42 polja, 6 redova po 7 | kolona od 0 do 6 |

Polja idu s leva na desno, odozgo nadole. Primeri su u [`api/primeri`](api/primeri). Greška, nedozvoljen potez ili isteklo vreme znače poraz.

Svaki bot radi u svom kontejneru: bez mreže, bez upisa na disk, bez root prava, sa 96 MB memorije i pola procesora. Kontejner ipak deli kernel sa domaćinom, zato pozivnicu daj samo ljudima kojima veruješ.

## Testovi

- `npm --prefix api test`: pravila igara, raspored turnira, ELO, lozinke i zlonamerni botovi (traži Docker)
- `npm --prefix api run test:tok`: ceo tok kroz pokrenut API; pravi test naloge u lokalnoj bazi, a jedan od njih postaje administrator

---

# Originalni projekat: Olimijada by Summanus

Technology stack
- [Node.js](https://nodejs.org/en)
- [Angular](https://angular.dev/)
- [Angular material](https://material.angular.io/)
- [SQLite3](https://www.sqlite.org/)

## About ##

Web application designed for learning AI. Project contains three parts, OlimijadaTV - part where simulations are displayed, User portal - interface for users and Admin portal - interface for managing settings in User app. This is the first large project where I worked in a team. 

## Screenshots ##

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

## Licence

Source code can be found on [github](https://github.com/georgeOsdDev/markdown-edit), licenced under [MIT](http://opensource.org/licenses/mit-license.php).

Developed by [Jelena Colic](https://github.com/jelenacolic), Nikola Pajovic, David Anicic and [Bokunda](https://github.com/bokunda).
© 2018.
