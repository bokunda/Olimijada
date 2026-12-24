// Podesavanja i tajne se citaju iz okruzenja ili iz lokalnog .env fajla (vidi .env.example).
const fs = require('fs');
const path = require('path');

const envPutanja = path.join(__dirname, '.env');
if (fs.existsSync(envPutanja))
{
	process.loadEnvFile(envPutanja);	// Node 20.12+
}

if (!process.env.JWT_SECRET)
{
	throw new Error('Nedostaje JWT_SECRET. Kopiraj .env.example u .env i popuni vrednosti.');
}

module.exports = {
	port: Number(process.env.PORT) || 8081,
	gamePort: Number(process.env.GAME_PORT) || 8008,
	jwtSecret: process.env.JWT_SECRET,
	mailUser: process.env.MAIL_USER,
	mailPass: process.env.MAIL_PASS
};
