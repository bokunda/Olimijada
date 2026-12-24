import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
  return value;
}

export const config = {
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  inviteCode: required('INVITE_CODE'),
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || '127.0.0.1',
  /** How many proxies in front of the API to trust for the visitor's address. Request limits depend on it. */
  trustedProxies: Number(process.env.TRUSTED_PROXIES) || 0,
};
