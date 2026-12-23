import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

function obavezno(ime: string): string {
  const vrednost = process.env[ime];
  if (!vrednost) throw new Error(`Nedostaje ${ime}. Kopiraj .env.example u .env i popuni ga.`);
  return vrednost;
}

export const podesavanja = {
  bazaUrl: obavezno('DATABASE_URL'),
  jwtTajna: obavezno('JWT_SECRET'),
  pozivnica: obavezno('POZIVNICA'),
  port: Number(process.env.PORT) || 3000,
};
