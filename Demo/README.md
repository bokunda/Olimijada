# Stara Olimijada (referenca)

Verzija iz 2018, osposobljena da radi lokalno na Node 24. Server sluša samo na `127.0.0.1`.
Nije bezbedna za javno objavljivanje.

## Prvo pokretanje

1. Backend, iz `Demo/Backend`: `npm ci`
2. Kopiraj `.env.example` u `.env` i popuni `JWT_SECRET` i `ADMIN_PASSWORD`.
3. Napravi bazu: `npm run baza`
4. Frontend, iz `Demo/Frontend/Korisnik` pa iz `Demo/Frontend/Admin`:
   `npm ci --legacy-peer-deps` i `npm run build`
   (Angular 5 traži Node 10; instalira se lokalno uz ostale pakete.)

## Pokretanje

Iz `Demo/Backend`: `npm start`

- Korisnički deo: http://localhost:8081
- Admin: http://localhost:8081/admin

Bez podešenog mejla, link za aktivaciju naloga se ispisuje u konzoli servera.

## Poznato

- Rezultati mečeva su nasumični, a prikaz je unapred snimljen. Botovi se ne izvršavaju.
- Ako `npm` pukne sa `X509_STORE_add_cert`, ukloni promenljivu `NODE_USE_SYSTEM_CA` za tu sesiju.
