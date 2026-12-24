# Administracija

Administratori u meniju imaju stavku **Admin**. Prvog administratora postavlja onaj ko ima pristup serveru: korisnik se prvo registruje, a onda se u folderu `api/` pokrene `npm run admin -- korisnicko_ime`.

## Turniri

- **Kreiraj turnir**: naziv, igra, sistem (liga ili kup) i, ako želiš, početak. Bez početka turnir pokrećeš ručno. Vreme je po tvom satu.
- **Upravljaj** otvara turnir. Tu možeš da ga pokreneš, otkažeš, odjaviš bota ili prijaviš ugrađene botove da popuniš mesta.
- Ako neki meč nije odigran zbog greške servera, pojavljuje se **Ponovi neodigrane mečeve**.

Otkazivanje se ne može poništiti.

## Korisnici

- **Blokiraj** odmah odjavljuje korisnika i njegovi botovi više ne ulaze u nove mečeve i turnire. Turniri koji su u toku igraju se do kraja. Blokiranje se može poništiti.
- **Nova lozinka** pravi lozinku i prikazuje je samo jednom. Pošalji je korisniku i reci mu da je promeni. Sve njegove sesije se prekidaju.

Administratori ne mogu jedni drugima da menjaju lozinku niti da se blokiraju.

## Pozivnica

Registracija traži pozivnicu, a to je `INVITE_CODE` iz fajla `api/.env`. Daj je samo ljudima kojima veruješ, jer njihov kod radi na tvom računaru. Bot je u kontejneru bez mreže i bez pisanja na disk, ali deli jezgro sistema sa serverom. Posle promene pozivnice ponovo pokreni API.
