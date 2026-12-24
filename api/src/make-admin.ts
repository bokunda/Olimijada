// Gives administrator rights to an existing account: npm run admin -- username
import { DbService } from './db/db.service.js';

const username = process.argv[2] ?? '';
const db = new DbService();
const { count } = await db.user.updateMany({
  where: { username, passwordHash: { not: null } },
  data: { isAdmin: true },
});
await db.$disconnect();

if (!count) {
  console.error(`Account "${username}" does not exist. Sign up first.`);
  process.exit(1);
}
console.log(`Account "${username}" is now an administrator.`);
