// Daje administratorska prava postojecem nalogu: npm run admin -- korisnicko_ime
import { BazaService } from './baza/baza.service.js';

const username = process.argv[2];
const baza = new BazaService();
const { count } = await baza.korisnik.updateMany({
  where: { username: username ?? '', lozinkaHash: { not: null } },
  data: { admin: true },
});
await baza.$disconnect();

if (!count) {
  console.error(`Nalog "${username ?? ''}" ne postoji. Prvo ga registruj.`);
  process.exit(1);
}
console.log(`Nalog "${username}" je sada administrator.`);
