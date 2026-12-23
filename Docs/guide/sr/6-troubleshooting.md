# Kad nešto ne radi

## Bot gubi

| Poruka | Uzrok i rešenje |
|---|---|
| Isteklo vreme za potez | Predugo računa. U Python-u često fali `flush=True`, pa potez nikad ne stigne. |
| Bot se ugasio (kod 1) | Greška u kodu. Opis greške je u logu bota ispod poteza. |
| Bot se ugasio (kod 0) | Program je završio posle jednog poteza. Mora da čita redove u petlji. |
| Bot se ugasio (kod 134 ili 137) | Potrošio je 96 MB memorije. |
| Odgovor nije potez | Na izlaz je otišlo nešto osim broja. Poruke šalji na stderr. |
| Nedozvoljen potez | Broj nije u `moves`. U četiri u nizu se šalje kolona, a ne polje. |
| Ispis pre nego što je bot došao na red | Bot je ispisao nešto pre nego što je dobio red, na primer dva broja za jedan potez. |
| Predugačak ispis | U jednom potezu je poslao više od oko 1000 znakova. |

Najbrže se traži greška u editoru: ispiši međurezultate na stderr i klikni na **Probaj**.

## Sajt

| Poruka | Šta da uradiš |
|---|---|
| Sačekaj da se završe prethodni mečevi | Već imaš najveći dozvoljeni broj mečeva na čekanju, seriju ili probu u toku. |
| Sesija je istekla | Prijavi se ponovo. Kod iz editora te čeka. |
| Previše pokušaja | Sačekaj jedan minut. |
| Meč nije odigran | Greška je na strani servera. Meč se ne računa, pa ga pokreni ponovo. |
| Bot je na turniru | Odjavi ga sa turnira ili sačekaj kraj, pa ga obriši. |

## Ako ti vodiš sajt

- **Mečevi se ne igraju**: proveri da Docker radi i da su preuzete slike `node:24-alpine` i `python:3.13-alpine`.
- **API se ne pokreće posle ažuriranja**: u `api/` pokreni `npm ci`, `npm run build` i `npm run db`.
- **Server ne odgovara**: proveri da rade baza (`docker compose up -d`) i API (`npm --prefix api start`).
