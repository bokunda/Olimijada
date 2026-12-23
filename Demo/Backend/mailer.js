const nodemailer = require('nodemailer');
const config = require('./config');

const podesen = Boolean(config.mailUser && config.mailPass);
const transporter = podesen ? nodemailer.createTransport({
	service: 'gmail',
	auth: { user: config.mailUser, pass: config.mailPass }
}) : null;

exports.sendMail = function(email, sub, poruka)
{
	if (!podesen)
	{
		// Lokalni rad bez mejla: poruka (npr. link za verifikaciju) ide u konzolu.
		console.log('[mejl nije poslat] ' + email + ' | ' + sub + '\n' + poruka);
		return;
	}

	transporter.sendMail({
		from: config.mailUser,
		to: email,
		subject: sub,
		text: poruka
	});
};
