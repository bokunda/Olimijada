// Pravi praznu Olimijada.db iz schema.sql i seed.sql i dodaje pocetnog administratora.
// Pokretanje iz Demo/Backend: node baza/napraviBazu.js
const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

require('../config');

const putanja = path.join(__dirname, '..', 'Olimijada.db');
if (fs.existsSync(putanja))
{
	console.error('Olimijada.db vec postoji, nista nije menjano.');
	process.exit(1);
}

const username = process.env.ADMIN_USERNAME;
const lozinka = process.env.ADMIN_PASSWORD;
if (!username || !lozinka)
{
	console.error('Popuni ADMIN_USERNAME i ADMIN_PASSWORD u .env fajlu.');
	process.exit(1);
}

// Isti postupak kao u database.js, da bi stara prijava radila.
const hash = crypto.createHmac('sha256', lozinka).update('Summanus is the best!').digest('hex');

const db = new DatabaseSync(putanja);
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
db.exec(fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8'));
db.prepare('INSERT INTO Admin(username, password, email, datumRegistracije) VALUES(?, ?, ?, ?)')
	.run(username, hash, process.env.ADMIN_EMAIL || 'admin@example.com', Math.floor(Date.now() / 1000));
db.close();

console.log('Napravljena Olimijada.db sa administratorom "' + username + '".');
